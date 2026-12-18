import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AgentManager, type ChatEvent } from '../src/agent.ts';
import { AgentRuntime } from '../src/agentRuntime.ts';
import { describeFiles, imageType, Uploads, uploadsRoot } from '../src/uploads.ts';
import { titleOf, parseEntries, Transcript } from '../src/transcript.ts';

const BASE = mkdtempSync(join(tmpdir(), 'ownshell-'));
const CWD = join(BASE, 'demo');
const UPLOADS = uploadsRoot(CWD);
const ID = '11111111-2222-3333-4444-555555555555';
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

class FakeRuntime extends AgentRuntime {
    file: string | null = null;

    async status() {
        return { installed: true, path: '/usr/bin/claude', version: '1.0.0' };
    }

    async read() {
        return this.file;
    }
}

/** A stand-in for Claude Code that asks to run one command. */
const fakeQuery = (seen: Record<string, unknown>) =>
    (({ prompt, options }: any) => {
        Object.assign(seen, options);

        const messages = (async function* () {
            for await (const message of prompt) {
                seen.prompt = message.message.content;
                yield { type: 'system', subtype: 'init' };
                seen.decision = await options.canUseTool('Bash', { command: 'ls' }, { signal: new AbortController().signal });
                yield { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'ls' } }] } };
                yield { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'a.txt' }] } };
                yield { type: 'assistant', message: { content: [{ type: 'text', text: 'Done.' }] } };
                yield { type: 'result', subtype: 'success' };
            }
        })();

        return Object.assign(messages, { close() {}, async interrupt() {}, async setPermissionMode(mode: string) { if (seen.refuse) { throw new Error('Not available.'); } seen.mode = mode; return { mode }; }, async setModel(model: string) { seen.chosen = model; },
            async applyFlagSettings(settings: object) { seen.settings = settings; },
            async supportedModels() { return [{ value: 'default', resolvedModel: 'big', displayName: 'Default', description: '' }, { value: 'small', resolvedModel: 'small-1', displayName: 'Small', description: '', supportedEffortLevels: ['low'] }]; },
            async getContextUsage() { return { totalTokens: 10, maxTokens: 100, percentage: 10, categories: [{ name: 'Messages', tokens: 10, kind: 'used' }, { name: 'Free space', tokens: 90, kind: 'free' }] }; },
            async usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET() {
                return {
                    session: { total_cost_usd: 0.5, model_usage: { big: { inputTokens: 1, outputTokens: 2, cacheReadInputTokens: 3, cacheCreationInputTokens: 4 } } },
                    subscription_type: 'pro',
                    rate_limits: { five_hour: { utilization: 9, resets_at: null }, seven_day_opus: null, extra_usage: { is_enabled: true, used_credits: 150, monthly_limit: 4000, currency: 'USD', decimal_places: 2 } },
                };
            },
        });
    }) as any;

test('relays a turn and waits for approval', async () => {
    const seen: any = {};
    const manager = new AgentManager(new FakeRuntime(), fakeQuery(seen));
    const events: ChatEvent[] = [];
    const chat = manager.attach('key', ID, { cwd: CWD }, (event) => events.push(event));

    await chat.send('list files');
    await tick();

    const request = chat.snapshot().items.find((item) => item.kind === 'permission')!;

    assert.equal(request.status, 'pending');
    assert.equal(seen.decision, undefined);

    chat.answer(request.id, { allow: true });
    await tick();

    assert.equal(seen.decision.behavior, 'allow');
    assert.equal(seen.sessionId, ID);
    assert.equal(seen.cwd, CWD);
    assert.equal(seen.permissionMode, 'default');
    assert.equal(seen.env.TERMINAL_SIGNING_SECRET, undefined);
    assert.deepEqual(chat.snapshot().items.map((item) => item.kind), ['user', 'permission', 'tool', 'text']);
    assert.equal(chat.snapshot().items[2].result, 'a.txt');
    assert.equal(chat.snapshot().running, false);
    manager.closeAll();
});

test('denies a waiting tool call when interrupted', async () => {
    const seen: any = {};
    const manager = new AgentManager(new FakeRuntime(), fakeQuery(seen));
    const chat = manager.attach('key', ID, { cwd: CWD }, () => {});

    await chat.send('list files');
    await tick();
    await chat.interrupt();
    await tick();

    assert.equal(seen.decision.behavior, 'deny');
    manager.closeAll();
});

test('reopens a saved conversation', async () => {
    const runtime = new FakeRuntime();
    runtime.file = [
        { type: 'user', message: { content: '<command-name>/clear</command-name>' } },
        { type: 'user', message: { content: 'hello there' } },
        { type: 'assistant', message: { content: [{ type: 'text', text: 'Hi.' }] } },
    ]
        .map((line) => JSON.stringify(line))
        .join('\n');

    const seen: any = {};
    const manager = new AgentManager(runtime, fakeQuery(seen));
    const chat = manager.attach('key', ID, { cwd: CWD }, () => {});

    await chat.ready;
    assert.deepEqual(chat.snapshot().items.map((item) => item.text), ['hello there', 'Hi.']);
    assert.equal(titleOf(parseEntries(runtime.file)), 'hello there');

    await chat.send('again');
    await tick();
    assert.equal(seen.resume, ID);
    manager.closeAll();
});

