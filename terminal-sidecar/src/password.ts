import { spawn } from 'node:child_process';
import { userInfo } from 'node:os';
import { join } from 'node:path';

const ATTEMPTS = 5;
const LOCK_MS = 60_000;
const LIMIT = 1024;

export type Checker = (username: string, password: string) => Promise<boolean>;

/** Ask PAM, through a small script, whether the password of the account this service runs as is right. */
export const pamCheck: Checker = (username, password) =>
    new Promise((resolve) => {
        const child = spawn('python3', ['-I', join(import.meta.dirname, '../bin/pam-check.py'), 'ownshell', username], {
            env: {},
            stdio: ['pipe', 'ignore', 'ignore'],
            timeout: 30_000,
        });

        child.on('error', () => resolve(false));
        child.on('close', (code) => resolve(code === 0));
        child.stdin.end(password);
    });

/** Checks the password of the one account the service runs as, and slows down guessing. */
export class PasswordGate {
    private failures = 0;
    private lockedUntil = 0;
    private username: string;
    private check: Checker;

    constructor(username = userInfo().username, check: Checker = pamCheck) {
        this.username = username;
        this.check = check;
    }

    async verify(password: unknown): Promise<boolean> {
        if (this.lockedUntil > Date.now()) {
            throw new Error('Too many attempts. Try again in a minute.');
        }

        if (typeof password === 'string' && password.length > 0 && password.length <= LIMIT && (await this.check(this.username, password))) {
            this.failures = 0;

            return true;
        }

        if (++this.failures >= ATTEMPTS) {
            this.lockedUntil = Date.now() + LOCK_MS;
            this.failures = 0;
        }

        return false;
    }
}
