import { request as httpRequest, type IncomingMessage } from 'node:http';
import { connect } from 'node:net';
import { readdirSync } from 'node:fs';
import type { Duplex } from 'node:stream';
import { join } from 'node:path';
import { RpcError, type Params } from './rpc.ts';
import { USERNAME } from './users.ts';

export const CLAIMS_HEADER = 'x-ownshell-claims';
export const SIGN_IN_AGAIN = 'Your session on the server ended. Sign in again.';

const stopped = (error: NodeJS.ErrnoException) => error.code === 'ENOENT' || error.code === 'ECONNREFUSED';

/** Reaches the worker of each user, and the login helper that starts them. */
export class Workers {
    private folder: string;
    private loginSocket: string;

    constructor(folder: string, loginSocket: string) {
        this.folder = folder;
        this.loginSocket = loginSocket;
    }

    /** Run a method in the worker of a user. */
    call(user: string, method: string, params: Params): Promise<unknown> {
        const body = JSON.stringify({ method, params });

        return new Promise((resolve, reject) => {
            const request = httpRequest(
                { socketPath: this.socket(user), path: '/rpc', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } },
                (response) => {
                    let text = '';

                    response.setEncoding('utf8');
                    response.on('data', (chunk) => (text += chunk));
                    response.on('end', () => {
                        try {
                            const { result, message } = JSON.parse(text) as { result?: unknown; message?: string };

                            response.statusCode === 200 ? resolve(result) : reject(new RpcError(response.statusCode ?? 500, message ?? 'The request failed.'));
                        } catch {
                            reject(new Error('The service of the user answered badly.'));
                        }
                    });
                },
            );

            request.on('error', (error: NodeJS.ErrnoException) => reject(stopped(error) ? new RpcError(409, SIGN_IN_AGAIN) : error));
            request.end(body);
        });
    }

    /** Run a method in every running worker, ignoring those that fail. */
    async broadcast(method: string, params: Params): Promise<void> {
        await Promise.all(this.running().map((user) => this.call(user, method, params).catch(() => {})));
    }

    /** Hand a WebSocket upgrade to the worker of a user, with the checked claims in a header. */
    upgrade(user: string, request: IncomingMessage, socket: Duplex, head: Buffer, claims: object): void {
        const upstream = connect(this.socket(user));
        const headers = [`GET ${request.url ?? '/'} HTTP/1.1`];

        for (let index = 0; index < request.rawHeaders.length; index += 2) {
            if (request.rawHeaders[index].toLowerCase() !== CLAIMS_HEADER) {
                headers.push(`${request.rawHeaders[index]}: ${request.rawHeaders[index + 1]}`);
            }
        }

        headers.push(`${CLAIMS_HEADER}: ${Buffer.from(JSON.stringify(claims)).toString('base64url')}`);

        upstream.on('connect', () => {
            upstream.write(`${headers.join('\r\n')}\r\n\r\n`);
            upstream.write(head);
            socket.pipe(upstream).pipe(socket);
        });
        upstream.on('error', (error: NodeJS.ErrnoException) => {
            if (stopped(error) && socket.writable) {
                socket.end('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n');
            } else {
                socket.destroy();
            }
        });
        socket.on('error', () => upstream.destroy());
    }

    /** Ask the login helper; it answers with the account, or fails. */
    login(action: 'verify' | 'start' | 'stop', username: string, password?: string): Promise<unknown> {
        return new Promise((resolve, reject) => {
            const socket = connect(this.loginSocket);
            let text = '';

            socket.setEncoding('utf8');
            socket.setTimeout(60_000, () => socket.destroy(new Error('The login service did not answer.')));
            socket.on('connect', () => socket.write(`${JSON.stringify({ action, username, password })}\n`));
            socket.on('data', (chunk) => (text += chunk));
            socket.on('error', (error: NodeJS.ErrnoException) =>
                reject(stopped(error) ? new Error('The login service of OwnShell is not running.') : error),
            );
            socket.on('end', () => {
                try {
                    const { result, message } = JSON.parse(text) as { result?: unknown; message?: string };

                    message === undefined ? resolve(result ?? null) : reject(new RpcError(403, message));
                } catch {
                    reject(new Error('The login service answered badly.'));
                }
            });
        });
    }

    /** The users whose worker is listening. */
    running(): string[] {
        try {
            return readdirSync(this.folder)
                .filter((name) => name.endsWith('.sock'))
                .map((name) => name.slice(0, -'.sock'.length))
                .filter((name) => USERNAME.test(name));
        } catch {
            return [];
        }
    }

    private socket(user: string): string {
        if (!USERNAME.test(user)) {
            throw new RpcError(401, 'Unknown user.');
        }

        return join(this.folder, `${user}.sock`);
    }
}
