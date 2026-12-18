import { randomUUID } from 'node:crypto';
import { query as sdkQuery, type PermissionResult, type PermissionUpdate, type Query, type SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { NO_USAGE, readAccount, readContext, readModels, type Model, type Usage } from './agentUsage.ts';
import { agentEnvironment, AgentRuntime } from './agentRuntime.ts';
import type { Target } from './ptyManager.ts';
import { describeFiles, imageType, Uploads, uploadsRoot } from './uploads.ts';
import { parseEntries, titleOf, Transcript, type Entry, type Item } from './transcript.ts';

export type Mode = 'default' | 'acceptEdits' | 'plan' | 'auto';

export type ChatEvent =
    | { type: 'item'; item: Item }
    | { type: 'delta'; id: string; text: string }
    | ({ type: 'state' } & ChatState)
    | { type: 'usage'; usage: Usage };

export type ChatState = { running: boolean; mode: Mode; model: string; effort: string; answering: string | null; models: Model[] };

export type ChatListener = (event: ChatEvent) => void;

export type Answer = { allow: boolean; always?: boolean; answers?: Record<string, string> };

const MODES: Mode[] = ['default', 'acceptEdits', 'plan', 'auto'];
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
const IDLE_TTL = 30 * 60 * 1000;
const UNUSED_TTL = 30 * 1000;
const CONTEXT_INTERVAL = 5000;
const MAX_FILES = 10;
const uploadsNote = (root: string, chat: string) =>
    `Files the user attaches are saved outside the source code, in the uploads folder of this project: ${root}. Files of this conversation are in ${root}/chats/${chat}, and files that belong to the whole project are in ${root}/files. When the user asks to move attached files into the project, move them to ${root}/files with mv, and from then on treat them as project files, not as files of the conversation. Never copy them into the source code unless asked.`;
const IMAGE_LIMIT = 3.75 * 1024 * 1024;

export const isChatId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);

/** One conversation and the Claude Code process behind it. */
export class Chat {
    listeners = new Set<ChatListener>();
    ready: Promise<void>;
    timer?: NodeJS.Timeout;

    private transcript = new Transcript();
    private pending = new Map<string, (answer: Answer) => void>();
    private query?: Query;
    private starting?: Promise<void>;
    private described?: Promise<void>;
    private used = false;
    private models: Model[] = [];
    private usage: Usage = NO_USAGE;
    private effort = '';
    private contextReadAt = 0;
    private push?: (message: SDKUserMessage | null) => void;
    private saved = false;
    private running = false;
    private closed = false;
    private mode: Mode = 'default';
    private model = '';
    private draft?: string;

    readonly target: Target;
    private id: string;
    private runtime: AgentRuntime;
    private run: typeof sdkQuery;
    private uploads: Uploads;

    constructor(id: string, target: Target, runtime: AgentRuntime, run: typeof sdkQuery, uploads: Uploads) {
        this.uploads = uploads;
        this.id = id;
        this.target = target;
        this.runtime = runtime;
        this.run = run;
        this.ready = this.load();
        this.ready.then(() => this.warm()).catch(() => {});
    }

    get busy(): boolean {
        return this.running;
    }

    /** How long to keep the process once nobody is watching. */
    get ttl(): number {
        return this.used ? IDLE_TTL : UNUSED_TTL;
    }

    snapshot() {
        return { items: [...this.transcript.items.values()], usage: this.usage, ...this.state() };
    }

    async send(text: string, files: string[] = []): Promise<void> {
        await this.ready;

        if (this.running || (!text.trim() && files.length === 0)) {
            return;
        }

        if (files.length > MAX_FILES) {
            throw new Error(`You can attach up to ${MAX_FILES} files.`);
        }

        this.used = true;
        this.show({ id: randomUUID(), kind: 'user', text, ...(files.length > 0 ? { files } : {}) });
        this.setRunning(true);

        try {
            const content = files.length > 0 ? await this.withFiles(text, files) : text;

            await this.warm();

            this.push!({ type: 'user', message: { role: 'user', content }, parent_tool_use_id: null });
        } catch (error) {
            this.fail((error as Error).message);
        }
    }

    /** Put images in the message itself and name the place of every file. */
    private async withFiles(text: string, files: string[]): Promise<Exclude<SDKUserMessage['message']['content'], string>> {
        const container = this.target.container ?? null;
        const content: Exclude<SDKUserMessage['message']['content'], string> = [];
        const paths: string[] = [];

        for (const name of files) {
            paths.push(await this.uploads.path(container, this.target.cwd, this.id, name));

            const data = await this.uploads.read(container, this.target.cwd, this.id, name);
            const type = imageType(data);

            if (type && data.length <= IMAGE_LIMIT) {
                content.push({ type: 'image', source: { type: 'base64', media_type: type, data: data.toString('base64') } });
            }
        }

        content.push({ type: 'text', text: describeFiles(paths) });

        if (text.trim()) {
            content.push({ type: 'text', text });
        }

        return content;
    }

