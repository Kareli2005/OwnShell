import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Sites, type SiteInput } from '../src/sites.ts';

const owner = { name: 'alice', admin: false };
const input: SiteInput = { path: '/srv/shop', domain: 'shop.example.com', port: 3000, tls: 'http', email: '' };

async function setup(fail: (command: string) => boolean = () => false) {
    const shared = await mkdtemp(join(tmpdir(), 'ownshell-sites-'));
    const template = join(shared, 'template.yaml');
    const commands: string[] = [];

    await mkdir(join(shared, 'sites'));
    await writeFile(join(shared, 'compose.yaml'), 'services: {}\n');
    await writeFile(template, 'extra_hosts:\n  - "host.docker.internal:host-gateway"\n');

    const sites = new Sites({
        shared,
        instance: 'main',
        template,
        reserved: [3002],
        run: async (args) => {
            const command = args.join(' ');
            commands.push(command);

            if (fail(command)) {
                throw new Error('nginx: configuration test failed');
            }

            if (command.includes('certonly')) {
                await mkdir(join(shared, 'letsencrypt', 'renewal'), { recursive: true });
                await writeFile(join(shared, 'letsencrypt', 'renewal', 'shop.example.com.conf'), '');
            }
        },
    });

    const site = (domain = 'shop.example.com') => readFile(join(shared, 'sites', `main+${domain}.conf`), 'utf8');

    return { shared, sites, commands, site, clean: () => rm(shared, { recursive: true }) };
}

test('a domain is sent to the port of the project and listed for it only', async () => {
    const { shared, sites, commands, site, clean } = await setup();

    const saved = await sites.save(owner, input);

    assert.equal(saved.certificate, 'none');
    assert.match(await site(), /server_name shop\.example\.com;/);
    assert.match(await site(), /proxy_pass http:\/\/host\.docker\.internal:3000;/);
    assert.match(await readFile(join(shared, 'compose.yaml'), 'utf8'), /host-gateway/);
    assert.ok(commands.includes('compose up -d'));
    assert.ok(commands.includes('compose exec -T nginx nginx -s reload'));
    assert.deepEqual((await sites.list('/srv/shop')).sites.map((item) => [item.domain, item.owner, item.port]), [['shop.example.com', 'alice', 3000]]);
    assert.deepEqual((await sites.list('/srv/other')).sites, []);

    await sites.remove(owner, 'shop.example.com');
    await assert.rejects(site());
    await clean();
});

test('renaming the domain replaces the old site', async () => {
    const { sites, site, clean } = await setup();

    await sites.save(owner, input);
    await sites.save(owner, { ...input, domain: 'store.example.com', port: 4000, previous: 'shop.example.com' });

    await assert.rejects(site());
    assert.match(await site('store.example.com'), /:4000;/);
    assert.deepEqual((await sites.list('/srv/shop')).sites.map((item) => item.domain), ['store.example.com']);
    await clean();
});

test('a site that nginx refuses is undone', async () => {
    const { sites, site, clean } = await setup((command) => command.endsWith('nginx -t'));

    await assert.rejects(sites.save(owner, input), /configuration test failed/);
    await assert.rejects(site());
    await clean();
});

test('domains, ports and owners are checked', async () => {
    const { shared, sites, clean } = await setup();

    await writeFile(join(shared, 'sites', 'main.conf'), 'server {\n    server_name shell.example.com;\n}\n');
    await assert.rejects(sites.save(owner, { ...input, domain: 'shell.example.com' }), /already uses this domain/);
    await assert.rejects(sites.save(owner, { ...input, domain: 'not a domain' }), /not a valid domain/);
    await assert.rejects(sites.save(owner, { ...input, port: 80 }), /1024 to 65535/);
    await assert.rejects(sites.save(owner, { ...input, port: 3002 }), /1024 to 65535/);
    await assert.rejects(sites.save(owner, { ...input, tls: 'letsencrypt' }), /email/);

    await sites.save(owner, input);
    await assert.rejects(sites.save(owner, { ...input, path: '/srv/blog' }), /Another project/);
    await assert.rejects(sites.save({ name: 'bob', admin: false }, { ...input, port: 5000 }), /Only alice or an admin/);
    await assert.rejects(sites.remove({ name: 'bob', admin: false }, 'shop.example.com'), /Only alice or an admin/);

    await sites.save({ name: 'root', admin: true }, { ...input, port: 5000 });
    assert.equal((await sites.list('/srv/shop')).sites[0].owner, 'alice');
    await sites.remove({ name: 'root', admin: true }, 'shop.example.com');
    await clean();
});

test("Let's Encrypt is asked in the background and then turns on HTTPS", async () => {
    const { sites, site, clean } = await setup();

    const saved = await sites.save(owner, { ...input, tls: 'letsencrypt', email: 'me@example.com' });

    assert.equal(saved.certificate, 'pending');
    assert.doesNotMatch(await site(), /\/etc\/letsencrypt/);

    let listed = saved;

    for (let i = 0; i < 50 && listed.certificate === 'pending'; i++) {
        await new Promise((done) => setTimeout(done, 10));
        listed = (await sites.list('/srv/shop')).sites[0];
    }

    assert.equal(listed.certificate, 'ready');
    assert.match(await site(), /\/etc\/letsencrypt\/live\/shop\.example\.com\/fullchain\.pem/);
    assert.match(await site(), /return 301 https:\/\/\$host\$request_uri;/);
    await clean();
});

test('a server without the shared proxy can not set domains', async () => {
    const sites = new Sites({ shared: '/nonexistent/ownshell', instance: 'main', run: async () => {} });

    assert.deepEqual(await sites.list('/srv/shop'), { available: false, sites: [] });
    await assert.rejects(sites.save(owner, input), /setup\.sh/);
});
