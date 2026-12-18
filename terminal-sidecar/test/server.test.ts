import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { AgentManager } from '../src/agent.ts';
import { PasswordGate } from '../src/password.ts';
import { PtyManager } from '../src/ptyManager.ts';
import { createServer, createWorkerServer } from '../src/server.ts';
import { Workers } from '../src/workers.ts';

const secret = 's'.repeat(32);
const me = userInfo();
const sockets = await mkdtemp(join(tmpdir(), 'ownshell-run-'));
const workers = new Workers(sockets);
const accounts = (name: string) => (name === me.username ? { name, uid: me.uid, gid: me.gid, home: me.homedir, shell: '/bin/bash', admin: false } : null);

test('a shell survives a reconnect and runs in the worker of the user', { timeout: 15_000 }, async () => {
    const manager = new PtyManager();
    const worker = createWorkerServer(manager, new AgentManager(), new PasswordGate(me.username, async () => false));
    worker.listen(join(sockets, `${me.username}.sock`));
    const server = createServer({ host: '127.0.0.1', port: 0, secret, workers, accounts });
    await once(server, 'listening');
    const { port } = server.address() as { port: number };

    const claims = { aud: 'terminal', sub: 1, cwd: '/tmp', user: me.username, exp: Date.now() / 1000 + 60 };
    const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const token = `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;

    const connect = async () => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}/?token=${token}`, { origin: `http://127.0.0.1:${port}` });
        await once(socket, 'open');

        return socket;
    };
    const send = (socket: WebSocket, event: string, data = {}) =>
        socket.send(JSON.stringify({ event, payload: { sessionId: 'a', ...data } }));
    const waitFor = (socket: WebSocket, text: string) =>
        new Promise<void>((resolve) => {
            let output = '';
            socket.on('message', (raw) => {
                output += JSON.parse(raw.toString()).payload.data ?? '';

                if (output.includes(text)) {
                    resolve();
                }
            });
        });

    const first = await connect();
    send(first, 'terminal:attach');
    const done = waitFor(first, 'value=42');
    send(first, 'terminal:input', { data: 'KEEP=42; echo value=$KEEP\n' });
    await done;
    first.close();
    await once(first, 'close');

    const second = await connect();
    const again = waitFor(second, 'still=42');
    send(second, 'terminal:attach');
    send(second, 'terminal:input', { data: 'echo still=$KEEP\n' });
    await again;
    assert.equal(manager.size, 1);

    second.close();
    manager.closeAll();
    server.close();
    worker.close();
});

test('other origins and tokens without a user are refused', async () => {
    const server = createServer({ host: '127.0.0.1', port: 0, secret, workers, accounts });
    await once(server, 'listening');
    const { port } = server.address() as { port: number };

    const socket = new WebSocket(`ws://127.0.0.1:${port}/`, { origin: 'https://evil.test' });
    await once(socket, 'error');

    const payload = Buffer.from(JSON.stringify({ aud: 'terminal', sub: 1, cwd: '/tmp', exp: Date.now() / 1000 + 60 })).toString('base64url');
    const token = `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
    const anonymous = new WebSocket(`ws://127.0.0.1:${port}/?token=${token}`, { origin: `http://127.0.0.1:${port}` });
    await once(anonymous, 'error');

    server.close();
    await rm(sockets, { recursive: true, force: true });
});
