import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { agentEnvironment } from './agentRuntime.ts';

const UPLOAD_LIMIT = 5 * 1024 * 1024;
const NAME = /^[0-9a-f]{8}-[^/\\\p{Cc}]{1,60}$/u;
const FOLDER = 'folder="$HOME/.ownshell/uploads/$1"; ';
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

/** Keeps the files attached to conversations in the home folder of the server or a container. */
export class Uploads {
    /** Save a file under a new name and return that name. */
    async save(container: string | null, chat: string, name: string, data: string): Promise<string> {
        const content = Buffer.from(data, 'base64');

        if (content.length > UPLOAD_LIMIT) {
            throw new Error('Files over 5 MB can not be attached.');
        }

        const clean = Array.from(name.replace(/[^\p{L}\p{M}\p{N}._ -]/gu, '_')).slice(-60).join('') || 'file';
        const stored = `${randomBytes(4).toString('hex')}-${clean}`;

        await this.run(container, 'umask 077; mkdir -p "$folder" && cat > "$folder/$2"', [chat, stored], content);

        return stored;
    }

    async path(container: string | null, chat: string, name: string): Promise<string> {
        this.check(name);

        return (await this.run(container, 'test -f "$folder/$2" && printf %s "$folder/$2"', [chat, name])).toString();
    }

    async read(container: string | null, chat: string, name: string): Promise<Buffer> {
        this.check(name);

        return this.run(container, 'cat -- "$folder/$2"', [chat, name]);
    }

    private check(name: string): void {
        if (!NAME.test(name)) {
            throw new Error('Unknown file.');
        }
    }

    private run(container: string | null, script: string, args: string[], input?: Buffer): Promise<Buffer> {
        const shell = ['sh', '-c', FOLDER + script, 'sh', ...args];
        const [file, ...rest] = container ? ['docker', 'exec', '-i', container, ...shell] : shell;

        return new Promise((resolve, reject) => {
            const child = spawn(file, rest, { env: agentEnvironment(), timeout: 30_000, stdio: ['pipe', 'pipe', 'ignore'] });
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
