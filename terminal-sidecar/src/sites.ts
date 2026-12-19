import { access, constants, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DOMAIN, docker, EMAIL, Proxy, read, type Run } from './proxy.ts';

export type SiteTls = 'http' | 'letsencrypt';

export type SiteInput = { path: string; domain: string; port: number; tls: SiteTls; email: string; previous?: string };

type Stored = { owner: string; path: string; port: number; tls: SiteTls; email: string };

export type Site = Stored & { domain: string; certificate: 'none' | 'pending' | 'ready' | 'missing'; error: string | null };

export type Caller = { name: string; admin: boolean };

type Options = {
    shared?: string;
    instance?: string;
    run?: Run;
    template?: string;
    reserved?: number[];
};

const HEADER = '# ownshell-site ';
const GATEWAY = 'host.docker.internal';

const parse = (text: string): Stored | null => {
    try {
        return JSON.parse(text) as Stored;
    } catch {
        return null;
    }
};

/** Domains that send their visitors to an app a project runs on a port of this server. */
export class Sites {
    private proxy: Proxy;
    private instance: string;
    private template: string;
    private reserved: number[];
    private issuing = new Map<string, string | null>();
    private queue: Promise<unknown> = Promise.resolve();

    constructor({ shared, instance, run, template, reserved }: Options = {}) {
        this.proxy = new Proxy(shared ?? '/var/lib/ownshell/proxy', run ?? docker);
        this.instance = instance ?? process.env.OWNSHELL_INSTANCE ?? '';
        this.template = template ?? resolve(import.meta.dirname, '../../docker/proxy/compose.yaml');
        this.reserved = reserved ?? [Number(process.env.TERMINAL_SIDECAR_PORT) || 0];
    }

    async list(path: string): Promise<{ available: boolean; sites: Site[] }> {
        const available = await this.available();
        const sites = available ? (await this.all()).filter((site) => site.path === path) : [];

        return { available, sites };
    }

    save(caller: Caller, input: SiteInput): Promise<Site> {
        return this.locked(() => this.store(caller, input));
    }

    remove(caller: Caller, domain: string): Promise<void> {
        return this.locked(async () => {
            const site = (await this.all()).find((item) => item.domain === domain);

            if (!site) {
                throw new Error('This domain is not set up.');
            }

            this.mayChange(caller, site);
            await this.replace([[this.file(domain), null]]);
            this.issuing.delete(domain);
        });
    }

    private async store(caller: Caller, input: SiteInput): Promise<Site> {
        const { path, domain, port, tls, email } = input;
        const previous = input.previous && input.previous !== domain ? input.previous : null;

        if (!(await this.available())) {
            throw new Error('Run "sudo sh scripts/setup.sh" on the server once to turn on domains.');
        }

        if (typeof path !== 'string' || !path.startsWith('/')) {
            throw new Error('Pick a project.');
        }

        if (!DOMAIN.test(domain)) {
            throw new Error('This is not a valid domain.');
        }

        if (!Number.isInteger(port) || port < 1024 || port > 65535 || this.reserved.includes(port)) {
            throw new Error('Pick a port from 1024 to 65535 that your app listens on.');
        }

        if (tls !== 'http' && tls !== 'letsencrypt') {
            throw new Error('Unknown certificate type.');
        }

        if (tls === 'letsencrypt' && !EMAIL.test(email)) {
            throw new Error("Let's Encrypt needs an email address.");
        }

        if (tls === 'letsencrypt' && (await this.ports()).http !== 80) {
            throw new Error("Let's Encrypt needs the proxy to serve HTTP on port 80.");
        }

        const sites = await this.all();

        for (const name of [domain, previous]) {
            const site = name && sites.find((item) => item.domain === name);

            if (site && site.path !== path) {
                throw new Error(name === domain ? 'Another project already uses this domain.' : 'That domain belongs to another project.');
            }

            if (site) {
                this.mayChange(caller, site);
            }
        }

        const mine = (name: string) => name === this.file(domain) || (previous !== null && name === this.file(previous));

        if (await this.proxy.taken(domain, mine)) {
            throw new Error('Another copy of OwnShell or a project already uses this domain.');
        }

        const kept = sites.find((item) => item.domain === domain);
        const stored: Stored = { owner: kept?.owner ?? caller.name, path, port, tls, email: tls === 'letsencrypt' ? email : '' };
        const certified = tls === 'letsencrypt' && (await read(this.proxy.issued(domain))) !== null;

        await this.gateway();
        await this.replace([
            [this.file(domain), await this.render(domain, stored, certified)],
            ...(previous ? [[this.file(previous), null] as [string, null]] : []),
        ]);

        if (previous) {
            this.issuing.delete(previous);
        }

        if (tls === 'letsencrypt' && !certified) {
            this.certify(domain, stored);
        }

        return this.describe(domain, stored, certified);
    }

