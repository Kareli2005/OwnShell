import { createHash } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { listProjects } from './folders.ts';

const SIZE_LIMIT = 2 * 1024 * 1024;
const RAW_LIMIT = 25 * 1024 * 1024;
const UPLOAD_LIMIT = 5 * 1024 * 1024;
const FOUND_LIMIT = 5000;
const SKIPPED = new Set(['.git', 'node_modules', 'vendor']);

export type Entry = { name: string; directory: boolean };

const version = (content: Buffer | string) => createHash('sha1').update(content).digest('hex');

const fail = (message: string): never => {
    throw new Error(message);
};

/** File operations that can not leave the folder of one project. */
export class ProjectFiles {
    private folder: string;
    private project: string;

    constructor(folder: string, project: string) {
        this.folder = folder;
        this.project = project;
    }

    async list(path: string): Promise<Entry[]> {
        const directory = await this.existing(path);
        const entries = await readdir(directory, { withFileTypes: true }).catch(() => fail('This folder can not be opened.'));
        const result = await Promise.all(entries.map(async (entry) => ({
            name: entry.name,
            directory: entry.isSymbolicLink()
                ? await stat(join(directory, entry.name)).then((target) => target.isDirectory(), () => false)
                : entry.isDirectory(),
        })));

        return result.sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    }

    /** Every file path of the project, without dependencies; links are not followed. */
    async all(): Promise<string[]> {
        const root = await this.root();
        const folders = [''];
        const found: string[] = [];

        for (let next = 0; next < folders.length && found.length < FOUND_LIMIT; next++) {
            const entries = await readdir(join(root, folders[next]), { withFileTypes: true }).catch(() => []);

            for (const entry of entries) {
                const path = folders[next] ? `${folders[next]}/${entry.name}` : entry.name;

                if (entry.isFile()) {
                    found.push(path);
                } else if (entry.isDirectory() && !SKIPPED.has(entry.name)) {
                    folders.push(path);
                }
            }
        }

        return found.slice(0, FOUND_LIMIT).sort();
    }

    /** Add a new file from its base64 data without replacing anything. */
    async upload(path: string, data: string): Promise<void> {
        const target = await this.entry(path);
        const content = Buffer.from(data, 'base64');

        if (content.length > UPLOAD_LIMIT) {
            fail('Files over 5 MB can not be uploaded.');
        }

        await writeFile(target, content, { flag: 'wx' }).catch(() => fail('This file exists or can not be created.'));
    }

    async read(path: string): Promise<{ content: string; version: string }> {
        const file = await this.existing(path);
        const info = await stat(file);

        if (!info.isFile()) {
            fail('This is not a file.');
        }

        if (info.size > SIZE_LIMIT) {
            fail('Files over 2 MB can not be opened here.');
        }

        const content = await readFile(file).catch(() => fail('This file can not be read.'));

        if (content.includes(0)) {
            fail('This is not a text file.');
        }

        return { content: content.toString('utf8'), version: version(content) };
    }

    /** The bytes of any file as base64, for previews and downloads. */
    async raw(path: string): Promise<{ data: string }> {
        const file = await this.existing(path);
        const info = await stat(file);

        if (!info.isFile()) {
            fail('This is not a file.');
        }

        if (info.size > RAW_LIMIT) {
            fail('Files over 25 MB can not be previewed or downloaded here.');
        }

        const content = await readFile(file).catch(() => fail('This file can not be read.'));

        return { data: content.toString('base64') };
    }

    /** Save a file, unless it changed on disk since it was read. */
    async write(path: string, content: string, expected: string | null): Promise<{ version: string }> {
        const file = await this.existing(path);

        if (Buffer.byteLength(content) > SIZE_LIMIT) {
            fail('Files over 2 MB can not be saved here.');
        }

        if (expected !== null && expected !== version(await readFile(file))) {
            fail('This file changed on disk since you opened it.');
        }

        await writeFile(file, content).catch(() => fail('This file can not be saved. It may belong to another user.'));

        return { version: version(content) };
    }

    async create(path: string, directory: boolean): Promise<void> {
        const target = await this.entry(path);
        const made = directory ? mkdir(target) : writeFile(target, '', { flag: 'wx' });

        await made.catch(() => fail('This name exists or can not be created.'));
    }

    async rename(path: string, to: string): Promise<void> {
        const source = await this.entry(path);
        const target = await this.entry(to);

        if (await lstat(target).then(() => true, () => false)) {
            fail('Something with this name already exists.');
        }

        await rename(source, target).catch(() => fail('This can not be renamed.'));
    }

    async delete(path: string): Promise<void> {
        const target = await this.entry(path);

        await lstat(target).catch(() => fail('This file does not exist.'));
        await rm(target, { recursive: true }).catch(() => fail('This can not be deleted. It may belong to another user.'));
    }

    async root(): Promise<string> {
        const projects = await listProjects(this.folder);

        if (!projects.some(({ name }) => name === this.project)) {
            fail('This project does not exist.');
        }

        return realpath(join(this.folder, this.project));
    }

    private parts(path: string): string[] {
        const parts = path.split('/').filter(Boolean);

        if (path.includes('\0') || parts.some((part) => part === '.' || part === '..')) {
            fail('This path is not allowed.');
        }

        return parts;
    }

    private async inside(root: string, path: string): Promise<string> {
        const real = await realpath(path).catch(() => fail('This file does not exist.'));

        if (real !== root && !real.startsWith(`${root}/`)) {
            fail('This points outside the project.');
        }

        return real;
    }

    /** The real location of something that exists, following links. */
    private async existing(path: string): Promise<string> {
        const root = await this.root();

        return this.inside(root, join(root, ...this.parts(path)));
    }

    /** A name inside a real folder of the project; a link with that name is not followed. */
    private async entry(path: string): Promise<string> {
        const root = await this.root();
        const full = join(root, ...this.parts(path));

        if (full === root) {
            fail('Choose a file or folder inside the project.');
        }

        return join(await this.inside(root, dirname(full)), basename(full));
    }
}
