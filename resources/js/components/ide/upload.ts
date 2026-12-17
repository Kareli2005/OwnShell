import { api } from '@/lib/api';
import { store, upload } from '@/routes/ide/files';

export const LIMIT = 5 * 1024 * 1024;

type Item = { path: string; file?: File };

const join = (parent: string, name: string) =>
    parent ? `${parent}/${name}` : name;

export const base64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () =>
            resolve((reader.result as string).split(',')[1] ?? '');
        reader.onerror = () =>
            reject(new Error(`${file.name} can not be read.`));
        reader.readAsDataURL(file);
    });

async function walk(entry: FileSystemEntry, parent: string): Promise<Item[]> {
    const path = join(parent, entry.name);

    if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) =>
            (entry as FileSystemFileEntry).file(resolve, reject),
        );

        return [{ path, file }];
    }

    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const items: Item[] = [{ path }];
    let batch: FileSystemEntry[];

    do {
        batch = await new Promise((resolve, reject) =>
            reader.readEntries(resolve, reject),
        );

        for (const child of batch) {
            items.push(...(await walk(child, path)));
        }
    } while (batch.length > 0);

    return items;
}

async function send(project: [number, string], { path, file }: Item) {
    if (!file) {
        await api(store(project), { path, directory: true });
    } else if (file.size > LIMIT) {
        throw new Error('Files over 5 MB can not be uploaded.');
    } else {
        await api(upload(project), { path, data: await base64(file) });
    }
}

/** Upload files and folders dropped from the computer into a project folder. */
export async function uploadDrop(
    project: [number, string],
    data: DataTransfer,
    parent: string,
): Promise<string[]> {
    // Both lists have to be read before the first await, or the browser empties them.
    const entries = [...data.items]
        .map((item) => item.webkitGetAsEntry())
        .filter((entry) => entry !== null);
    const loose = [...data.files].map((file) => ({
        path: join(parent, file.name),
        file,
    }));
    const items: Item[] = entries.length === 0 ? loose : [];
    const problems: string[] = [];

    for (const entry of entries) {
        items.push(...(await walk(entry, parent)));
    }

    for (const item of items) {
        try {
            await send(project, item);
        } catch (error) {
            problems.push(`${item.path}: ${(error as Error).message}`);
        }
    }

    return problems;
}
