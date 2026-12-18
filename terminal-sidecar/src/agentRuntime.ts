import { execFile, spawn } from 'node:child_process';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { SpawnOptions, SpawnedProcess } from '@anthropic-ai/claude-agent-sdk';
import { execAs } from './containers.ts';
import type { Identity } from './users.ts';

const run = promisify(execFile);
const PATH_PREFIX = 'PATH="$HOME/.local/bin:$PATH"; ';

export type Status = { installed: boolean; version: string | null; path: string | null };
export type SessionFile = { id: string; modified: number };

/** Return the variables Claude Code may see, leaving out the service's secrets. */
export function agentEnvironment(): Record<string, string> {
    const { HOME = homedir(), USER = '', PATH = '', LANG = 'C.UTF-8' } = process.env;

    return { HOME, USER, LANG, PATH: `${join(HOME, '.local/bin')}:${PATH}` };
}

/** Reaches the Claude Code of this server or of one container. */
export class AgentRuntime {
    private user?: Identity;

    /** With a user, commands in containers run as that user. */
    constructor(user?: Identity) {
        this.user = user;
    }

    async status(container: string | null): Promise<Status> {
        const script = `${PATH_PREFIX}command -v claude && claude --version`;

        try {
            const { stdout } = await this.shell(container, script);
            const [path, version] = stdout.trim().split('\n').slice(-2);

            return { installed: true, path, version: version.split(' ')[0] };
        } catch {
            return { installed: false, path: null, version: null };
        }
    }

    /** Run Claude Code inside a container, talking to it over its pipes. */
    spawnIn(container: string, { args, cwd, env, signal }: SpawnOptions): SpawnedProcess {
        const variables = Object.entries(env)
            .filter(([name]) => name.startsWith('CLAUDE_'))
            .flatMap(([name, value]) => ['-e', `${name}=${value}`]);

        return spawn(
            'docker',
            ['exec', '-i', ...execAs(container, this.user), '-w', cwd!, ...variables, container, 'sh', '-c', `${PATH_PREFIX}exec claude "$@"`, 'claude', ...args],
            { env: agentEnvironment(), signal, stdio: ['pipe', 'pipe', 'ignore'] },
        );
    }

    async sessions(cwd: string, container: string | null): Promise<SessionFile[]> {
        try {
            if (container) {
                const { stdout } = await this.shell(container, `cd ${this.containerFolder(cwd)} && stat -c '%Y %n' -- *.jsonl`);

                return stdout.trim().split('\n').map((line) => {
                    const [modified, name] = line.split(' ');

                    return { id: name.replace(/\.jsonl$/, ''), modified: Number(modified) };
                });
            }

            const folder = await this.folder(cwd);
            const names = (await readdir(folder)).filter((name) => name.endsWith('.jsonl'));

            return Promise.all(
                names.map(async (name) => ({
                    id: name.slice(0, -'.jsonl'.length),
                    modified: Math.floor((await stat(join(folder, name))).mtimeMs / 1000),
                })),
            );
        } catch {
            return [];
        }
    }

    /** Read one saved conversation; the id must already be a checked UUID. */
    async read(cwd: string, container: string | null, id: string): Promise<string | null> {
        try {
            if (container) {
                return (await this.shell(container, `cat -- ${this.containerFolder(cwd)}/${id}.jsonl`)).stdout;
            }

            return await readFile(join(await this.folder(cwd), `${id}.jsonl`), 'utf8');
        } catch {
            return null;
        }
    }

    private shell(container: string | null, script: string) {
        const [file, args] = container ? ['docker', ['exec', ...execAs(container, this.user), container, 'sh', '-c', script]] : ['bash', ['-lc', script]];

        return run(file as string, args as string[], { env: agentEnvironment(), timeout: 20_000, maxBuffer: 32 * 1024 * 1024 });
    }

    private async folder(cwd: string): Promise<string> {
        const config = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude');

        return join(config, 'projects', encode(await realpath(cwd)));
    }

    private containerFolder(cwd: string): string {
        return `"$HOME/.claude/projects/${encode(cwd)}"`;
    }
}

function encode(path: string): string {
    return path.replace(/[^A-Za-z0-9]/g, '-');
}