    /** Whether Claude wants to read a file the user attached to this chat. */
    private async attached(name: string, input: Record<string, unknown>): Promise<boolean> {
        const path = String(input.file_path ?? '');

        if (name !== 'Read' || !path.includes(`/uploads/`) || !path.includes(`/${this.id}/`)) {
            return false;
        }

        return this.uploads.path(this.target.container ?? null, this.target.cwd, this.id, path.slice(path.lastIndexOf('/') + 1)).then((own) => own === path, () => false);
    }

    async interrupt(): Promise<void> {
        this.denyAll();
        await this.query?.interrupt().catch(() => {});
    }

    /** Show the mode at once, then follow what Claude Code answers. */
    async setMode(mode: Mode): Promise<void> {
        if (!MODES.includes(mode)) {
            return;
        }

        const previous = this.mode;

        this.noteMode(mode);

        try {
            const answer = await this.query?.setPermissionMode(mode);

            if (this.mode === mode) {
                this.noteMode(answer?.mode);
            }
        } catch (error) {
            if (this.mode === mode) {
                this.noteMode(previous);
            }

            throw error;
        }
    }

    async setModel(model: string): Promise<void> {
        await this.warm();
        await this.described;

        if (this.models.some(({ value }) => value === model)) {
            this.model = model;
            await this.query?.setModel(model || undefined);
            this.emitState();
            void this.refreshUsage();
        }
    }

    async setEffort(effort: string): Promise<void> {
        const level = EFFORTS.find((one) => one === effort) ?? null;

        await this.warm();
        await this.query?.applyFlagSettings({ effortLevel: level });
        this.effort = level ?? '';
        this.emitState();
    }

    answer(requestId: string, answer: Answer): void {
        this.pending.get(requestId)?.(answer);
    }

    close(): void {
        this.closed = true;
        clearTimeout(this.timer);
        this.denyAll();
        this.push?.(null);
        this.query?.close();
        this.query = undefined;
        this.setRunning(false);
    }

    private async load(): Promise<void> {
        const file = await this.runtime.read(this.target.cwd, this.target.container ?? null, this.id);

        if (file !== null) {
            this.saved = true;
            parseEntries(file)
                .filter((entry) => entry.type === 'user' || entry.type === 'assistant')
                .forEach((entry) => this.transcript.apply(entry));
        }
    }

    /** Start Claude Code ahead of the first message, so its models and limits can be shown. */
    private warm(): Promise<void> {
        if (this.query) {
            return Promise.resolve();
        }

        this.starting ??= this.start().finally(() => (this.starting = undefined));

        return this.starting;
    }

    private async start(): Promise<void> {
        const container = this.target.container ?? null;
        const status = await this.runtime.status(container);

        if (!status.installed) {
            throw new Error('Claude Code is not installed in this environment.');
        }

        const queue: (SDKUserMessage | null)[] = [];
        let wake = () => {};

        this.push = (message) => {
            queue.push(message);
            wake();
        };

        async function* input(): AsyncGenerator<SDKUserMessage> {
            while (true) {
                while (queue.length === 0) {
                    await new Promise<void>((resolve) => (wake = resolve));
                }

                const next = queue.shift()!;

                if (next === null) {
                    return;
                }

                yield next;
            }
        }

        void this.uploads.prepare(container, this.target.cwd).catch(() => {});

        const query = this.run({
            prompt: input(),
            options: {
                cwd: this.target.cwd,
                env: agentEnvironment(),
                ...(container
                    ? { pathToClaudeCodeExecutable: 'claude', spawnClaudeCodeProcess: (options) => this.runtime.spawnIn(container, options) }
                    : { pathToClaudeCodeExecutable: status.path! }),
                ...(this.saved ? { resume: this.id } : { sessionId: this.id }),
                ...(this.model ? { model: this.model } : {}),
                permissionMode: this.mode,
                systemPrompt: { type: 'preset', preset: 'claude_code', append: uploadsNote(uploadsRoot(this.target.cwd), this.id) },
                additionalDirectories: [uploadsRoot(this.target.cwd)],
                settingSources: ['user', 'project', 'local'],
                includePartialMessages: true,
                canUseTool: async (name, input, options) =>
                    (await this.attached(name, input))
                        ? { behavior: 'allow', updatedInput: input }
                        : this.ask(name, input, options.signal, options.suggestions),
            },
        });

        if (this.closed) {
            return query.close();
        }

        this.query = query;
        void this.consume(query);
        this.described = this.describe(query);
    }

