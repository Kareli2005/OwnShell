import { constants } from 'node:fs';
import { access, mkdir, readdir, realpath, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';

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
    const names = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.')).map(({ name }) => name);
    const projects = await Promise.all(names.map(async (name) => ({
        name,
        isRepository: await stat(join(folder, name, '.git')).then(() => true, () => false),
        modifiedAt: await stat(join(folder, name)).then(({ mtimeMs }) => Math.floor(mtimeMs / 1000), () => 0),
    })));

    return projects.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export async function createProject(folder: string, name: string): Promise<void> {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(name)) {
        throw new Error('This is not a valid project name.');
    }

    await mkdir(join(folder, name)).catch(() => {
        throw new Error('This folder exists or can not be created.');
    });
}

export function holdsOwnShell(path: string): boolean {
    return `${import.meta.dirname}/`.startsWith(`${path}/`);
}

/** Hide a project by renaming its folder. No files are erased. */
export async function hideProject(folder: string, name: string): Promise<void> {
    const projects = await listProjects(folder);

    if (!projects.some((project) => project.name === name)) {
        throw new Error('This project does not exist.');
    }

    const root = await realpath(folder);

    if (holdsOwnShell(join(root, name))) {
        throw new Error('This folder contains OwnShell itself, so it can not be deleted here.');
    }

    await rename(join(root, name), join(root, `.deleted-${Date.now()}-${name}`)).catch(() => {
        throw new Error('This project can not be deleted.');
    });
}
