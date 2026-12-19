import { createServer as createHttpServer, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { AgentManager } from './agent.ts';
import { handleAgent } from './agentSocket.ts';
import { Network, type NetworkInput } from './network.ts';
import { Sites, type SiteInput } from './sites.ts';
import type { PasswordGate } from './password.ts';
import { PtyManager, type Listener } from './ptyManager.ts';
import { rpcHandler, RpcError, runMethod, userMethods, type Methods, type Params } from './rpc.ts';
import { SystemStats } from './stats.ts';
import { validateToken, type TokenClaims } from './tokenValidator.ts';
import { ProjectUsage } from './usage.ts';
import { accountOf, listUsers, type Identity } from './users.ts';
import { CLAIMS_HEADER, Workers } from './workers.ts';

type BrokerOptions = {
    host: string;
    port: number;
    secret: string;
    workers: Workers;
    stats?: SystemStats;
    network?: Network;
    sites?: Sites;
    accounts?: typeof accountOf;
    listAccounts?: typeof listUsers;
};

const WRONG = 'Wrong username or password.';

/** Whether the page that opens the socket is on the address it connects to. */
function sameOrigin(origin = '', host = ''): boolean {
    return URL.canParse(origin) && new URL(origin).host === host.toLowerCase();
}

/**
 * The service on the server. It runs as an ordinary user and holds no rights over other accounts:
 * every request of a user goes to the worker that the user runs under their own account.
 */
export function createServer({
    host,
    port,
    secret,
    workers,
    stats = new SystemStats(),
    network = new Network(),
    sites = new Sites(),
    accounts = accountOf,
    listAccounts = listUsers,
}: BrokerOptions): Server {
    const identity = (name: unknown): Identity => {
        const account = accounts(String(name ?? ''));

        if (!account) {
            throw new RpcError(401, 'Unknown account.');
        }

        return account;
    };

    const admin = (claims: TokenClaims) => {
        if (!accounts(claims.user ?? '')?.admin) {
            throw new RpcError(403, 'Only an admin can do this.');
        }
    };

    const caller = (claims: TokenClaims) => {
        const account = accounts(claims.user ?? '');

        if (!account) {
            throw new RpcError(401, 'Unknown account.');
        }

        return { name: account.name, admin: account.admin };
    };

    const own: Record<string, { admin?: boolean; user?: boolean; run: (params: Params, claims: TokenClaims) => unknown }> = {
        'auth.verify': {
            run: async ({ username, password }) => {
                const account = accounts(String(username ?? ''));

                if (!account || !(await workers.call(account, 'auth.check', { password }))) {
                    throw new RpcError(403, WRONG);
                }

                return { uid: account.uid, gid: account.gid, admin: account.admin };
            },
        },
        'account.get': {
            run: ({ username }) => {
                const account = accounts(String(username ?? ''));

                return account && { uid: account.uid, gid: account.gid, admin: account.admin };
            },
        },
        'system.stats': { user: true, run: () => stats.current() },
        'network.status': { admin: true, run: () => network.status() },
        'network.apply': { admin: true, run: (params) => network.apply(params as unknown as NetworkInput) },
        'sites.list': { user: true, run: ({ path }) => sites.list(String(path ?? '')) },
        'sites.save': { user: true, run: (params, claims) => sites.save(caller(claims), params as unknown as SiteInput) },
        'sites.remove': { user: true, run: ({ domain }, claims) => sites.remove(caller(claims), String(domain ?? '')) },
        'users.list': {
            admin: true,
            run: () => listAccounts().map((user) => ({ name: user.name, uid: user.uid, admin: user.admin, ready: workers.ready(user) })),
        },
    };

    const server = createHttpServer(
        rpcHandler(async (request, method, params) => {
            const claims = validateToken(request.headers.authorization?.replace(/^Bearer /, '') ?? '', secret, 'rpc');

            if (!claims) {
                throw new RpcError(401, 'Unauthorized.');
            }

            const handler = Object.hasOwn(own, method) ? own[method] : null;

            if (handler?.admin) {
                admin(claims);
            }

            if (handler) {
                if (handler.user) {
                    identity(claims.user);
                }

                return handler.run(params, claims);
            }

            if (method.startsWith('auth.') || method.startsWith('account.')) {
                throw new RpcError(404, 'Unknown method.');
            }

            return workers.call(identity(claims.user), method, params);
        }),
    );

    server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
        const claims = claimsFrom(request.url, secret);
        const user = claims?.user ? accounts(claims.user) : null;

        if (!claims || !sameOrigin(request.headers.origin, request.headers.host) || !user) {
            return void socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        }

        workers.upgrade(user, request, socket, head, claims);
    });

    server.listen(port, host);

    return server;
}

/** The service of one user: it runs under that user's account and is reached only on its own socket. */
export function createWorkerServer(shells: PtyManager, agents: AgentManager, gate: PasswordGate, usage = new ProjectUsage()): Server {
    const methods: Methods = {
        ...userMethods({ agents, shells, usage }),
        'auth.check': async ({ password }) => gate.verify(password),
    };
    const server = createHttpServer(rpcHandler(async (_request, method, params) => runMethod(methods, method, params)));
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

    server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
        let claims: TokenClaims;

        try {
            claims = JSON.parse(Buffer.from(String(request.headers[CLAIMS_HEADER]), 'base64url').toString()) as TokenClaims;
        } catch {
            return void socket.destroy();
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
            const key = JSON.stringify([claims.sub, claims.cwd, sessionId]);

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
