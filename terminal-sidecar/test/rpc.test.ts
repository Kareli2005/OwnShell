import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readdir, symlink, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { AgentManager } from '../src/agent.ts';
import { holdsOwnShell } from '../src/folders.ts';
import { PtyManager } from '../src/ptyManager.ts';
import { createServer, createWorkerServer } from '../src/server.ts';
import { Workers } from '../src/workers.ts';

const secret = 's'.repeat(32);
const me = userInfo().username;
const sockets = await mkdtemp(join(tmpdir(), 'ownshell-run-'));
const server = createServer({ host: '127.0.0.1', port: 0, secret, workers: new Workers(sockets, join(sockets, '.login.sock')) });
const worker = createWorkerServer(new PtyManager(), new AgentManager());
let base: string;

before(async () => {
    base = await realpath(await mkdtemp(join(tmpdir(), 'ownshell-')));
    worker.listen(join(sockets, `${me}.sock`));
    await once(worker, 'listening');

    if (!server.listening) {
        await once(server, 'listening');
    }
});

after(async () => {
    server.close();
    worker.close();
    await rm(base, { recursive: true });
    await rm(sockets, { recursive: true, force: true });
});

async function call(method: string, params: object = {}, aud = 'rpc', user: string | null = me) {
    const payload = Buffer.from(JSON.stringify({ aud, user, exp: Date.now() / 1000 + 60 })).toString('base64url');
    const token = `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
    const { port } = server.address() as { port: number };
    const response = await fetch(`http://127.0.0.1:${port}/rpc`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, Connection: 'close' },
        body: JSON.stringify({ method, params }),
    });

    return { status: response.status, body: (await response.json()) as { result?: any; message?: string } };
}

test('terminal tokens can not call methods', async () => {
    assert.equal((await call('projects.list', { folder: base }, 'terminal')).status, 401);
});

test('work on files needs a user, and a user without a running worker must sign in again', async () => {
    assert.equal((await call('projects.list', { folder: base }, 'rpc', null)).status, 401);
    assert.equal((await call('projects.list', { folder: base }, 'rpc', 'root')).status, 401);
    assert.equal((await call('system.stats', {}, 'rpc', null)).status, 200);

    worker.close();
    await once(worker, 'close');
    assert.equal((await call('projects.list', { folder: base })).status, 409);
    worker.listen(join(sockets, `${me}.sock`));
    await once(worker, 'listening');
    assert.equal((await call('projects.list', { folder: base })).status, 200);
});

test('the login service is needed to sign in', async () => {
    const { status, body } = await call('auth.verify', { username: me, password: 'x' });

    assert.equal(status, 422);
    assert.match(body.message!, /login service/);
});

test('projects are created and listed', async () => {
    const folder = (await call('folders.prepare', { folder: `${base}/work` })).body.result;
    assert.equal(folder, `${base}/work`);
    assert.equal((await call('projects.create', { folder, name: 'demo' })).status, 200);
    assert.equal((await call('projects.create', { folder, name: 'demo' })).status, 422);
    assert.equal((await call('projects.create', { folder, name: '../out' })).status, 422);
    assert.deepEqual((await call('projects.list', { folder })).body.result.map(({ name }: { name: string }) => name), ['demo']);
});

test('unusable folders are refused', async () => {
    for (const folder of ['relative', '/', '/a,b', '/proc/nope']) {
        assert.equal((await call('folders.prepare', { folder })).status, 422, folder);
    }
});

test('containers that OwnShell did not create are refused', async () => {
    assert.equal((await call('containers.stop', { names: ['ownshell-nginx-1'] })).status, 422);
    assert.equal((await call('containers.remove', { name: '-f' })).status, 422);
    assert.equal((await call('containers.create', { name: 'ownshell-env-a', image: '--privileged', folder: base })).status, 422);
    assert.equal((await call('constructor')).status, 404);
});

test('folders can be browsed', async () => {
    await call('folders.prepare', { folder: `${base}/tree/inner` });
    await call('folders.prepare', { folder: `${base}/tree/.hidden` });

    assert.deepEqual((await call('folders.list', { path: `${base}/tree` })).body.result, { path: `${base}/tree`, folders: ['inner'] });
    assert.equal((await call('folders.list')).body.result.path, await realpath(homedir()));
    assert.equal((await call('folders.list', { path: `${base}/missing` })).status, 422);
});

test('a deleted project is erased and links in it are not followed', async () => {
    const folder = `${base}/delete`;
    await call('folders.prepare', { folder: `${folder}/demo/deep` });
    await call('folders.prepare', { folder: `${base}/outside` });
    await writeFile(`${base}/outside/keep.txt`, 'keep');
    await symlink(`${base}/outside`, `${folder}/demo/link`);
    await symlink(`${base}/outside`, `${folder}/linked`);

    for (const name of ['..', '.', '', 'missing', 'demo/deep', 'linked']) {
        assert.equal((await call('projects.delete', { folder, name })).status, 422, name);
    }

    assert.equal((await call('projects.delete', { folder, name: 'demo' })).status, 200);
    assert.deepEqual(await readdir(folder), ['linked']);
    assert.equal(await readFile(`${base}/outside/keep.txt`, 'utf8'), 'keep');
});