    /** Ask Let's Encrypt for a certificate after the answer has left, then switch the site to HTTPS. */
    private certify(domain: string, stored: Stored): void {
        this.issuing.set(domain, null);

        this.proxy
            .issue(domain, stored.email)
            .then(() =>
                this.locked(async () => {
                    if ((await read(join(this.proxy.sites, this.file(domain))))?.startsWith(HEADER + JSON.stringify(stored))) {
                        await this.replace([[this.file(domain), await this.render(domain, stored, true)]]);
                    }
                }),
            )
            .then(
                () => this.issuing.delete(domain),
                (error: Error) => this.issuing.has(domain) && this.issuing.set(domain, error.message),
            );
    }

    private mayChange(caller: Caller, site: Site): void {
        if (!caller.admin && site.owner !== caller.name) {
            throw new Error(`Only ${site.owner} or an admin can change ${site.domain}.`);
        }
    }

    /** Write site files, then test and reload nginx, putting the old files back if that fails. */
    private async replace(changes: [string, string | null][]): Promise<void> {
        const paths = changes.map(([name]) => join(this.proxy.sites, name));
        const before = await Promise.all(paths.map(read));
        const put = (path: string, text: string | null) => (text === null ? rm(path, { force: true }) : writeFile(path, text));

        await Promise.all(changes.map(([, text], index) => put(paths[index], text)));

        try {
            await this.proxy.reload();
        } catch (error) {
            await Promise.all(before.map((text, index) => put(paths[index], text)));
            await this.proxy.reload().catch(() => {});
            throw error;
        }
    }

    /** The proxy reaches apps on the server through the Docker host gateway, which older installs lack. */
    private async gateway(): Promise<void> {
        const file = join(this.proxy.shared, 'compose.yaml');

        if ((await read(file))?.includes(GATEWAY)) {
            return;
        }

        const template = await read(this.template);

        if (!template?.includes(GATEWAY)) {
            throw new Error('The proxy template can not reach apps on the server.');
        }

        await writeFile(file, template);
        await this.proxy.up();
    }

    private async render(domain: string, stored: Stored, certified: boolean): Promise<string> {
        const folder = certified ? `/etc/letsencrypt/live/${domain}` : '/etc/nginx/certs';
        const [cert, key] = certified ? ['fullchain.pem', 'privkey.pem'] : ['cert.pem', 'key.pem'];
        const { https } = await this.ports();
        const target = https === 443 ? '$host' : `$host:${https}`;

        return `${HEADER}${JSON.stringify(stored)}
server {
    listen 80;
    listen 443 ssl;
    server_name ${domain};

    ssl_certificate     ${folder}/${cert};
    ssl_certificate_key ${folder}/${key};

    location /.well-known/acme-challenge/ {
        root /var/www/acme;
    }

    location / {
${certified ? `        if ($scheme = http) {\n            return 301 https://${target}$request_uri;\n        }\n\n` : ''}        proxy_pass http://${GATEWAY}:${stored.port};
    }
}
`;
    }

    private describe(domain: string, stored: Stored, issued = false): Site {
        const error = this.issuing.get(domain) ?? null;
        const certificate =
            stored.tls === 'http' ? 'none' : issued ? 'ready' : this.issuing.has(domain) && error === null ? 'pending' : 'missing';

        return { domain, ...stored, certificate, error };
    }

    private async all(): Promise<Site[]> {
        const prefix = `${this.instance}+`;
        const names = (await readdir(this.proxy.sites).catch(() => [])).filter((name) => name.startsWith(prefix) && name.endsWith('.conf'));
        const sites: Site[] = [];

        for (const name of names.sort()) {
            const line = (await read(join(this.proxy.sites, name)))?.split('\n', 1)[0] ?? '';
            const domain = name.slice(prefix.length, -'.conf'.length);

            const stored = line.startsWith(HEADER) ? parse(line.slice(HEADER.length)) : null;

            if (stored) {
                const issued = stored.tls === 'letsencrypt' && (await read(this.proxy.issued(domain))) !== null;

                sites.push(this.describe(domain, stored, issued));
            }
        }

        return sites;
    }

    private file(domain: string): string {
        return `${this.instance}+${domain}.conf`;
    }

    private async ports(): Promise<{ http: number; https: number }> {
        const text = (await read(join(this.proxy.shared, '.env'))) ?? '';
        const value = (name: string, fallback: number) => Number(text.match(new RegExp(`^${name}=(\\d+)`, 'm'))?.[1]) || fallback;

        return { http: value('HTTP_PORT', 80), https: value('HTTPS_PORT', 443) };
    }

    private async available(): Promise<boolean> {
        return /^[A-Za-z0-9_-]+$/.test(this.instance) && (await access(this.proxy.sites, constants.W_OK).then(() => true, () => false));
    }

    private locked<T>(work: () => Promise<T>): Promise<T> {
        const next = this.queue.then(work, work);

        this.queue = next.catch(() => {});

        return next;
    }
}
