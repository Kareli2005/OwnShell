import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { listProjects } from './folders.ts';

const run = promisify(execFile);
const USAGE_TTL = 60_000;

export type Usage = { folder: string; name: string; bytes: number };

/** Measures the disk space of projects, as the user this service runs as. */
export class ProjectUsage {
    private cache = new Map<string, { at: number; result: Promise<Usage[]> }>();

    /** The disk space of every project in the given folders. */
    async measureAll(folders: string[]): Promise<Usage[]> {
        const results = await Promise.all(folders.map((folder) => {
            const cached = this.cache.get(folder);

            if (cached && Date.now() - cached.at < USAGE_TTL) {
                return cached.result;
            }

            const result = this.measure(folder);
            this.cache.set(folder, { at: Date.now(), result });

            return result;
        }));

        return results.flat();
    }

    private async measure(folder: string): Promise<Usage[]> {
        const names = (await listProjects(folder).catch(() => [])).map(({ name }) => name);

        if (names.length === 0) {
            return [];
        }

        // du exits with an error when some files can not be read, but still prints the totals.
        const { stdout } = await run('du', ['-sk', '--', ...names.map((name) => join(folder, name))], { timeout: 45_000 })
            .catch((error) => ({ stdout: String((error as { stdout?: string }).stdout ?? '') }));
        const sizes = new Map(stdout.split('\n').map((line) => {
            const [kilobytes, path] = line.split('\t');

            return [path, Number(kilobytes) * 1024];
        }));

        return names.map((name) => ({ folder, name, bytes: sizes.get(join(folder, name)) ?? 0 }));
    }
}
