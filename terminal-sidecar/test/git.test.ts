import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { ProjectFiles } from '../src/files.ts';
import { ProjectGit } from '../src/git.ts';

let base: string;
let git: ProjectGit;
let dir: string;

const sh = (...args: string[]) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8' });

before(async () => {
    base = await realpath(await mkdtemp(join(tmpdir(), 'ownshell-git-')));
    dir = join(base, 'demo');
    await mkdir(dir);
    git = new ProjectGit(new ProjectFiles(base, 'demo'));
});

after(() => rm(base, { recursive: true }));

test('a folder without a repository reports so, then can be initialised', async () => {
    assert.equal((await git.status()).repository, false);
    await git.init();
    sh('config', 'user.email', 'a@b.test');
    sh('config', 'user.name', 'A');
    assert.equal((await git.status()).repository, true);
});

test('changes are staged, counted and committed', async () => {
    await writeFile(join(dir, 'a.txt'), 'one\ntwo\nthree\n');
    assert.deepEqual((await git.status()).changes, [
        { path: 'a.txt', status: '?', additions: 3, deletions: 0 },
    ]);

    await git.stage(['a.txt']);
    assert.equal((await git.status()).staged[0].status, 'A');
    await git.commit('first');
    assert.equal((await git.log())[0].subject, 'first');
    assert.deepEqual((await git.status()).staged, []);

    await writeFile(join(dir, 'a.txt'), 'one\nTWO\nthree\nfour\n');
    const [change] = (await git.status()).changes;
    assert.deepEqual(
        [change.status, change.additions, change.deletions],
        ['M', 2, 1],
    );
    assert.deepEqual(await git.lines('a.txt'), [
        { type: 'modified', from: 2, to: 2 },
        { type: 'added', from: 4, to: 4 },
    ]);

    await writeFile(join(dir, 'a.txt'), 'one\nthree\n');
    assert.deepEqual(await git.lines('a.txt'), [
        { type: 'deleted', from: 1, to: 1 },
    ]);
});

test('branches are listed, created and switched', async () => {
    await git.stage([]);
    await git.commit('second');
    await git.checkout('feature', true);
    assert.equal((await git.branches()).current, 'feature');
    assert.equal((await git.status()).branch, 'feature');
    await assert.rejects(git.checkout('--force', false));
    await assert.rejects(git.checkout('bad name', true));

    const first = (await git.branches()).local.find(
        (name) => name !== 'feature',
    )!;
    await git.checkout(first, false);
    assert.equal((await git.branches()).current, first);
});

test('paths outside the project are refused', async () => {
    await assert.rejects(git.stage(['../x']));
    await assert.rejects(git.commit('  '));
});
