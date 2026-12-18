import type { IncomingMessage, ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AgentManager } from './agent.ts';
import { ProjectFiles } from './files.ts';
import { ProjectGit } from './git.ts';
import { createProject, eraseFolder, listFolders, listProjects, prepareFolder, projectPath, purgeable, renameProject, UPLOADS } from './folders.ts';
import type { PtyManager } from './ptyManager.ts';
import type { ProjectUsage } from './usage.ts';

export type Params = Record<string, unknown>;
export type Methods = Record<string, (params: Params) => unknown>;

const BODY_LIMIT = 48 * 1024 * 1024;

/** An error that is answered with its own HTTP status. */
export class RpcError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

type Places = { agents: AgentManager; shells: PtyManager; usage: ProjectUsage };

/** The work on files, git, chats and shells of one user; it runs with that user's own permissions. */
export function userMethods({ agents, shells, usage }: Places): Methods {
    const files = ({ folder, project }: Params) => new ProjectFiles(String(folder), String(project));
    const git = (params: Params) => new ProjectGit(files(params));
    const paths = ({ paths }: Params) => ((paths as unknown[] | undefined) ?? []).map(String);
    const closeShells = (cwd: string) => {
        shells.closeIn(cwd);
        agents.closeIn(cwd);
    };

    return {
        'agent.status': () => agents.runtime.status(),
        'agent.sessions': (params) => agents.history(String(params.cwd)),
        'agent.upload': (params) => agents.upload(String(params.cwd), String(params.chat), String(params.name), String(params.data)),
        'agent.image': (params) => agents.image(String(params.cwd), String(params.chat), String(params.name)),
        'agent.file': (params) => agents.file(String(params.cwd), String(params.chat), String(params.name)),
        'files.list': (params) => files(params).list(String(params.path ?? '')),
        'files.all': (params) => files(params).all(),
        'files.upload': (params) => files(params).upload(String(params.path), String(params.data)),
        'files.read': (params) => files(params).read(String(params.path)),
        'files.raw': (params) => files(params).raw(String(params.path)),
        'files.write': (params) =>
            files(params).write(String(params.path), String(params.content), params.version ? String(params.version) : null),
        'files.create': (params) => files(params).create(String(params.path), params.directory === true),
        'files.rename': (params) => files(params).rename(String(params.path), String(params.to)),
        'files.delete': (params) => files(params).delete(String(params.path)),
        'git.status': (params) => git(params).status(),
        'git.lines': (params) => git(params).lines(String(params.path)),
        'git.branches': (params) => git(params).branches(),
        'git.log': (params) => git(params).log(),
        'git.init': (params) => git(params).init(),
        'git.stage': (params) => git(params).stage(paths(params)),
        'git.unstage': (params) => git(params).unstage(paths(params)),
        'git.commit': (params) => git(params).commit(String(params.message)),
        'git.checkout': (params) => git(params).checkout(String(params.branch), params.create === true),
        'git.sync': (params) => git(params).sync(String(params.direction)),
        'folders.list': ({ path }) => listFolders(path ? String(path) : homedir()),
        'folders.prepare': ({ folder }) => prepareFolder(String(folder)),
        'projects.list': ({ folder }) => listProjects(String(folder)),
        'projects.usage': ({ folders }) => usage.measureAll((folders as unknown[]).map(String)),
        'projects.create': ({ folder, name }) => createProject(String(folder), String(name)),
        'projects.rename': async (params) => {
            if (params.to !== params.name) {
                await renameProject(String(params.folder), String(params.name), String(params.to));
                closeShells(join(String(params.folder), String(params.name)));
            }
        },
        'projects.delete': async (params) => {
            const { path } = await projectPath(String(params.folder), String(params.name));

            closeShells(path);
            await eraseFolder(path);
            await eraseFolder(join(dirname(path), UPLOADS, String(params.name)));
        },
        'projects.purge': async ({ folder }) => {
            for (const { path } of await purgeable(String(folder))) {
                closeShells(path);
                await eraseFolder(path);
            }
        },
        'shells.close': ({ folder }) => closeShells(String(folder)),
    };
}

/** Read a JSON request `{ method, params }` and answer with its result. */
export function rpcHandler(dispatch: (request: IncomingMessage, method: string, params: Params) => Promise<unknown>) {
    return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
        const reply = (status: number, body: object) => {
            response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
        };

        if (request.method !== 'POST' || request.url !== '/rpc') {
            return reply(404, { message: 'Not found.' });
        }

        try {
            let body = '';

            for await (const chunk of request) {
                body += chunk;

                if (body.length > BODY_LIMIT) {
                    return reply(413, { message: 'Too large.' });
                }
            }

            const { method, params } = JSON.parse(body) as { method: string; params?: Params };

            reply(200, { result: (await dispatch(request, String(method), params ?? {})) ?? null });
        } catch (error) {
            reply(error instanceof RpcError ? error.status : 422, { message: (error as Error).message });
        }
    };
}

/** Run a method from a table, refusing names that are not in it. */
export function runMethod(methods: Methods, method: string, params: Params): unknown {
    if (!Object.hasOwn(methods, method)) {
        throw new RpcError(404, 'Unknown method.');
    }

    return methods[method](params);
}
