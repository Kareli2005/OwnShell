import { existsSync } from 'node:fs';
import { spawn, type IPty } from 'node-pty';

export type Listener = {
    output(data: string): void;
    exit(code: number): void;
};

type Session = {
    pty: IPty;
    cwd: string;
    buffer: string;
    listeners: Set<Listener>;
    timer?: NodeJS.Timeout;
};

const BUFFER_LIMIT = 200_000;

/** Keeps shells alive while browsers attach and detach. */
export class PtyManager {
    private sessions = new Map<string, Session>();

    private shell: string;
    private idleTtl: number;

    constructor(shell = '/bin/bash', idleTtl = 24 * 60 * 60 * 1000) {
        this.shell = shell;
        this.idleTtl = idleTtl;
    }

    /** Join an existing session or start one, replaying recent output. */
    attach(key: string, cwd: string, cols: number, rows: number, listener: Listener): void {
        const session = this.sessions.get(key) ?? this.create(key, cwd, cols, rows);

        if (session.cwd !== cwd) {
            throw new Error('Session belongs to another folder.');
        }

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

    closeAll(): void {
        this.sessions.forEach((session) => session.pty.kill('SIGHUP'));
    }

    private create(key: string, cwd: string, cols: number, rows: number): Session {
        if (!existsSync(cwd)) {
            throw new Error(`Folder ${cwd} does not exist where the terminal runs.`);
        }

        const { HOME, USER, PATH, LANG } = process.env;
        const pty = spawn(this.shell, ['-l'], {
            name: 'xterm-256color',
            cwd,
            cols,
            rows,
            env: { HOME, USER, PATH, LANG, TERM: 'xterm-256color' },
        });
        const session: Session = { pty, cwd, buffer: '', listeners: new Set() };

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
