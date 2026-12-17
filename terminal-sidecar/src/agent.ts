import { randomUUID } from 'node:crypto';
import { query as sdkQuery, type PermissionResult, type PermissionUpdate, type Query, type SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { agentEnvironment, AgentRuntime } from './agentRuntime.ts';
import type { Target } from './ptyManager.ts';
import { parseEntries, titleOf, Transcript, type Entry, type Item } from './transcript.ts';

export type Mode = 'default' | 'acceptEdits' | 'plan';

export type ChatEvent =
    | { type: 'item'; item: Item }
    | { type: 'delta'; id: string; text: string }
    | { type: 'state'; running: boolean; mode: Mode; model: string };

export type ChatListener = (event: ChatEvent) => void;

export type Answer = { allow: boolean; always?: boolean; answers?: Record<string, string> };

const MODES: Mode[] = ['default', 'acceptEdits', 'plan'];
const MODELS = ['', 'opus', 'sonnet', 'haiku'];
const IDLE_TTL = 30 * 60 * 1000;

export const isChatId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);

/** One conversation and the Claude Code process behind it. */
export class Chat {
    listeners = new Set<ChatListener>();
    ready: Promise<void>;
    timer?: NodeJS.Timeout;

    private transcript = new Transcript();
    private pending = new Map<string, (answer: Answer) => void>();
    private query?: Query;
    private push?: (message: SDKUserMessage | null) => void;
    private saved = false;
    private running = false;
    private mode: Mode = 'default';
    private model = '';
    private draft?: string;

    readonly target: Target;
    private id: string;
    private runtime: AgentRuntime;
    private run: typeof sdkQuery;

    constructor(id: string, target: Target, runtime: AgentRuntime, run: typeof sdkQuery) {
        this.id = id;
        this.target = target;
        this.runtime = runtime;
        this.run = run;
        this.ready = this.load();
    }

    get busy(): boolean {
        return this.running;
    }

    snapshot() {
        return { items: [...this.transcript.items.values()], running: this.running, mode: this.mode, model: this.model };
    }

    async send(text: string): Promise<void> {
        await this.ready;

        if (this.running || !text.trim()) {
            return;
        }

        this.show({ id: randomUUID(), kind: 'user', text });
        this.setRunning(true);

        try {
            if (!this.query) {
                await this.start();
            }

            this.push!({ type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null });
        } catch (error) {
            this.fail((error as Error).message);
        }
    }

    async interrupt(): Promise<void> {
        this.denyAll();
        await this.query?.interrupt().catch(() => {});
    }

    async setMode(mode: Mode): Promise<void> {
        if (MODES.includes(mode)) {
            this.mode = mode;
            await this.query?.setPermissionMode(mode).catch(() => {});
            this.emitState();
        }
    }

    async setModel(model: string): Promise<void> {
        if (MODELS.includes(model)) {
            this.model = model;
            await this.query?.setModel(model || undefined).catch(() => {});
            this.emitState();
        }
    }

    answer(requestId: string, answer: Answer): void {
        this.pending.get(requestId)?.(answer);
    }

    close(): void {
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
                systemPrompt: { type: 'preset', preset: 'claude_code' },
                settingSources: ['user', 'project', 'local'],
                includePartialMessages: true,
                canUseTool: (name, input, options) => this.ask(name, input, options.signal, options.suggestions),
            },
        });

        this.query = query;
        void this.consume(query);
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
            if (this.query === query) {
                this.fail((error as Error).message);
            }
        }

        if (this.query === query) {
            this.query = undefined;
        }
    }

    private receive(message: Entry & Record<string, any>): void {
        if (message.type === 'system' && message.subtype === 'init') {
            this.saved = true;
        } else if (message.type === 'stream_event' && !message.parent_tool_use_id) {
            const { type, content_block: block, delta } = message.event;

            if (type === 'content_block_start' && block.type === 'text') {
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
        } else if (message.type === 'result') {
            this.draft = undefined;

            if (message.subtype !== 'success') {
                this.show({ id: randomUUID(), kind: 'notice', text: 'The turn ended before it was finished.' });
            }

            this.setRunning(false);
        }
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
        this.emit({ type: 'state', running: this.running, mode: this.mode, model: this.model });
    }

    private emit(event: ChatEvent): void {
        this.listeners.forEach((listener) => listener(event));
    }
}

/** Keeps conversations running while browsers come and go. */
export class AgentManager {
    private chats = new Map<string, Chat>();

    readonly runtime: AgentRuntime;
    private run: typeof sdkQuery;

    constructor(runtime = new AgentRuntime(), run: typeof sdkQuery = sdkQuery) {
        this.runtime = runtime;
        this.run = run;
    }

    attach(key: string, id: string, target: Target, listener: ChatListener): Chat {
        if (!isChatId(id)) {
            throw new Error('Unknown conversation.');
        }

        const chat = this.chats.get(key) ?? new Chat(id, target, this.runtime, this.run);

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
        }, IDLE_TTL);
        chat.timer.unref();
    }
}
