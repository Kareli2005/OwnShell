import { execFile } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import type { ProjectFiles } from './files.ts';

const run = promisify(execFile);

const LOG_LIMIT = 50;
const COUNT_LIMIT = 2 * 1024 * 1024;

export type Change = {
    path: string;
    status: string;
    additions: number;
    deletions: number;
};
export type Status = {
    repository: boolean;
    branch: string | null;
    upstream: string | null;
    ahead: number;
    behind: number;
    staged: Change[];
    changes: Change[];
};
export type Marker = {
    type: 'added' | 'modified' | 'deleted';
    from: number;
    to: number;
};

const fail = (message: string): never => {
    throw new Error(message);
};

const lineCount = (content: Buffer) =>
    content.length === 0
        ? 0
        : content.toString('utf8').split('\n').length -
          (content.at(-1) === 10 ? 1 : 0);

/** Git commands for one project; every call is an argument list, never a shell line. */
export class ProjectGit {
    private files: ProjectFiles;

    constructor(files: ProjectFiles) {
        this.files = files;
    }

    async status(): Promise<Status> {
        const root = await this.files.root();
        const empty: Status = {
            repository: false,
            branch: null,
            upstream: null,
            ahead: 0,
            behind: 0,
            staged: [],
            changes: [],
        };

        if (
            !(await stat(join(root, '.git')).then(
                () => true,
                () => false,
            ))
        ) {
            return empty;
        }

        const [out, staged, unstaged] = await Promise.all([
            this.git([
                'status',
                '--porcelain=v1',
                '-z',
                '-b',
                '--untracked-files=all',
            ]),
            this.counts(['diff', '--cached']),
            this.counts(['diff']),
        ]);
        const [head, ...entries] = out.split('\0');
        const result: Status = {
            ...empty,
            repository: true,
            ...this.branchInfo(head),
        };

        for (let at = 0; at < entries.length; at++) {
            const entry = entries[at];

            if (entry.length < 4) {
                continue;
            }

            const [x, y, path] = [entry[0], entry[1], entry.slice(3)];

            if (x === 'R' || x === 'C') {
                at++;
            }

            const conflict =
                x === 'U' ||
                y === 'U' ||
                (x === 'A' && y === 'A') ||
                (x === 'D' && y === 'D');

            if (conflict) {
                result.changes.push({
                    path,
                    status: 'U',
                    additions: 0,
                    deletions: 0,
                });
                continue;
            }

            if (x === '?') {
                result.changes.push({
                    path,
                    status: '?',
                    ...(await this.untracked(root, path)),
                });
                continue;
            }

            if (x !== ' ') {
                result.staged.push({
                    path,
                    status: x,
                    ...(staged.get(path) ?? { additions: 0, deletions: 0 }),
                });
            }

            if (y !== ' ') {
                result.changes.push({
                    path,
                    status: y,
                    ...(unstaged.get(path) ?? { additions: 0, deletions: 0 }),
                });
            }
        }

        return result;
    }

    /** The added, changed and removed lines of a file compared with the last commit. */
    async lines(path: string): Promise<Marker[]> {
        const root = await this.files.root();
        const tracked = await this.git(['cat-file', '-e', `HEAD:${path}`]).then(
            () => true,
            () => false,
        );

        if (!tracked) {
            const content = await readFile(join(root, path)).catch(() =>
                Buffer.alloc(0),
            );

            return content.length > COUNT_LIMIT ||
                content.includes(0) ||
                content.length === 0
                ? []
                : [{ type: 'added', from: 1, to: lineCount(content) }];
        }

        const out = await this.git([
            'diff',
            '-U0',
            '--no-color',
            '--no-ext-diff',
            '--no-renames',
            'HEAD',
            '--',
            path,
        ]).catch(() => '');
        const markers: Marker[] = [];

        for (const [, oldCount, start, newCount] of out.matchAll(
            /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm,
        )) {
            const removed = oldCount === undefined ? 1 : Number(oldCount);
            const added = newCount === undefined ? 1 : Number(newCount);
            const from = Number(start);

            if (added === 0) {
                markers.push({
                    type: 'deleted',
                    from: Math.max(from, 1),
                    to: Math.max(from, 1),
                });
            } else if (removed === 0) {
                markers.push({ type: 'added', from, to: from + added - 1 });
            } else {
                const changed = Math.min(removed, added);

                markers.push({
                    type: 'modified',
                    from,
                    to: from + changed - 1,
                });

                if (added > changed) {
                    markers.push({
                        type: 'added',
                        from: from + changed,
                        to: from + added - 1,
                    });
                }
            }
        }

        return markers;
    }

    async branches(): Promise<{
        current: string | null;
        local: string[];
        remote: string[];
    }> {
        const out = await this.git([
            'for-each-ref',
            '--format=%(refname)\t%(HEAD)',
            'refs/heads',
            'refs/remotes',
        ]).catch(() => '');
        const result = {
            current: null as string | null,
            local: [] as string[],
            remote: [] as string[],
        };

        for (const line of out.split('\n').filter(Boolean)) {
            const [ref, head] = line.split('\t');

            if (ref.startsWith('refs/heads/')) {
                result.local.push(ref.slice(11));
                result.current = head === '*' ? ref.slice(11) : result.current;
            } else if (
                ref.startsWith('refs/remotes/') &&
                !ref.endsWith('/HEAD')
            ) {
                result.remote.push(ref.slice(13));
            }
        }

        result.current ??= await this.git([
            'symbolic-ref',
            '--short',
            '-q',
            'HEAD',
        ]).then(
            (name) => name.trim() || null,
            () => null,
        );

        return result;
    }

