import { execFile } from 'node:child_process';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const PATH_PREFIX = 'PATH="$HOME/.local/bin:$PATH"; ';

export type Status = { installed: boolean; version: string | null; path: string | null };
export type SessionFile = { id: string; modified: number };

/** Return the variables Claude Code may see, leaving out the service's secrets. */
export function agentEnvironment(): Record<string, string> {
    const { HOME = homedir(), USER = '', PATH = '', LANG = 'C.UTF-8' } = process.env;

    return { HOME, USER, LANG, PATH: `${join(HOME, '.local/bin')}:${PATH}` };
}

/** Reaches the Claude Code of the user this service runs as. */
export class AgentRuntime {
    async status(): Promise<Status> {
        const script = `${PATH_PREFIX}command -v claude && claude --version`;

        try {
            const { stdout } = await this.shell(script);
            const [path, version] = stdout.trim().split('\n').slice(-2);

            return { installed: true, path, version: version.split(' ')[0] };
        } catch {
            return { installed: false, path: null, version: null };
        }
    }

    async sessions(cwd: string): Promise<SessionFile[]> {
        try {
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
    async read(cwd: string, id: string): Promise<string | null> {
        try {
            return await readFile(join(await this.folder(cwd), `${id}.jsonl`), 'utf8');
        } catch {
            return null;
        }
    }

    private shell(script: string) {
        return run('bash', ['-lc', script], { env: agentEnvironment(), timeout: 20_000, maxBuffer: 32 * 1024 * 1024 });
    }

    private async folder(cwd: string): Promise<string> {
        const config = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude');

        return join(config, 'projects', encode(await realpath(cwd)));
    }
}

function encode(path: string): string {
    return path.replace(/[^A-Za-z0-9]/g, '-');
}
