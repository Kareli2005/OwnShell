import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { posix } from 'node:path';
import { agentEnvironment } from './agentRuntime.ts';
import { execAs } from './containers.ts';
import type { Identity } from './users.ts';

export const UPLOAD_LIMIT = 30 * 1024 * 1024;
const NAME = /^[0-9a-f]{8}-[^/\\\p{Cc}]{1,60}$/u;
const OLD = '"$HOME/.ownshell/uploads/$2"';
const READY = 'umask 077; mkdir -p "$1/chats" "$1/files"';
const FIND = `folder="$1/chats/$2"; [ -f "$folder/$3" ] || folder=${OLD}; `;
const OPENING = '<attached-files>';
const CLOSING = '</attached-files>';

export type ImageType = 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp';

/** Recognise the images Claude can look at by their first bytes. */
export function imageType(data: Buffer): ImageType | null {
    const start = data.toString('latin1', 0, 12);

    return start.startsWith('\x89PNG\r\n\x1a\n')
        ? 'image/png'
        : start.startsWith('\xff\xd8\xff')
          ? 'image/jpeg'
          : /^GIF8[79]a/.test(start)
            ? 'image/gif'
            : start.startsWith('RIFF') && start.slice(8) === 'WEBP'
              ? 'image/webp'
              : null;
}

/** Tell Claude where the attached files are. */
export const describeFiles = (paths: string[]) => [OPENING, ...paths, CLOSING].join('\n');

/** Return the names in a text made by describeFiles, or null for any other text. */
export function attachedIn(text: string): string[] | null {
    return text.startsWith(`${OPENING}\n`) && text.endsWith(`\n${CLOSING}`)
        ? text.split('\n').slice(1, -1).map((path) => path.slice(path.lastIndexOf('/') + 1))
        : null;
}

/** The uploads folder of a project: a folder next to the projects, so it stays out of the source code. */
export const uploadsRoot = (cwd: string) => posix.join(posix.dirname(cwd), 'uploads', posix.basename(cwd));

/** Keeps the files of a project in the uploads folder of its environment. */
export class Uploads {
    private user?: Identity;

    /** With a user, files in containers are saved and read as that user. */
    constructor(user?: Identity) {
        this.user = user;
    }

    /** Create the uploads folder of a project with a place for chats and one for project files. */
    async prepare(container: string | null, cwd: string): Promise<void> {
        await this.run(container, READY, [uploadsRoot(cwd)]);
    }

    /** Save a file in the folder of a conversation and return its new name. */
    async save(container: string | null, cwd: string, chat: string, name: string, data: string): Promise<string> {
        const content = Buffer.from(data, 'base64');

        if (content.length > UPLOAD_LIMIT) {
            throw new Error('Files over 30 MB can not be attached.');
        }

        const clean = Array.from(name.replace(/[^\p{L}\p{M}\p{N}._ -]/gu, '_')).slice(-60).join('') || 'file';
        const stored = `${randomBytes(4).toString('hex')}-${clean}`;

        await this.run(container, `${READY} && mkdir -p "$1/chats/$2" && cat > "$1/chats/$2/$3"`, [uploadsRoot(cwd), chat, stored], content);

        return stored;
    }

    async path(container: string | null, cwd: string, chat: string, name: string): Promise<string> {
        this.check(name);

        return (await this.run(container, `${FIND}test -f "$folder/$3" && printf %s "$folder/$3"`, [uploadsRoot(cwd), chat, name])).toString();
    }

    async read(container: string | null, cwd: string, chat: string, name: string): Promise<Buffer> {
        this.check(name);

        return this.run(container, `${FIND}cat -- "$folder/$3"`, [uploadsRoot(cwd), chat, name]);
    }

    private check(name: string): void {
        if (!NAME.test(name)) {
            throw new Error('Unknown file.');
        }
    }

    private run(container: string | null, script: string, args: string[], input?: Buffer): Promise<Buffer> {
        const shell = ['sh', '-c', script, 'sh', ...args];
        const [file, ...rest] = container ? ['docker', 'exec', '-i', ...execAs(container, this.user), container, ...shell] : shell;

        return new Promise((resolve, reject) => {
            const child = spawn(file, rest, { env: agentEnvironment(), timeout: 60_000, stdio: ['pipe', 'pipe', 'ignore'] });
            const output: Buffer[] = [];

            child.stdout.on('data', (chunk: Buffer) => output.push(chunk));
            child.stdin.on('error', () => {});
            child.on('error', reject);
            child.on('close', (code) =>
                code === 0 ? resolve(Buffer.concat(output)) : reject(new Error('An attached file can not be saved or opened.')),
            );
            child.stdin.end(input);
        });
    }
}