    private async consume(query: Query): Promise<void> {
        try {
            for await (const message of query) {
                if (this.query === query) {
                    this.receive(message as unknown as Entry & Record<string, any>);
                }
            }

            if (this.query === query && this.running) {
                this.fail('Claude Code stopped unexpectedly.');
            }
        } catch (error) {
            if (this.query === query && this.running) {
                this.fail((error as Error).message);
            }
        }

        if (this.query === query) {
            this.query = undefined;
        }
    }

    /** Load the models, the chosen effort and the usage of a new process. */
    private async describe(query: Query): Promise<void> {
        try {
            this.models = await readModels(query);
            this.emitState();

            if (this.effort) {
                await query.applyFlagSettings({ effortLevel: this.effort as (typeof EFFORTS)[number] });
            }
        } catch {
            // The chat works without this.
        }

        await this.refreshUsage();
    }

    private async refreshUsage(): Promise<void> {
        await Promise.all([this.refreshContext(true), this.update(async (query) => readAccount(query))]);
    }

    private async refreshContext(now = false): Promise<void> {
        if (now || Date.now() - this.contextReadAt > CONTEXT_INTERVAL) {
            this.contextReadAt = Date.now();
            await this.update(async (query) => ({ context: await readContext(query) }));
        }
    }

    private async update(read: (query: Query) => Promise<Partial<Usage>>): Promise<void> {
        try {
            if (this.query) {
                const fresh = await read(this.query);

                this.usage = { ...this.usage, ...fresh };
                this.emit({ type: 'usage', usage: this.usage });
            }
        } catch {
            // Older versions do not report this; the last known values stay.
        }
    }

    private receive(message: Entry & Record<string, any>): void {
        if (message.type === 'system' && message.subtype === 'init') {
            this.saved = true;
            this.noteMode(message.permissionMode);
        } else if (message.type === 'system' && message.subtype === 'status') {
            this.noteMode(message.permissionMode);
        } else if (message.type === 'system' && message.subtype === 'permission_denied' && this.mode === 'auto') {
            this.show({ id: randomUUID(), kind: 'notice', text: `Auto mode blocked ${message.tool_name}: ${message.decision_reason || message.message}` });
        } else if (message.type === 'stream_event' && !message.parent_tool_use_id) {
            const { type, content_block: block, delta } = message.event;

            if (type === 'message_start') {
                this.noteModel(this.transcript.using(message.event.message?.model));
            } else if (type === 'content_block_start' && block.type === 'text') {
                this.draft = randomUUID();
                this.show({ id: this.draft, kind: 'text', text: '' });
            } else if (type === 'content_block_delta' && delta.type === 'text_delta' && this.draft) {
                const item = this.transcript.items.get(this.draft)!;

                item.text += delta.text;
                this.emit({ type: 'delta', id: this.draft, text: delta.text });
            }
        } else if (message.type === 'assistant' || message.type === 'user') {
            const changed = this.transcript.apply(message, this.draft);

            if (changed.some((item) => item.kind === 'text')) {
                this.draft = undefined;
            }

            changed.filter((item) => item.kind !== 'user').forEach((item) => this.emit({ type: 'item', item }));

            if (message.type === 'user') {
                void this.refreshContext();
            }
        } else if (message.type === 'result') {
            this.draft = undefined;

            if (message.subtype !== 'success') {
                this.show({ id: randomUUID(), kind: 'notice', text: 'The turn ended before it was finished.' });
            }

            this.setRunning(false);
            void this.refreshUsage();
        }
    }

    private noteMode(mode?: string): void {
        const known = MODES.find((one) => one === mode);

        if (known && known !== this.mode) {
            this.mode = known;
            this.emitState();
        }
    }

    private noteModel(changed: Item[]): void {
        changed.forEach((item) => this.emit({ type: 'item', item }));
        this.emitState();
    }

    /** Hold a tool call until someone on the page approves or denies it. */
    private ask(name: string, input: Record<string, unknown>, signal: AbortSignal, suggestions?: PermissionUpdate[]): Promise<PermissionResult> {
        return new Promise((resolve) => {
            const id = randomUUID();
            const item: Item = { id, kind: 'permission', name, input, status: 'pending', canAlways: Boolean(suggestions?.length) };

            const settle = ({ allow, always, answers }: Answer) => {
                this.pending.delete(id);
                signal.removeEventListener('abort', abort);
                this.show({ ...item, status: allow ? 'allowed' : 'denied' });

                if (!allow) {
                    return resolve({ behavior: 'deny', message: 'The user did not allow this.' });
                }

                if (name === 'ExitPlanMode') {
                    this.mode = 'default';
                    this.emitState();
                }

                resolve({
                    behavior: 'allow',
                    updatedInput: answers ? { ...input, answers } : input,
                    ...(always && suggestions ? { updatedPermissions: suggestions.map((update) => ({ ...update, destination: 'session' as const })) } : {}),
                });
            };
            const abort = () => settle({ allow: false });

            this.pending.set(id, settle);
            signal.addEventListener('abort', abort);
            this.show(item);
        });
    }

