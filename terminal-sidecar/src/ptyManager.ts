import { existsSync } from 'node:fs';
import { spawn, type IPty } from 'node-pty';
import { execAs } from './containers.ts';
import type { Identity } from './users.ts';

export type Listener = {
    output(data: string): void;
    exit(code: number): void;
};

export type Target = { cwd: string; container?: string | null };

type Session = {
    pty: IPty;
    target: Target;
    buffer: string;
    listeners: Set<Listener>;
    timer?: NodeJS.Timeout;
};

const BUFFER_LIMIT = 200_000;

function execArguments(container: string, cwd: string, user?: Identity): string[] {
    const shell = 'command -v bash >/dev/null && exec bash -l; exec sh -l';

    return ['exec', '-it', ...execAs(container, user), '-e', 'TERM=xterm-256color', '-w', cwd, container, 'sh', '-c', shell];
}

/** Keeps shells alive while browsers attach and detach. */
export class PtyManager {
    private sessions = new Map<string, Session>();

    private shell: string;
    private idleTtl: number;
    private user?: Identity;

    /** With a user, only shells in containers are opened, running as that user. */
    constructor(shell = '/bin/bash', idleTtl = 24 * 60 * 60 * 1000, user?: Identity) {
        this.shell = shell;
        this.idleTtl = idleTtl;
        this.user = user;
    }

    get size(): number {
        return this.sessions.size;
    }

    /** Join an existing session or start one, replaying recent output. */
    attach(key: string, target: Target, cols: number, rows: number, listener: Listener): void {
        const session = this.sessions.get(key) ?? this.create(key, target, cols, rows);

        clearTimeout(session.timer);
        session.listeners.add(listener);

        if (session.buffer) {
            listener.output(session.buffer);
        }
    }

    write(key: string, data: string): void {
        this.sessions.get(key)?.pty.write(data);
    }

    resize(key: string, cols: number, rows: number): void {
        this.sessions.get(key)?.pty.resize(cols, rows);
    }

    detach(key: string, listener: Listener): void {
        const session = this.sessions.get(key);

        if (!session?.listeners.delete(listener) || session.listeners.size > 0) {
            return;
        }

        session.timer = setTimeout(() => session.pty.kill('SIGHUP'), this.idleTtl);
    }

    /** Close the shells that were opened in one project. */
    closeIn(cwd: string, container: string | null): void {
        this.sessions.forEach(({ pty, target }) => {
            if ((target.cwd === cwd || target.cwd.startsWith(`${cwd}/`)) && (target.container ?? null) === container) {
                pty.kill('SIGHUP');
            }
        });
    }

    closeAll(): void {
        this.sessions.forEach((session) => session.pty.kill('SIGHUP'));
    }

    private create(key: string, target: Target, cols: number, rows: number): Session {
        const { cwd, container } = target;

        if (!container && this.user) {
            throw new Error('Shells on the server are opened by the service of the user.');
        }

        if (!container && !existsSync(cwd)) {
            throw new Error(`Folder ${cwd} does not exist on the server.`);
        }

        const { HOME, USER, PATH, LANG } = process.env;
        const [file, args] = container ? ['docker', execArguments(container, cwd, this.user)] : [this.shell, ['-l']];
        const pty = spawn(file, args, {
            name: 'xterm-256color',
            cwd: container ? '/' : cwd,
            cols,
            rows,
            env: { HOME, USER, PATH, LANG, TERM: 'xterm-256color' },
        });
        const session: Session = { pty, target, buffer: '', listeners: new Set() };

        pty.onData((data) => {
            session.buffer = (session.buffer + data).slice(-BUFFER_LIMIT);
            session.listeners.forEach((listener) => listener.output(data));
        });

        pty.onExit(({ exitCode }) => {
            clearTimeout(session.timer);
            this.sessions.delete(key);
            session.listeners.forEach((listener) => listener.exit(exitCode));
        });

        this.sessions.set(key, session);

        return session;
    }
}
