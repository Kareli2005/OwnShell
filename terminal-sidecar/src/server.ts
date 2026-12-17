import { WebSocketServer, type WebSocket } from 'ws';
import { PtyManager, type Listener } from './ptyManager.ts';
import { validateToken, type TokenClaims } from './tokenValidator.ts';

type Options = {
    host: string;
    port: number;
    secret: string;
    origin: string;
    manager: PtyManager;
};

/** WebSocket server that only accepts signed tokens from the app's own origin. */
export function createServer({ host, port, secret, origin, manager }: Options): WebSocketServer {
    const server = new WebSocketServer({
        host,
        port,
        maxPayload: 64 * 1024,
        verifyClient: ({ req }: { req: { url?: string; headers: { origin?: string } } }) =>
            req.headers.origin === origin && claimsFrom(req.url, secret) !== null,
    });

    server.on('connection', (socket, request) => {
        handle(socket, claimsFrom(request.url, secret)!, manager);
    });

    return server;
}

function claimsFrom(url: string | undefined, secret: string): TokenClaims | null {
    const token = new URL(url ?? '/', 'http://localhost').searchParams.get('token');

    return token ? validateToken(token, secret) : null;
}

function handle(socket: WebSocket, claims: TokenClaims, manager: PtyManager): void {
    const attached = new Map<string, Listener>();

    const send = (event: string, payload: object) => socket.send(JSON.stringify({ event, payload }));
    const heartbeat = setInterval(() => socket.ping(), 30_000);

    socket.on('message', (raw) => {
        let sessionId = '';

        try {
            const { event, payload } = JSON.parse(raw.toString());
            sessionId = String(payload.sessionId);
            const key = `${claims.sub}:${sessionId}`;

            if (event === 'terminal:attach' && !attached.has(key)) {
                const listener: Listener = {
                    output: (data) => send('terminal:output', { sessionId, data }),
                    exit: (exitCode) => {
                        attached.delete(key);
                        send('terminal:state', { sessionId, status: 'exited', exitCode });
                    },
                };

                manager.attach(key, claims.cwd, size(payload.cols, 80), size(payload.rows, 24), listener);
                attached.set(key, listener);
                send('terminal:state', { sessionId, status: 'alive' });
            } else if (event === 'terminal:input' && attached.has(key)) {
                manager.write(key, String(payload.data));
            } else if (event === 'terminal:resize' && attached.has(key)) {
                manager.resize(key, size(payload.cols, 80), size(payload.rows, 24));
            } else if (event === 'terminal:detach' && attached.has(key)) {
                manager.detach(key, attached.get(key)!);
                attached.delete(key);
            }
        } catch (error) {
            send('terminal:error', { sessionId, message: (error as Error).message });
        }
    });

    socket.on('close', () => {
        clearInterval(heartbeat);
        attached.forEach((listener, key) => manager.detach(key, listener));
    });
}

function size(value: unknown, fallback: number): number {
    const number = Number(value);

    return Number.isInteger(number) && number > 0 && number <= 500 ? number : fallback;
}