test('the folder that holds OwnShell is recognised', () => {
    assert.equal(holdsOwnShell(join(import.meta.dirname, '../..')), true);
    assert.equal(holdsOwnShell('/srv/work'), false);
});

test('a project can be renamed without replacing another', async () => {
    const folder = `${base}/rename`;
    await call('folders.prepare', { folder: `${folder}/one` });
    await call('folders.prepare', { folder: `${folder}/taken` });

    for (const to of ['taken', '..', 'a/b', '.hidden', '']) {
        assert.equal((await call('projects.rename', { folder, name: 'one', to })).status, 422, to);
    }

    assert.equal((await call('projects.rename', { folder, name: 'one', to: 'two' })).status, 200);
    assert.deepEqual((await readdir(folder)).sort(), ['taken', 'two']);
});

test('the server reports its use and the size of projects', async () => {
    const folder = `${base}/usage`;
    await call('folders.prepare', { folder: `${folder}/big` });
    await writeFile(`${folder}/big/data`, 'x'.repeat(100_000));

    const stats = (await call('system.stats')).body.result;
    assert.ok(stats.cores.length > 0 && stats.disk.total > stats.disk.used && stats.memory.total > 0);
    assert.ok(stats.history.length > 0);

    const [project] = (await call('projects.usage', { folders: [folder] })).body.result;
    assert.equal(project.name, 'big');
    assert.ok(project.bytes >= 100_000);
});

test('project files can be edited but not left', async () => {
    const folder = `${base}/ide`;
    await call('folders.prepare', { folder: `${folder}/app` });
    await writeFile(`${folder}/secret.txt`, 'secret');
    await symlink(folder, `${folder}/app/up`);
    const run = (method: string, params: object) => call(`files.${method}`, { folder, project: 'app', ...params });

    assert.equal((await run('create', { path: 'src', directory: true })).status, 200);
    assert.equal((await run('create', { path: 'src/a.js', directory: false })).status, 200);
    const { version } = (await run('read', { path: 'src/a.js' })).body.result;
    assert.equal((await run('write', { path: 'src/a.js', content: '  x\n\n', version })).status, 200);
    assert.equal((await run('write', { path: 'src/a.js', content: 'late', version })).status, 422);
    assert.equal((await run('read', { path: 'src/a.js' })).body.result.content, '  x\n\n');

    for (const path of ['../secret.txt', 'up/secret.txt', 'src/../../secret.txt']) {
        assert.equal((await run('read', { path })).status, 422, path);
        assert.equal((await run('write', { path, content: 'no' })).status, 422, path);
        assert.equal((await run('delete', { path })).status, 422, path);
    }

    assert.equal((await run('rename', { path: 'src/a.js', to: 'up/a.js' })).status, 422);
    assert.equal((await run('delete', { path: '' })).status, 422);
    assert.equal((await run('delete', { path: 'up' })).status, 200);
    assert.equal((await run('rename', { path: 'src/a.js', to: 'src/b.js' })).status, 200);
    assert.deepEqual((await run('list', { path: 'src' })).body.result, [{ name: 'b.js', directory: false }]);
    assert.equal(await readFile(`${folder}/secret.txt`, 'utf8'), 'secret');
});

test('purging erases projects but keeps loose files', async () => {
    const folder = `${base}/purge`;
    await call('folders.prepare', { folder: `${folder}/one` });
    await call('folders.prepare', { folder: `${folder}/.deleted-1-old` });
    await call('folders.prepare', { folder: `${folder}/.config` });
    await writeFile(`${folder}/notes.txt`, 'keep');

    assert.equal((await call('projects.purge', { folder })).status, 200);
    assert.deepEqual((await readdir(folder)).sort(), ['.config', 'notes.txt']);
    assert.equal((await call('projects.purge', { folder: `${folder}/missing` })).status, 200);
});

test('files can be uploaded and searched without leaving the project', async () => {
    const folder = `${base}/upload`;
    await call('folders.prepare', { folder: `${folder}/app/node_modules/dep` });
    await writeFile(`${folder}/app/node_modules/dep/index.js`, '');
    const run = (method: string, params: object) => call(`files.${method}`, { folder, project: 'app', ...params });
    const data = Buffer.from([0, 1, 2]).toString('base64');

    assert.equal((await run('upload', { path: 'image.bin', data })).status, 200);
    assert.deepEqual([...(await readFile(`${folder}/app/image.bin`))], [0, 1, 2]);
    assert.equal((await run('upload', { path: 'image.bin', data })).status, 422);
    assert.equal((await run('upload', { path: '../out.bin', data })).status, 422);
    assert.deepEqual((await run('all', {})).body.result, ['image.bin']);
});