test('reports models, usage and model changes', async () => {
    const seen: any = {};
    const manager = new AgentManager(new FakeRuntime(), fakeQuery(seen));
    const chat = manager.attach('key', ID, { cwd: CWD }, () => {});

    await tick();

    const { usage, models } = chat.snapshot();

    assert.deepEqual(models.map(({ value }) => value), ['', 'small']);
    assert.deepEqual(usage.context, { used: 10, max: 100, percent: 10, parts: [{ name: 'Messages', tokens: 10 }] });
    assert.deepEqual(usage.tokens, { input: 5, output: 2, cached: 3 });
    assert.deepEqual(usage.limits, [{ label: '5-hour limit', percent: 9, resetsAt: null }]);
    assert.deepEqual(usage.credits, { enabled: true, used: 1.5, limit: 40, currency: 'USD' });

    await chat.setModel('unknown');
    assert.equal(chat.snapshot().model, '');
    await chat.setModel('small');
    assert.equal(seen.chosen, 'small');
    await chat.setEffort('low');
    assert.deepEqual(seen.settings, { effortLevel: 'low' });
    manager.closeAll();

    const transcript = new Transcript();
    const reply = (model: string) => ({ type: 'assistant', message: { model, content: [{ type: 'text', text: 'Hi.' }] } });

    assert.deepEqual([reply('a'), reply('a'), reply('b')].flatMap((entry) => transcript.apply(entry)).map(({ kind }) => kind), ['text', 'text', 'model', 'text']);
});

test('changes the mode at once and goes back when it is refused', async () => {
    const seen: any = {};
    const manager = new AgentManager(new FakeRuntime(), fakeQuery(seen));
    const chat = manager.attach('key', ID, { cwd: CWD }, () => {});

    await tick();

    const change = chat.setMode('auto');

    assert.equal(chat.snapshot().mode, 'auto');
    await change;
    assert.equal(seen.mode, 'auto');

    seen.refuse = true;
    await assert.rejects(chat.setMode('plan'), /Not available/);
    assert.equal(chat.snapshot().mode, 'auto');
    manager.closeAll();
});

test('sends attached files and shows them again later', async () => {
    const home = process.env.HOME;
    process.env.HOME = await mkdtemp(join(tmpdir(), 'ownshell-'));

    try {
        const seen: any = {};
        const manager = new AgentManager(new FakeRuntime(), fakeQuery(seen));
        const chat = manager.attach('key', ID, { cwd: CWD }, () => {});
        const png = Buffer.from('\x89PNG\r\n\x1a\n....', 'latin1');
        const image = await manager.upload(null, CWD, ID, 'a b.png', png.toString('base64'));
        const text = await manager.upload(null, CWD, ID, '../../x\n"$(id)".txt', Buffer.from('hi').toString('base64'));
        const path = await new Uploads().path(null, CWD, ID, text);

        assert.match(image, /^[0-9a-f]{8}-a b\.png$/);
        assert.ok(path.startsWith(`${UPLOADS}/chats/${ID}/`) && !text.includes('/'));
        assert.ok((await stat(`${UPLOADS}/files`)).isDirectory());
        assert.deepEqual(await manager.image(null, CWD, ID, image), { type: 'image/png', data: png.toString('base64') });
        await assert.rejects(manager.image(null, CWD, ID, text), /not an image/);
        assert.deepEqual(await manager.file(null, CWD, ID, text), { data: Buffer.from('hi').toString('base64') });
        await assert.rejects(manager.image(null, CWD, ID, '../secret'), /Unknown/);

        await chat.send('look', [image, text]);
        await tick();
        assert.deepEqual(seen.prompt.map(({ type }: any) => type), ['image', 'text', 'text']);
        assert.deepEqual(chat.snapshot().items[0].files, [image, text]);

        const signal = new AbortController().signal;
        assert.equal((await seen.canUseTool('Read', { file_path: path }, { signal })).behavior, 'allow');

        const [item] = new Transcript().apply({ type: 'user', message: { content: seen.prompt } });
        assert.deepEqual([item.text, item.files], ['look', [image, text]]);
        assert.equal(titleOf([{ type: 'user', message: { content: [{ type: 'text', text: describeFiles([path]) }] } }]), text.slice(9));
        assert.equal(imageType(Buffer.from('plain')), null);
        manager.closeAll();
    } finally {
        await rm(process.env.HOME!, { recursive: true });
        process.env.HOME = home;
    }
});

test('refuses ids that are not conversation ids', () => {
    const manager = new AgentManager(new FakeRuntime());

    assert.throws(() => manager.attach('key', '../../etc/passwd', { cwd: CWD }, () => {}), /Unknown/);
});

test('files over 30 MB are refused', async () => {
    const big = Buffer.alloc(30 * 1024 * 1024 + 1).toString('base64');

    await assert.rejects(new Uploads().save(null, CWD, ID, 'big.bin', big), /30 MB/);
});
