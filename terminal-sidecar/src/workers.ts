import { request as httpRequest, type IncomingMessage } from 'node:http';
import { connect } from 'node:net';
import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import type { Duplex } from 'node:stream';
import { INSTANCE } from './instance.ts';
import { RpcError, type Params } from './rpc.ts';
import type { Identity } from './users.ts';

export const CLAIMS_HEADER = 'x-ownshell-claims';
export const NOT_RUNNING = `Your OwnShell worker is not running on the server. Start it there with: systemctl --user start ownshell-worker-${INSTANCE}`;

const gone = (error: NodeJS.ErrnoException) => error.code === 'ENOENT' || error.code === 'ECONNREFUSED';

/** Reaches the worker that each user runs under their own account. */
export class Workers {
    private folder: string;

    constructor(folder: string) {
        this.folder = folder;
    }

    /** The socket of a user's worker, but only when a file made by that very user stands there. */
    socketOf(user: Identity): string {
        const path = join(this.folder, `${user.name}.sock`);

        try {
            const stat = lstatSync(path);

            if (stat.isSocket() && stat.uid === user.uid) {
                return path;
            }
        } catch {}

        throw new RpcError(409, NOT_RUNNING);
    }

    ready(user: Identity): boolean {
        try {
            this.socketOf(user);

            return true;
        } catch {
            return false;
        }
    }

    /** Run a method in the worker of a user. */
    call(user: Identity, method: string, params: Params): Promise<unknown> {
        const body = JSON.stringify({ method, params });
        const socketPath = this.socketOf(user);

        return new Promise((resolve, reject) => {
            const request = httpRequest(
                { socketPath, path: '/rpc', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } },
                (response) => {
                    let text = '';

                    response.setEncoding('utf8');
                    response.on('data', (chunk) => (text += chunk));
                    response.on('end', () => {
                        try {
                            const { result, message } = JSON.parse(text) as { result?: unknown; message?: string };

                            response.statusCode === 200 ? resolve(result) : reject(new RpcError(response.statusCode ?? 500, message ?? 'The request failed.'));
                        } catch {
                            reject(new Error('Your worker answered badly.'));
                        }
                    });
                },
            );

            request.on('error', (error: NodeJS.ErrnoException) => reject(gone(error) ? new RpcError(409, NOT_RUNNING) : error));
            request.end(body);
        });
    }

    /** Hand a WebSocket upgrade to the worker of a user, with the checked claims in a header. */
    upgrade(user: Identity, request: IncomingMessage, socket: Duplex, head: Buffer, claims: object): void {
        let path: string;

        try {
            path = this.socketOf(user);
        } catch {
            return void socket.end('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n');
        }

        const upstream = connect(path);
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
        upstream.on('error', () => socket.destroy());
        socket.on('error', () => upstream.destroy());
    }
}