    private denyAll(): void {
        this.pending.forEach((settle) => settle({ allow: false }));
    }

    private fail(message: string): void {
        this.show({ id: randomUUID(), kind: 'notice', text: message, error: true });
        this.query?.close();
        this.query = undefined;
        this.setRunning(false);
    }

    private show(item: Item): void {
        this.emit({ type: 'item', item: this.transcript.upsert(item) });
    }

    private setRunning(running: boolean): void {
        this.running = running;
        this.emitState();
    }

    private emitState(): void {
        this.emit({ type: 'state', ...this.state() });
    }

    private state(): ChatState {
        return {
            running: this.running,
            mode: this.mode,
            model: this.model,
            effort: this.effort,
            answering: this.transcript.model,
            models: this.models,
        };
    }

    private emit(event: ChatEvent): void {
        this.listeners.forEach((listener) => listener(event));
    }
}

/** Keeps conversations running while browsers come and go. */
export class AgentManager {
    private chats = new Map<string, Chat>();

    readonly runtime: AgentRuntime;
    readonly uploads: Uploads;
    private run: typeof sdkQuery;

    constructor(runtime = new AgentRuntime(), run: typeof sdkQuery = sdkQuery, uploads = new Uploads()) {
        this.uploads = uploads;
        this.runtime = runtime;
        this.run = run;
    }

    /** Whether any conversation is still kept. */
    get busy(): boolean {
        return this.chats.size > 0;
    }

    attach(key: string, id: string, target: Target, listener: ChatListener): Chat {
        if (!isChatId(id)) {
            throw new Error('Unknown conversation.');
        }

        const chat = this.chats.get(key) ?? new Chat(id, target, this.runtime, this.run, this.uploads);

        this.chats.set(key, chat);
        clearTimeout(chat.timer);
        chat.listeners.add(listener);

        return chat;
    }

    detach(key: string, listener: ChatListener): void {
        const chat = this.chats.get(key);

        if (chat?.listeners.delete(listener) && chat.listeners.size === 0) {
            this.expire(key, chat);
        }
    }

    /** Save a file for the next message of a conversation and return its new name. */
    upload(container: string | null, cwd: string, chat: string, name: string, data: string): Promise<string> {
        if (!isChatId(chat)) {
            throw new Error('Unknown conversation.');
        }

        return this.uploads.save(container, cwd, chat, name, data);
    }

    /** Return an attached image for showing it on the page. */
    async image(container: string | null, cwd: string, chat: string, name: string): Promise<{ type: string; data: string }> {
        if (!isChatId(chat)) {
            throw new Error('Unknown conversation.');
        }

        const data = await this.uploads.read(container, cwd, chat, name);
        const type = imageType(data);

        if (!type) {
            throw new Error('This file is not an image.');
        }

        return { type, data: data.toString('base64') };
    }

    /** Return any attached file as base64 for previewing it on the page. */
    async file(container: string | null, cwd: string, chat: string, name: string): Promise<{ data: string }> {
        if (!isChatId(chat)) {
            throw new Error('Unknown conversation.');
        }

        return { data: (await this.uploads.read(container, cwd, chat, name)).toString('base64') };
    }

    /** List the saved conversations of a project, newest first. */
    async history(cwd: string, container: string | null): Promise<{ id: string; title: string; modified: number }[]> {
        const files = (await this.runtime.sessions(cwd, container))
            .filter(({ id }) => isChatId(id))
            .sort((first, second) => second.modified - first.modified)
            .slice(0, 50);
        const sessions = [];

        for (const { id, modified } of files) {
            const title = titleOf(parseEntries((await this.runtime.read(cwd, container, id)) ?? ''));

            if (title) {
                sessions.push({ id, title, modified });
            }
        }

        return sessions;
    }

    closeIn(cwd: string, container: string | null): void {
        this.chats.forEach((chat, key) => {
            const { target } = chat;

            if ((target.cwd === cwd || target.cwd.startsWith(`${cwd}/`)) && (target.container ?? null) === container) {
                chat.close();
                this.chats.delete(key);
            }
        });
    }

    closeAll(): void {
        this.chats.forEach((chat) => chat.close());
        this.chats.clear();
    }

    private expire(key: string, chat: Chat): void {
        chat.timer = setTimeout(() => {
            if (chat.busy) {
                return this.expire(key, chat);
            }

            chat.close();
            this.chats.delete(key);
        }, chat.ttl);
        chat.timer.unref();
    }
}
