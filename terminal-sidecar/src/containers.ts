import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const LABEL = 'ownshell.environment';
export const INSTANCE = process.env.OWNSHELL_INSTANCE || 'default';

export type ContainerStatus = { state: string; detail: string };

type Job = ContainerStatus & { abort?: AbortController };

const message = (error: unknown) => {
    const { stderr, message } = error as { stderr?: string; message: string };

    return (stderr?.trim() || message).split('\n').slice(-3).join(' ').slice(0, 500);
};

/** Manages only the Docker containers that this copy of OwnShell created. */
export class Containers {
    private jobs = new Map<string, Job>();

    async list(): Promise<Record<string, ContainerStatus>> {
        const { stdout } = await run('docker', [
            'ps', '-a', '--filter', `label=${LABEL}=${INSTANCE}`, '--format', '{{.Names}}\t{{.State}}\t{{.Status}}',
        ], { timeout: 10_000 }).catch((error) => {
            throw new Error(message(error));
        });
        const result: Record<string, ContainerStatus> = {};

        for (const line of stdout.split('\n').filter(Boolean)) {
            const [name, state, detail] = line.split('\t');
            result[name] = { state, detail };
        }

        this.jobs.forEach(({ state, detail }, name) => {
            result[name] = { state, detail };
        });

        return result;
    }

    /** Start creating a container; its progress shows up in the list. */
    create(name: string, image: string, folder: string): void {
        this.check(name);

        if (!/^[a-z0-9][A-Za-z0-9._\/:@-]{0,254}$/.test(image)) {
            throw new Error('This is not a valid image name.');
        }

        if (this.jobs.get(name)?.abort) {
            throw new Error('This environment is already being created.');
        }

        const abort = new AbortController();
        const job: Job = { state: 'creating', detail: `Downloading and starting ${image}`, abort };
        this.jobs.set(name, job);

        run('docker', [
            'run', '-d', '--init', '--name', name, '--hostname', name, '--label', `${LABEL}=${INSTANCE}`,
            '--restart', 'unless-stopped', '--mount', `type=bind,source=${folder},target=/projects`,
            '--workdir', '/projects', '--entrypoint', 'sleep', image, 'infinity',
        ], { signal: abort.signal, maxBuffer: 16 * 1024 * 1024 }).then(
            () => this.finish(name, job),
            (error) => this.finish(name, job, message(error)),
        );
    }

    async change(names: string[], action: 'start' | 'stop'): Promise<void> {
        names.forEach((name) => this.check(name));

        const existing = await this.list();
        const targets = names.filter((name) => existing[name] && !this.jobs.has(name));

        if (targets.length > 0) {
            const options = action === 'stop' ? ['-t', '5'] : [];

            await run('docker', [action, ...options, ...targets], { timeout: 60_000 }).catch((error) => {
                throw new Error(message(error));
            });
        }
    }

    /** Erase a project from inside, where files made by root can be removed. */
    async erase(name: string, project: string): Promise<void> {
        this.check(name);

        if (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(project) && (await this.list())[name]?.state === 'running') {
            await run('docker', ['exec', name, 'rm', '-rf', '--', `/projects/${project}`], { timeout: 120_000 }).catch(() => {});
        }
    }

    async remove(name: string): Promise<void> {
        this.check(name);
        this.jobs.get(name)?.abort?.abort();
        this.jobs.delete(name);

        if ((await this.list())[name]) {
            await run('docker', ['rm', '-f', name], { timeout: 60_000 }).catch((error) => {
                throw new Error(message(error));
            });
        }
    }

    private finish(name: string, job: Job, error?: string): void {
        if (this.jobs.get(name) !== job) {
            return;
        }

        if (error === undefined) {
            this.jobs.delete(name);
        } else {
            this.jobs.set(name, { state: 'failed', detail: error });
        }
    }

    private check(name: string): void {
        if (!/^ownshell-env-[a-z0-9]{1,32}$/.test(name)) {
            throw new Error('Unknown container.');
        }
    }
}
