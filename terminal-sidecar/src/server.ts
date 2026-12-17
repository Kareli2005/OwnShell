import { createServer as createHttpServer, type Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { AgentManager } from './agent.ts';
import { handleAgent } from './agentSocket.ts';
import { PtyManager, type Listener } from './ptyManager.ts';
import { createRpc } from './rpc.ts';
import { validateToken, type TokenClaims } from './tokenValidator.ts';

type Options = {
    host: string;
    port: number;
    secret: string;
    origin: string;
    manager: PtyManager;
    agents?: AgentManager;
};

/** Serves shells to the app's own origin and answers signed requests from Laravel. */
export function createServer({ host, port, secret, origin, manager, agents = new AgentManager() }: Options): Server {
    const close = (cwd: string, container: string | null) => {
        manager.closeIn(cwd, container);
        agents.closeIn(cwd, container);
    };
    const server = createHttpServer(createRpc(secret, close, agents));
    const sockets = new WebSocketServer({
        server,
        maxPayload: 1024 * 1024,
        verifyClient: ({ req }: { req: { url?: string; headers: { origin?: string } } }) =>
            req.headers.origin === origin && claimsFrom(req.url, secret) !== null,
    });

    sockets.on('connection', (socket, request) => {
        const claims = claimsFrom(request.url, secret)!;

        claims.aud === 'agent' ? handleAgent(socket, claims, agents) : handle(socket, claims, manager);
    });

    server.listen(port, host);

    return server;
}

function claimsFrom(url: string | undefined, secret: string): TokenClaims | null {
    const token = new URL(url ?? '/', 'http://localhost').searchParams.get('token');

    return token ? (validateToken(token, secret, 'terminal') ?? validateToken(token, secret, 'agent')) : null;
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
            const key = JSON.stringify([claims.sub, claims.container ?? null, claims.cwd, sessionId]);

            if (event === 'terminal:attach' && !attached.has(key)) {
                const listener: Listener = {
                    output: (data) => send('terminal:output', { sessionId, data }),
                    exit: (exitCode) => {
                        attached.delete(key);
                        send('terminal:state', { sessionId, status: 'exited', exitCode });
                    },
                };

                manager.attach(key, claims, size(payload.cols, 80), size(payload.rows, 24), listener);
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
