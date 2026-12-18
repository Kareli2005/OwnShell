import { createServer as createHttpServer, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { AgentManager } from './agent.ts';
import { AgentRuntime } from './agentRuntime.ts';
import { handleAgent } from './agentSocket.ts';
import { Containers } from './containers.ts';
import { Network } from './network.ts';
import { PtyManager, type Listener } from './ptyManager.ts';
import { projectCwd, rpcHandler, RpcError, runMethod, serviceMethods, userMethods, type Methods, type Params } from './rpc.ts';
import { SystemStats } from './stats.ts';
import { validateToken, type TokenClaims } from './tokenValidator.ts';
import { Uploads } from './uploads.ts';
import { canSignIn, listUsers, lookupUser, type Identity } from './users.ts';
import { CLAIMS_HEADER, Workers } from './workers.ts';

type BrokerOptions = {
    host: string;
    port: number;
    secret: string;
    workers: Workers;
    sessions?: ContainerSessions;
    containers?: Containers;
    stats?: SystemStats;
    network?: Network;
};

type Place = { agents: AgentManager; shells: PtyManager; methods: Methods };

/** Methods that touch a user's files, so they run as that user. */
const USER_METHODS = new Set(Object.keys(userMethods(new AgentManager(), () => {})));

/** Whether the page that opens the socket is on the address it connects to. */
function sameOrigin(origin = '', host = ''): boolean {
    return URL.canParse(origin) && new URL(origin).host === host.toLowerCase();
}

/** Shells and chats inside containers, kept by the service and run as the user who opened them. */
export class ContainerSessions {
    private places = new Map<string, Place>();

    for(user: Identity): Place {
        const known = this.places.get(user.name);

        if (known) {
            return known;
        }

        const shells = new PtyManager(undefined, undefined, user);
        const agents = new AgentManager(new AgentRuntime(user), undefined, new Uploads(user));
        const place = { agents, shells, methods: userMethods(agents, (cwd, container) => this.closeIn(cwd, container)) };
        this.places.set(user.name, place);

        return place;
    }

    closeIn(cwd: string, container: string | null): void {
        this.places.forEach(({ agents, shells }) => {
            agents.closeIn(cwd, container);
            shells.closeIn(cwd, container);
        });
    }

    close(name: string): void {
        const place = this.places.get(name);

        place?.agents.closeAll();
        place?.shells.closeAll();
        this.places.delete(name);
    }

    closeAll(): void {
        [...this.places.keys()].forEach((name) => this.close(name));
    }
}

/** The service on the server: it checks Laravel's tokens and sends each user's work to that user's worker. */
export function createServer({
    host,
    port,
    secret,
    workers,
    sessions = new ContainerSessions(),
    containers = new Containers(),
    stats = new SystemStats(),
    network = new Network(),
}: BrokerOptions): Server {
    const service = serviceMethods(containers, stats, network);

    const closeEverywhere = async (cwd: string, container: string | null) => {
        sessions.closeIn(cwd, container);
        await workers.broadcast('shells.close', { cwd, container });
    };

    const own: Methods = {
        ...service,
        'auth.verify': ({ username, password }) => workers.login('verify', String(username), String(password)),
        'auth.start': ({ username, password }) => workers.login('start', String(username), String(password)),
        'users.list': () => listUsers().map(({ name, uid, admin }) => ({ name, uid, admin })),
        'users.close': async ({ username }) => {
            sessions.close(String(username));
            await workers.login('stop', String(username));
        },
        'shells.close': ({ folder }) => closeEverywhere(String(folder), null),
    };

    const forUser = async (claims: TokenClaims, method: string, params: Params) => {
        const user = claims.user ? lookupUser(claims.user) : null;

        if (!canSignIn(user)) {
            throw new RpcError(401, 'Unauthorized.');
        }

        if (params.container && method.startsWith('agent.')) {
            return runMethod(sessions.for(user).methods, method, params);
        }

        if (params.container && method === 'projects.delete') {
            await containers.erase(String(params.container), String(params.name), user);
        }

        const result = await workers.call(user.name, method, params);

        if (method === 'projects.rename' || method === 'projects.delete') {
            await closeEverywhere(projectCwd(params), params.container ? String(params.container) : null);
        }

        return result;
    };

    const server = createHttpServer(
        rpcHandler(async (request, method, params) => {
            const claims = validateToken(request.headers.authorization?.replace(/^Bearer /, '') ?? '', secret, 'rpc');

            if (!claims) {
                throw new RpcError(401, 'Unauthorized.');
            }

            return USER_METHODS.has(method) && !Object.hasOwn(own, method) ? forUser(claims, method, params) : runMethod(own, method, params);
        }),
    );
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

    server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
        const claims = claimsFrom(request.url, secret);
        const user = claims?.user ? lookupUser(claims.user) : null;

        if (!claims || !sameOrigin(request.headers.origin, request.headers.host) || !canSignIn(user)) {
            return socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        }

        if (!claims.container) {
            return workers.upgrade(user.name, request, socket, head, claims);
        }

        const place = sessions.for(user);

        sockets.handleUpgrade(request, socket, head, (ws) =>
            claims.aud === 'agent' ? handleAgent(ws, claims, place.agents) : handleShell(ws, claims, place.shells),
        );
    });

    server.listen(port, host);

    return server;
}

/** The service of one user: it runs as that user and is reached only by the service on its socket. */
export function createWorkerServer(shells: PtyManager, agents: AgentManager): Server {
    const methods = userMethods(agents, (cwd, container) => {
        shells.closeIn(cwd, container);
        agents.closeIn(cwd, container);
    });
    const server = createHttpServer(
        rpcHandler(async (_request, method, params) => {
            if (params.container && method !== 'shells.close' && !method.startsWith('projects.')) {
                throw new RpcError(400, 'Containers are handled by the service.');
            }

            return runMethod(methods, method, params);
        }),
    );
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

    server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
        let claims: TokenClaims;

        try {
            claims = JSON.parse(Buffer.from(String(request.headers[CLAIMS_HEADER]), 'base64url').toString()) as TokenClaims;
        } catch {
            return socket.destroy();
        }

        if (claims.container) {
            return socket.destroy();
        }

        sockets.handleUpgrade(request, socket, head, (ws) =>
            claims.aud === 'agent' ? handleAgent(ws, claims, agents) : handleShell(ws, claims, shells),
        );
    });

    return server;
}

function claimsFrom(url: string | undefined, secret: string): TokenClaims | null {
    const token = new URL(url ?? '/', 'http://localhost').searchParams.get('token');

    return token ? (validateToken(token, secret, 'terminal') ?? validateToken(token, secret, 'agent')) : null;
}

function handleShell(socket: WebSocket, claims: TokenClaims, manager: PtyManager): void {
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
