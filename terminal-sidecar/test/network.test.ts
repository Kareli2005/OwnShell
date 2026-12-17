import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Network, type NetworkInput } from '../src/network.ts';

const input: NetworkInput = {
    domain: 'shell.example.com', port: 8080, direct: true, httpPort: 80, httpsPort: 443, tls: 'self', email: '',
};

async function setup(fail: (command: string) => boolean = () => false) {
    const repo = await mkdtemp(join(tmpdir(), 'ownshell-repo-'));
    const shared = await mkdtemp(join(tmpdir(), 'ownshell-proxy-'));
    const commands: string[] = [];

    await mkdir(join(shared, 'sites'));
    await writeFile(join(repo, '.env'), 'APP_KEY=keep\nDOMAIN=\nOWNSHELL_PORT=8080\nOWNSHELL_BIND=0.0.0.0\n');

    const network = new Network({
        repo,
        shared,
        instance: 'main',
        delay: 0,
        isFree: async (port) => port !== 9999,
        run: async (args) => {
            const command = args.join(' ');
            commands.push(command);

            if (fail(command)) {
                throw new Error('port is already allocated');
            }
        },
    });

    const settle = async () => {
        do {
            await new Promise((done) => setTimeout(done, 20));
        } while ((await network.status()).applying);
    };

    return { repo, shared, network, commands, settle, clean: () => Promise.all([rm(repo, { recursive: true }), rm(shared, { recursive: true })]) };
}

test('binds a domain and keeps the other values', async () => {
    const { repo, shared, network, commands, settle, clean } = await setup();

    await network.apply(input);
    await settle();

    const env = await readFile(join(repo, '.env'), 'utf8');
    assert.match(env, /^APP_KEY=keep$/m);
    assert.match(env, /^DOMAIN=shell\.example\.com$/m);
    assert.match(await readFile(join(shared, 'sites/main.conf'), 'utf8'), /server_name shell\.example\.com;/);
    assert.ok(commands.includes('compose up -d --no-deps nginx'));
    assert.equal((await network.status()).domain, 'shell.example.com');

    await network.apply({ ...input, domain: '' });
    await settle();
    await assert.rejects(readFile(join(shared, 'sites/main.conf')));
    await clean();
});

test('undoes a change that fails', async () => {
    const { repo, shared, network, settle, clean } = await setup((command) => command.startsWith('compose up'));
    const before = await readFile(join(repo, '.env'), 'utf8');

    await network.apply(input);
    await settle();

    assert.equal(await readFile(join(repo, '.env'), 'utf8'), before);
    await assert.rejects(readFile(join(shared, 'sites/main.conf')));
    assert.match((await network.status()).error!, /allocated/);
    await clean();
});

test('refuses settings that would break or lock out', async () => {
    const { shared, network, clean } = await setup();

    await writeFile(join(shared, 'sites/other.conf'), 'server_name taken.example.com;');

    for (const [change, message] of [
        [{ domain: 'bad;domain.com' }, /valid domain/],
        [{ domain: '', direct: false }, /direct access/],
        [{ port: 9999 }, /in use/],
        [{ port: 80 }, /different/],
        [{ domain: 'taken.example.com' }, /Another copy/],
        [{ tls: 'letsencrypt' }, /email/],
        [{ tls: 'custom', certificate: 'x', key: 'y' }, /PEM/],
    ] as const) {
        await assert.rejects(network.apply({ ...input, ...change }), message);
    }

    await clean();
});

test('takes a certificate only for its own domain', async () => {
    const { shared, network, settle, clean } = await setup();
    const key = join(shared, 'test.key');
    const cert = join(shared, 'test.crt');

    execFileSync('openssl', [
        'req', '-x509', '-nodes', '-newkey', 'rsa:2048', '-days', '1', '-subj', '/CN=shell.example.com',
        '-addext', 'subjectAltName=DNS:shell.example.com', '-keyout', key, '-out', cert,
    ], { stdio: 'ignore' });
    const own = { tls: 'custom' as const, certificate: await readFile(cert, 'utf8'), key: await readFile(key, 'utf8') };

    await assert.rejects(network.apply({ ...input, ...own, domain: 'else.example.com' }), /not made for/);
    await network.apply({ ...input, ...own });
    await settle();

    const site = await readFile(join(shared, 'sites/main.conf'), 'utf8');
    assert.match(site, /certs\/main\/cert\.pem/);
    assert.match(site, /return 301 https:\/\/\$host\$request_uri;/);
    await clean();
});
