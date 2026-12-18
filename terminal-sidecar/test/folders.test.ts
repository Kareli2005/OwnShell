import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createProject, listProjects, renameProject } from '../src/folders.ts';

test('the uploads folder is not a project and keeps its name free', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'ownshell-'));

    await createProject(folder, 'demo');
    await mkdir(join(folder, 'uploads', 'demo'), { recursive: true });

    assert.deepEqual((await listProjects(folder)).map(({ name }) => name), ['demo']);
    await assert.rejects(createProject(folder, 'uploads'), /not a valid/);
    await assert.rejects(renameProject(folder, 'demo', 'uploads'), /not a valid/);
});