    async log(): Promise<
        {
            hash: string;
            short: string;
            author: string;
            date: number;
            subject: string;
        }[]
    > {
        const out = await this.git([
            'log',
            '-n',
            String(LOG_LIMIT),
            '--format=%H%x1f%h%x1f%an%x1f%at%x1f%s%x1e',
        ]).catch(() => '');

        return out
            .split('\x1e')
            .map((entry) => entry.trim())
            .filter(Boolean)
            .map((entry) => {
                const [hash, short, author, date, subject] =
                    entry.split('\x1f');

                return { hash, short, author, date: Number(date), subject };
            });
    }

    async init(): Promise<void> {
        await run('git', ['init'], {
            cwd: await this.files.root(),
            env: this.env(await this.files.root()),
        }).catch(() => fail('A repository can not be created here.'));
    }

    async stage(paths: string[]): Promise<void> {
        await this.git([
            'add',
            ...(paths.length ? ['--', ...this.checked(paths)] : ['-A']),
        ]);
    }

    async unstage(paths: string[]): Promise<void> {
        const targets = paths.length ? this.checked(paths) : ['.'];
        const committed = await this.git([
            'rev-parse',
            '--verify',
            '-q',
            'HEAD',
        ]).then(
            () => true,
            () => false,
        );

        await this.git(
            committed
                ? ['restore', '--staged', '--', ...targets]
                : [
                      'rm',
                      '-r',
                      '--cached',
                      '--ignore-unmatch',
                      '--',
                      ...targets,
                  ],
        );
    }

    async commit(message: string): Promise<void> {
        if (!message.trim()) {
            fail('Write a message for the commit.');
        }

        await this.git(['commit', '-m', message]);
    }

    async checkout(branch: string, create: boolean): Promise<void> {
        if (!branch || branch.startsWith('-')) {
            fail('This is not a valid branch name.');
        }

        await this.git(['check-ref-format', '--branch', branch]).catch(() =>
            fail('This is not a valid branch name.'),
        );
        await this.git(create ? ['switch', '-c', branch] : ['switch', branch]);
    }

    async sync(direction: string): Promise<string> {
        if (direction === 'pull') {
            return (await this.git(['pull', '--ff-only'], 120_000)).trim();
        }

        if (direction !== 'push') {
            fail('Unknown action.');
        }

        const upstream = await this.git([
            'rev-parse',
            '--abbrev-ref',
            '@{upstream}',
        ]).then(
            () => true,
            () => false,
        );

        return (
            await this.git(
                upstream
                    ? ['push']
                    : ['push', '--set-upstream', 'origin', 'HEAD'],
                120_000,
            )
        ).trim();
    }

    private branchInfo(
        head: string,
    ): Pick<Status, 'branch' | 'upstream' | 'ahead' | 'behind'> {
        const line = head.replace(/^## /, '');
        const counts = line.match(/\[(.*)\]$/)?.[1] ?? '';
        const names = line.replace(/ \[.*\]$/, '');
        const [branch, upstream = null] = names.split('...');
        const fresh = branch.match(/^No commits yet on (.+)$/)?.[1];

        return {
            branch:
                fresh ??
                (branch.startsWith('HEAD (no branch)') ? null : branch),
            upstream,
            ahead: Number(counts.match(/ahead (\d+)/)?.[1] ?? 0),
            behind: Number(counts.match(/behind (\d+)/)?.[1] ?? 0),
        };
    }

    private async counts(
        args: string[],
    ): Promise<Map<string, { additions: number; deletions: number }>> {
        const out = await this.git([
            ...args,
            '--numstat',
            '-z',
            '--no-renames',
        ]).catch(() => '');
        const found = new Map<
            string,
            { additions: number; deletions: number }
        >();

        for (const entry of out.split('\0').filter(Boolean)) {
            const [additions, deletions, ...path] = entry.split('\t');

            found.set(path.join('\t'), {
                additions: Number(additions) || 0,
                deletions: Number(deletions) || 0,
            });
        }

        return found;
    }

    private async untracked(
        root: string,
        path: string,
    ): Promise<{ additions: number; deletions: number }> {
        const content = await readFile(join(root, path)).catch(() =>
            Buffer.alloc(0),
        );
        const text = content.length <= COUNT_LIMIT && !content.includes(0);

        return { additions: text ? lineCount(content) : 0, deletions: 0 };
    }

    private checked(paths: string[]): string[] {
        for (const path of paths) {
            if (
                !path ||
                path.startsWith('/') ||
                path.includes('\0') ||
                path.split('/').some((part) => part === '..')
            ) {
                fail('This path is not allowed.');
            }
        }

        return paths;
    }

    private env(root: string): NodeJS.ProcessEnv {
        return {
            ...process.env,
            GIT_TERMINAL_PROMPT: '0',
            GIT_LITERAL_PATHSPECS: '1',
            GIT_CEILING_DIRECTORIES: dirname(root),
            GIT_SSH_COMMAND:
                process.env.GIT_SSH_COMMAND ?? 'ssh -o BatchMode=yes',
            LC_ALL: 'C',
        };
    }

    private async git(args: string[], timeout = 30_000): Promise<string> {
        const root = await this.files.root();

        try {
            return (
                await run('git', args, {
                    cwd: root,
                    env: this.env(root),
                    timeout,
                    maxBuffer: 32 * 1024 * 1024,
                })
            ).stdout;
        } catch (error) {
            const { stderr, stdout } = error as {
                stderr?: string;
                stdout?: string;
            };
            const message = (stderr || stdout || '')
                .trim()
                .split('\n')
                .filter((line) => !line.startsWith('hint:'))
                .join('\n');

            return fail(message || 'The git command failed.');
        }
    }
}
