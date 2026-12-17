import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { PtyManager } from '../src/ptyManager.ts';
import { createServer } from '../src/server.ts';

const secret = 's'.repeat(32);
const origin = 'https://ownshell.test';

test('a shell survives a reconnect', { timeout: 15_000 }, async () => {
    const manager = new PtyManager();
    const server = createServer({ host: '127.0.0.1', port: 0, secret, origin, manager });
    await once(server, 'listening');
    const { port } = server.address() as { port: number };

    const payload = Buffer.from(JSON.stringify({ aud: 'terminal', sub: 1, cwd: '/tmp', exp: Date.now() / 1000 + 60 })).toString('base64url');
    const token = `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;

    const connect = async () => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}/?token=${token}`, { origin });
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

    second.close();
    manager.closeAll();
    server.close();
});

test('other origins are refused', async () => {
    const server = createServer({ host: '127.0.0.1', port: 0, secret, origin, manager: new PtyManager() });
    await once(server, 'listening');
    const { port } = server.address() as { port: number };

    const socket = new WebSocket(`ws://127.0.0.1:${port}/`, { origin: 'https://evil.test' });
    await once(socket, 'error');
    server.close();
});
