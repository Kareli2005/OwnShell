import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AgentManager, type ChatEvent } from '../src/agent.ts';
import { AgentRuntime } from '../src/agentRuntime.ts';
import { titleOf, parseEntries } from '../src/transcript.ts';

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

        return Object.assign(messages, { close() {}, async interrupt() {}, async setPermissionMode() {}, async setModel() {} });
    }) as any;

test('relays a turn and waits for approval', async () => {
    const seen: any = {};
    const manager = new AgentManager(new FakeRuntime(), fakeQuery(seen));
    const events: ChatEvent[] = [];
    const chat = manager.attach('key', ID, { cwd: '/tmp' }, (event) => events.push(event));

    await chat.send('list files');
    await tick();

    const request = chat.snapshot().items.find((item) => item.kind === 'permission')!;

    assert.equal(request.status, 'pending');
    assert.equal(seen.decision, undefined);

    chat.answer(request.id, { allow: true });
    await tick();

    assert.equal(seen.decision.behavior, 'allow');
    assert.equal(seen.sessionId, ID);
    assert.equal(seen.cwd, '/tmp');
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
    const chat = manager.attach('key', ID, { cwd: '/tmp' }, () => {});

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
    const chat = manager.attach('key', ID, { cwd: '/tmp' }, () => {});

    await chat.ready;
    assert.deepEqual(chat.snapshot().items.map((item) => item.text), ['hello there', 'Hi.']);
    assert.equal(titleOf(parseEntries(runtime.file)), 'hello there');

    await chat.send('again');
    await tick();
    assert.equal(seen.resume, ID);
    manager.closeAll();
});

test('refuses ids that are not conversation ids', () => {
    const manager = new AgentManager(new FakeRuntime());

    assert.throws(() => manager.attach('key', '../../etc/passwd', { cwd: '/tmp' }, () => {}), /Unknown/);
});
