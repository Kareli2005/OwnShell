import { execFile } from 'node:child_process';
import { createPrivateKey, X509Certificate } from 'node:crypto';
import { access, constants, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

export type Tls = 'self' | 'custom' | 'letsencrypt';

export type NetworkSettings = {
    domain: string;
    port: number;
    direct: boolean;
    httpPort: number;
    httpsPort: number;
    tls: Tls;
    email: string;
};

export type NetworkInput = NetworkSettings & { certificate?: string; key?: string };

export type NetworkStatus = NetworkSettings & { available: boolean; applying: boolean; error: string | null };

type Run = (args: string[], cwd: string) => Promise<unknown>;

type Options = {
    repo?: string;
    shared?: string;
    instance?: string;
    run?: Run;
    delay?: number;
    isFree?: (port: number) => Promise<boolean>;
};

const DOMAIN = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/** Run docker without the service's own settings, which would override the .env files. */
const docker: Run = (args, cwd) =>
    promisify(execFile)('docker', args, {
        cwd,
        env: { PATH: process.env.PATH, HOME: process.env.HOME },
        timeout: 5 * 60_000,
        maxBuffer: 16 * 1024 * 1024,
    }).catch((error: { stderr?: string; message: string }) => {
        throw new Error((error.stderr?.trim() || error.message).split('\n').slice(-3).join(' ').slice(0, 500));
    });

const listenable = (port: number) =>
    new Promise<boolean>((done) => {
        const server = createServer()
            .once('error', (error: NodeJS.ErrnoException) => done(error.code === 'EACCES'))
            .once('listening', () => server.close(() => done(true)))
            .listen(port, '0.0.0.0');
    });

const read = (path: string) => readFile(path, 'utf8').catch(() => null);

const parse = (text: string | null): Record<string, string> =>
    Object.fromEntries([...(text ?? '').matchAll(/^([A-Z_]+)=(.*)$/gm)].map(([, name, value]) => [name, value.trim()]));

function assign(text: string | null, values: Record<string, string | number>): string {
    const names = Object.keys(values);
    const kept = (text ?? '').split('\n').filter((line) => !names.includes(line.split('=')[0]));

    while (kept.at(-1) === '') {
        kept.pop();
    }

    return [...kept, ...names.map((name) => `${name}=${values[name]}`), ''].join('\n');
}

/** Changes the address of this copy: its own port and its domain on the shared proxy. */
export class Network {
    private repo: string;
    private shared: string;
    private instance: string;
    private run: Run;
    private delay: number;
    private isFree: (port: number) => Promise<boolean>;
    private applying = false;
    private error: string | null = null;

    constructor({ repo, shared, instance, run, delay, isFree }: Options = {}) {
        this.repo = repo ?? resolve(import.meta.dirname, '../..');
        this.shared = shared ?? '/var/lib/ownshell/proxy';
        this.instance = instance ?? process.env.OWNSHELL_INSTANCE ?? '';
        this.run = run ?? docker;
        this.delay = delay ?? 1500;
        this.isFree = isFree ?? listenable;
    }

    async status(): Promise<NetworkStatus> {
        const env = parse(await read(this.env));
        const ports = parse(await read(this.ports));

        return {
            available: await this.available(),
            applying: this.applying,
            error: this.error,
            domain: env.DOMAIN ?? '',
            port: Number(env.OWNSHELL_PORT) || 0,
            direct: env.OWNSHELL_BIND === '0.0.0.0',
            httpPort: Number(ports.HTTP_PORT) || 80,
            httpsPort: Number(ports.HTTPS_PORT) || 443,
            tls: (env.OWNSHELL_TLS as Tls) || 'self',
            email: env.OWNSHELL_TLS_EMAIL ?? '',
        };
    }

    /** Check the settings at once and apply them after the answer has left. */
    async apply(input: NetworkInput): Promise<void> {
        if (this.applying) {
            throw new Error('The last change is still being applied.');
        }

        this.applying = true;

        try {
            await this.check(input);
        } catch (error) {
            this.applying = false;
            throw error;
        }

        this.error = null;
        setTimeout(() => {
            this.change(input)
                .catch((error: Error) => {
                    this.error = error.message;
                })
                .finally(() => {
                    this.applying = false;
                });
        }, this.delay);
    }

    private get env() {
        return join(this.repo, '.env');
    }

    private get ports() {
        return join(this.shared, '.env');
    }

    private get site() {
        return join(this.shared, 'sites', `${this.instance}.conf`);
    }

    private async available(): Promise<boolean> {
        if (!/^[A-Za-z0-9_-]+$/.test(this.instance)) {
            return false;
        }

        return Promise.all([access(this.env, constants.W_OK), access(join(this.shared, 'sites'), constants.W_OK)]).then(
            () => true,
            () => false,
        );
    }

    private async check(input: NetworkInput): Promise<void> {
        const current = await this.status();

        if (!current.available) {
            throw new Error('Run "sudo sh scripts/setup.sh" on the server once to turn on network settings.');
        }

        const { domain, port, direct, httpPort, httpsPort, tls, email } = input;

        if (![port, httpPort, httpsPort].every((value) => Number.isInteger(value) && value > 0 && value < 65536)) {
            throw new Error('A port is a number from 1 to 65535.');
        }

        if (new Set([port, httpPort, httpsPort]).size < 3) {
            throw new Error('The three ports must be different.');
        }

        if (domain !== '' && !DOMAIN.test(domain)) {
            throw new Error('This is not a valid domain.');
        }

        if (!direct && domain === '') {
            throw new Error('Keep direct access on while there is no domain.');
        }

        if (!['self', 'custom', 'letsencrypt'].includes(tls)) {
            throw new Error('Unknown certificate type.');
        }

        if (domain !== '') {
            await this.checkDomain(domain);
        }

        if (tls === 'letsencrypt' && (domain === '' || httpPort !== 80 || !EMAIL.test(email))) {
            throw new Error("Let's Encrypt needs a domain, an email address and HTTP on port 80.");
        }

        if (tls === 'custom') {
            await this.checkCertificate(input, current);
        }

        const changed = [
            [port, current.port],
            ...(domain === '' ? [] : [[httpPort, current.httpPort], [httpsPort, current.httpsPort]]),
        ];

        for (const [next, previous] of changed) {
            if (next !== previous && !(await this.isFree(next))) {
                throw new Error(`Port ${next} is already in use on the server.`);
            }
        }
    }

    private async checkDomain(domain: string): Promise<void> {
        const folder = join(this.shared, 'sites');

        for (const name of await readdir(folder)) {
            if (name !== `${this.instance}.conf` && (await read(join(folder, name)))?.includes(`server_name ${domain};`)) {
                throw new Error('Another copy of OwnShell already uses this domain.');
            }
        }
    }

    private async checkCertificate({ domain, certificate, key }: NetworkInput, current: NetworkSettings): Promise<void> {
        if (!certificate && !key && current.tls === 'custom' && current.domain === domain) {
            return;
        }

        let parsed: X509Certificate;
        let matches: boolean;

        try {
            parsed = new X509Certificate(certificate ?? '');
            matches = parsed.checkPrivateKey(createPrivateKey(key ?? ''));
        } catch {
            throw new Error('Paste the certificate and its private key in PEM format, without a passphrase.');
        }

        if (!matches) {
            throw new Error('The private key does not belong to this certificate.');
        }

        if (domain === '' || !parsed.checkHost(domain)) {
            throw new Error('The certificate is not made for this domain.');
        }
    }

    private async change(input: NetworkInput): Promise<void> {
        const custom = join(this.shared, 'certs', this.instance);
        const files = [this.env, this.ports, this.site, join(custom, 'cert.pem'), join(custom, 'key.pem')];
        const before = await Promise.all(files.map(read));

        try {
            await this.write(input, before[0], before[1]);
        } catch (error) {
            await Promise.all(
                files.map((file, index) =>
                    before[index] === null ? rm(file, { force: true }) : writeFile(file, before[index]!),
                ),
            );
            await this.restart(parse(before[0]).DOMAIN ?? '').catch(() => {});
            throw error;
        }
    }

    private async write(input: NetworkInput, env: string | null, ports: string | null): Promise<void> {
        const { domain, port, direct, httpPort, httpsPort, tls, email, certificate, key } = input;

        if (tls === 'custom' && certificate && key) {
            const folder = join(this.shared, 'certs', this.instance);

            await mkdir(folder, { recursive: true });
            await writeFile(join(folder, 'cert.pem'), `${certificate.trim()}\n`);
            await writeFile(join(folder, 'key.pem'), `${key.trim()}\n`, { mode: 0o640 });
        }

        await writeFile(
            this.env,
            assign(env, {
                DOMAIN: domain,
                OWNSHELL_PORT: port,
                OWNSHELL_BIND: direct ? '0.0.0.0' : '127.0.0.1',
                OWNSHELL_TLS: tls,
                OWNSHELL_TLS_EMAIL: email,
            }),
        );
        await writeFile(this.ports, assign(ports, { HTTP_PORT: httpPort, HTTPS_PORT: httpsPort }));

        const certified = tls === 'letsencrypt' && (await read(this.issued(domain))) !== null;

        await this.writeSite(input, certified);
        await this.restart(domain);

        if (tls === 'letsencrypt') {
            await this.issue(domain, email);
            await this.writeSite(input, true);
            await this.reload();
        }
    }

    private issued(domain: string): string {
        return join(this.shared, 'letsencrypt', 'renewal', `${domain}.conf`);
    }

    private async writeSite({ domain, httpsPort, tls }: NetworkInput, certified: boolean): Promise<void> {
        if (domain === '') {
            await rm(this.site, { force: true });

            return;
        }

        const folder =
            tls === 'custom'
                ? `/etc/nginx/certs/${this.instance}`
                : certified
                  ? `/etc/letsencrypt/live/${domain}`
                  : '/etc/nginx/certs';
        const [cert, key] = certified ? ['fullchain.pem', 'privkey.pem'] : ['cert.pem', 'key.pem'];
        const secure = tls === 'custom' || certified;
        const target = httpsPort === 443 ? '$host' : `$host:${httpsPort}`;

        await mkdir(dirname(this.site), { recursive: true });
        await writeFile(
            this.site,
            `server {
    listen 80;
    listen 443 ssl;
    server_name ${domain};

    ssl_certificate     ${folder}/${cert};
    ssl_certificate_key ${folder}/${key};

    location /.well-known/acme-challenge/ {
        root /var/www/acme;
    }

    location / {
${secure ? `        if ($scheme = http) {\n            return 301 https://${target}$request_uri;\n        }\n\n` : ''}        set $app ${this.instance}.ownshell;
        proxy_pass http://$app;
    }
}
`,
        );
    }

    private async issue(domain: string, email: string): Promise<void> {
        await this.run(
            [
                'run', '--rm',
                '-v', `${join(this.shared, 'letsencrypt')}:/etc/letsencrypt`,
                '-v', `${join(this.shared, 'acme')}:/var/www/acme`,
                'certbot/certbot', 'certonly', '--webroot', '-w', '/var/www/acme',
                '-d', domain, '--cert-name', domain, '-m', email, '--agree-tos', '-n', '--keep-until-expiring',
            ],
            this.shared,
        );
    }

    /** Renew Let's Encrypt certificates that are close to running out. */
    async renew(): Promise<void> {
        const { available, tls, domain } = await this.status();

        if (!available || this.applying || tls !== 'letsencrypt' || domain === '') {
            return;
        }

        await this.run(
            [
                'run', '--rm',
                '-v', `${join(this.shared, 'letsencrypt')}:/etc/letsencrypt`,
                '-v', `${join(this.shared, 'acme')}:/var/www/acme`,
                'certbot/certbot', 'renew',
            ],
            this.shared,
        );
        await this.reload();
    }

    private async restart(domain: string): Promise<void> {
        await this.run(['compose', 'up', '-d', '--no-deps', 'nginx'], this.repo);

        if (domain !== '') {
            await this.run(['compose', 'up', '-d'], this.shared);
            await this.reload();
        } else {
            await this.reload().catch(() => {});
        }
    }

    private async reload(): Promise<void> {
        await this.run(['compose', 'exec', '-T', 'nginx', 'nginx', '-t'], this.shared);
        await this.run(['compose', 'exec', '-T', 'nginx', 'nginx', '-s', 'reload'], this.shared);
    }
}
