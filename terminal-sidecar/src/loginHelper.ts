import { execFile, spawn } from 'node:child_process';
import { createServer, type Server } from 'node:net';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { canSignIn, listUsers, lookupUser, type Identity } from './users.ts';

const run = promisify(execFile);
const ATTEMPTS = 5;
const LOCK_MS = 60_000;
const REQUEST_LIMIT = 8192;

export type Request = { action: 'verify' | 'start' | 'stop'; username?: unknown; password?: unknown };
export type Verified = { uid: number; gid: number; admin: boolean };

export type HelperOptions = {
    instance: string;
    checkPassword?: (username: string, password: string) => Promise<boolean>;
    lookup?: (name: string) => Identity | null;
    isAdmin?: (name: string) => boolean;
    systemctl?: (...args: string[]) => Promise<void>;
};

/** Ask PAM, through a small script, whether a password is right. */
export function pamCheck(username: string, password: string): Promise<boolean> {
    return new Promise((resolve) => {
        const child = spawn('python3', ['-I', join(import.meta.dirname, '../bin/pam-check.py'), 'ownshell', username], {
            env: {},
            stdio: ['pipe', 'ignore', 'ignore'],
            timeout: 30_000,
        });

        child.on('error', () => resolve(false));
        child.on('close', (code) => resolve(code === 0));
        child.stdin.end(password);
    });
}

/** The only work done as root: check passwords and start or stop the worker of a user. */
export class LoginHelper {
    private failures = new Map<string, { count: number; until: number }>();
    private options: Required<HelperOptions>;

    constructor(options: HelperOptions) {
        this.options = {
            checkPassword: pamCheck,
            lookup: lookupUser,
            isAdmin: (name) => listUsers().some((user) => user.name === name && user.admin),
            systemctl: async (...args) => void (await run('systemctl', args, { timeout: 30_000 })),
            ...options,
        };
    }

    async handle(request: Request): Promise<Verified | null> {
        const username = typeof request.username === 'string' ? request.username : '';
        const user = this.options.lookup(username);

        if (!canSignIn(user)) {
            throw new Error('Wrong username or password.');
        }

        if (request.action === 'stop') {
            await this.options.systemctl('stop', ...this.units(user.name)).catch(() => {});

            return null;
        }

        if (request.action !== 'verify' && request.action !== 'start') {
            throw new Error('Unknown request.');
        }

        const verified = await this.verify(user, request.password);

        if (request.action === 'start') {
            await this.options.systemctl('start', this.units(user.name)[0]);
        }

        return verified;
    }

    private async verify(user: Identity, password: unknown): Promise<Verified> {
        const failed = this.failures.get(user.name);

        if (failed && failed.until > Date.now()) {
            throw new Error('Too many attempts. Try again in a minute.');
        }

        if (typeof password !== 'string' || password.length === 0 || password.length > 1024 || !(await this.options.checkPassword(user.name, password))) {
            const count = (failed?.count ?? 0) + 1;
            this.failures.set(user.name, { count, until: count >= ATTEMPTS ? Date.now() + LOCK_MS : 0 });

            throw new Error('Wrong username or password.');
        }

        this.failures.delete(user.name);

        return { uid: user.uid, gid: user.gid, admin: this.options.isAdmin(user.name) };
    }

    private units(name: string): string[] {
        const unit = `ownshell-worker-${this.options.instance}@${name}`;

        return [`${unit}.socket`, `${unit}.service`];
    }
}

/** Answer one JSON line per connection on a Unix socket. */
export function serveHelper(helper: LoginHelper): Server {
    return createServer((socket) => {
        let body = '';

        socket.setTimeout(60_000, () => socket.destroy());
        socket.on('error', () => {});
        socket.on('data', async (chunk) => {
            body += chunk;

            if (body.length > REQUEST_LIMIT) {
                return socket.destroy();
            }

            if (!body.includes('\n')) {
                return;
            }

            socket.pause();

            try {
                const result = await helper.handle(JSON.parse(body.slice(0, body.indexOf('\n'))) as Request);
                socket.end(`${JSON.stringify({ result })}\n`);
            } catch (error) {
                socket.end(`${JSON.stringify({ message: (error as Error).message })}\n`);
            }
        });
    });
}
