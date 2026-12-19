import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

export type Run = (args: string[], cwd: string) => Promise<unknown>;

export const DOMAIN = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
export const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/** Run docker without the service's own settings, which would override the .env files. */
export const docker: Run = (args, cwd) =>
    promisify(execFile)('docker', args, {
        cwd,
        env: { PATH: process.env.PATH, HOME: process.env.HOME },
        timeout: 5 * 60_000,
        maxBuffer: 16 * 1024 * 1024,
    }).catch((error: { stderr?: string; message: string }) => {
        throw new Error((error.stderr?.trim() || error.message).split('\n').slice(-3).join(' ').slice(0, 500));
    });

export const read = (path: string) => readFile(path, 'utf8').catch(() => null);

/** The shared nginx that serves every domain on the server, and its Let's Encrypt certificates. */
export class Proxy {
    readonly shared: string;
    private run: Run;

    constructor(shared: string, run: Run) {
        this.shared = shared;
        this.run = run;
    }

    get sites(): string {
        return join(this.shared, 'sites');
    }

    /** Whether a site file other than the skipped ones serves this domain. */
    async taken(domain: string, skip: (file: string) => boolean): Promise<boolean> {
        for (const name of await readdir(this.sites).catch(() => [])) {
            if (!skip(name) && (await read(join(this.sites, name)))?.includes(`server_name ${domain};`)) {
                return true;
            }
        }

        return false;
    }

    issued(domain: string): string {
        return join(this.shared, 'letsencrypt', 'renewal', `${domain}.conf`);
    }

    async issue(domain: string, email: string): Promise<void> {
        await this.certbot(['certonly', '--webroot', '-w', '/var/www/acme', '-d', domain, '--cert-name', domain, '-m', email, '--agree-tos', '-n', '--keep-until-expiring']);
    }

    /** Renew the certificates that are close to running out. */
    async renew(): Promise<void> {
        if ((await readdir(join(this.shared, 'letsencrypt', 'renewal')).catch(() => [])).length === 0) {
            return;
        }

        await this.certbot(['renew']);
        await this.reload();
    }

    async up(): Promise<void> {
        await this.run(['compose', 'up', '-d'], this.shared);
    }

    async reload(): Promise<void> {
        await this.run(['compose', 'exec', '-T', 'nginx', 'nginx', '-t'], this.shared);
        await this.run(['compose', 'exec', '-T', 'nginx', 'nginx', '-s', 'reload'], this.shared);
    }

    private async certbot(args: string[]): Promise<void> {
        await this.run(
            [
                'run', '--rm',
                '-v', `${join(this.shared, 'letsencrypt')}:/etc/letsencrypt`,
                '-v', `${join(this.shared, 'acme')}:/var/www/acme`,
                'certbot/certbot', ...args,
            ],
            this.shared,
        );
    }
}
