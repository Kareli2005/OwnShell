import { constants } from 'node:fs';
import { access, lstat, mkdir, readdir, realpath, rename, rm, rmdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

export const UPLOADS = 'uploads';

export type Project = { name: string; isRepository: boolean; modifiedAt: number };

/** Create a projects folder when needed and return its real path. */
export async function prepareFolder(folder: string): Promise<string> {
    if (!/^\/[^,"\0\n]+$/.test(folder)) {
        throw new Error('Enter a full path, without commas or quotes.');
    }

    try {
        await mkdir(folder, { recursive: true });
        const real = await realpath(folder);
        await access(real, constants.W_OK);

        if (real !== '/') {
            return real;
        }
    } catch {
        throw new Error('This folder can not be created or written to.');
    }

    throw new Error('This folder can not be used.');
}

/** List the visible folders inside a folder. */
export async function listFolders(folder: string): Promise<{ path: string; folders: string[] }> {
    try {
        const path = await realpath(folder);
        const entries = await readdir(path, { withFileTypes: true });
        const folders = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.')).map(({ name }) => name);

        return { path, folders: folders.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) };
    } catch {
        throw new Error('This folder can not be opened.');
    }
}

export async function listProjects(folder: string): Promise<Project[]> {
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => {
        throw new Error(`Folder ${folder} can not be opened.`);
    });
    const names = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== UPLOADS).map(({ name }) => name);
    const projects = await Promise.all(names.map(async (name) => ({
        name,
        isRepository: await stat(join(folder, name, '.git')).then(() => true, () => false),
        modifiedAt: await stat(join(folder, name)).then(({ mtimeMs }) => Math.floor(mtimeMs / 1000), () => 0),
    })));

    return projects.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function assertName(name: string): void {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(name) || name === UPLOADS) {
        throw new Error('This is not a valid project name.');
    }
}

export async function createProject(folder: string, name: string): Promise<void> {
    assertName(name);

    await mkdir(join(folder, name)).catch(() => {
        throw new Error('This folder exists or can not be created.');
    });
}

export function holdsOwnShell(path: string): boolean {
    return `${import.meta.dirname}/`.startsWith(`${path}/`);
}

/** The real path of an existing project that does not hold OwnShell. */
export async function projectPath(folder: string, name: string): Promise<{ root: string; path: string }> {
    const projects = await listProjects(folder);

    if (!projects.some((project) => project.name === name)) {
        throw new Error('This project does not exist.');
    }

    const root = await realpath(folder);
    const path = join(root, name);

    if (holdsOwnShell(path)) {
        throw new Error('This folder contains OwnShell itself, so it can not be changed here.');
    }

    return { root, path };
}

export async function renameProject(folder: string, name: string, to: string): Promise<void> {
    assertName(to);
    const { root, path } = await projectPath(folder, name);

    if (await lstat(join(root, to)).then(() => true, () => false)) {
        throw new Error('Something with this name already exists.');
    }

    await rename(path, join(root, to)).catch(() => {
        throw new Error('This project can not be renamed.');
    });
    await rename(join(root, UPLOADS, name), join(root, UPLOADS, to)).catch(() => {});
}

/** Permanently erase a folder. Links inside it are not followed. */
export async function eraseFolder(path: string): Promise<void> {
    await rm(path, { recursive: true, force: true }).catch(() => {
        throw new Error('Some files belong to another user and could not be erased. Start the environment and try again, or remove them with sudo.');
    });
}

/** The folders purge would erase: every project, and those hidden by earlier deletions. */
export async function purgeable(folder: string): Promise<{ name: string; path: string }[]> {
    const root = await realpath(folder).catch(() => null);

    if (root === null) {
        return [];
    }

    const entries = await readdir(root, { withFileTypes: true });
    const found = entries
        .filter((entry) => entry.isDirectory() && (!entry.name.startsWith('.') || /^\.deleted-\d+-/.test(entry.name)))
        .map(({ name }) => ({ name, path: join(root, name) }));

    if (found.some(({ path }) => holdsOwnShell(path))) {
        throw new Error('This folder contains OwnShell itself, so it can not be deleted here.');
    }

    return found;
}

/** Remove a folder only when nothing is left in it. */
export async function removeIfEmpty(folder: string): Promise<void> {
    await rmdir(folder).catch(() => {});
}
