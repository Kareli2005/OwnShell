import type { IncomingMessage, ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AgentManager } from './agent.ts';
import { Containers, INSTANCE } from './containers.ts';
import { ProjectFiles } from './files.ts';
import { ProjectGit } from './git.ts';
import { createProject, eraseFolder, listFolders, listProjects, prepareFolder, projectPath, purgeable, removeIfEmpty, renameProject, UPLOADS } from './folders.ts';
import { Network, type NetworkInput } from './network.ts';
import { SystemStats } from './stats.ts';

export type Params = Record<string, unknown>;
export type Methods = Record<string, (params: Params) => unknown>;
export type CloseShells = (cwd: string, container: string | null) => void;

const BODY_LIMIT = 48 * 1024 * 1024;

/** An error that is answered with its own HTTP status. */
export class RpcError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

/** The folder of a project as its shells and chats see it. */
export const projectCwd = ({ folder, name, container }: Params) => join(container ? '/projects' : String(folder), String(name));

/** Work on the files, git and chats of a user; it runs with that user's own permissions. */
export function userMethods(agents: AgentManager, closeShells: CloseShells): Methods {
    const files = ({ folder, project }: Params) => new ProjectFiles(String(folder), String(project));
    const git = (params: Params) => new ProjectGit(files(params));
    const paths = ({ paths }: Params) => ((paths as unknown[] | undefined) ?? []).map(String);
    const container = ({ container }: Params) => (container ? String(container) : null);

    return {
        'agent.status': (params) => agents.runtime.status(container(params)),
        'agent.sessions': (params) => agents.history(String(params.cwd), container(params)),
        'agent.upload': (params) =>
            agents.upload(container(params), String(params.cwd), String(params.chat), String(params.name), String(params.data)),
        'agent.image': (params) => agents.image(container(params), String(params.cwd), String(params.chat), String(params.name)),
        'agent.file': (params) => agents.file(container(params), String(params.cwd), String(params.chat), String(params.name)),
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
        'projects.list': ({ folder }) => listProjects(String(folder)),
        'projects.create': ({ folder, name }) => createProject(String(folder), String(name)),
        'projects.rename': async (params) => {
            if (params.to !== params.name) {
                await renameProject(String(params.folder), String(params.name), String(params.to));
                closeShells(projectCwd(params), container(params));
            }
        },
        'projects.delete': async (params) => {
            const { path } = await projectPath(String(params.folder), String(params.name));

            closeShells(projectCwd(params), container(params));
            await eraseFolder(path);
            await eraseFolder(join(dirname(path), UPLOADS, String(params.name)));
        },
        'shells.close': ({ cwd, container: name }) => closeShells(String(cwd), name ? String(name) : null),
    };
}

/** Work for the whole server that only the service itself does; Laravel lets only admins ask for it. */
export function serviceMethods(containers: Containers, stats: SystemStats, network: Network): Methods {
    return {
        'system.stats': () => stats.current(),
        'network.status': () => network.status(),
        'network.apply': (params) => network.apply(params as unknown as NetworkInput),
        'projects.usage': ({ folders }) => stats.usage((folders as unknown[]).map(String)),
        'containers.list': () => containers.list(),
        'containers.create': ({ name, image, folder }) => containers.create(String(name), String(image), String(folder)),
        'containers.start': ({ names }) => containers.change((names as unknown[]).map(String), 'start'),
        'containers.stop': ({ names }) => containers.change((names as unknown[]).map(String), 'stop'),
        'containers.remove': ({ name }) => containers.remove(String(name)),
        'folders.prepare': ({ folder, fallback }) =>
            prepareFolder(folder ? String(folder) : join(homedir(), 'ownshell', INSTANCE, String(fallback).replace(/[^a-z0-9-]/g, ''))),
        'projects.purge': async ({ folder, container }) => {
            for (const { name, path } of await purgeable(String(folder))) {
                if (container) {
                    await containers.erase(String(container), name);
                }

                await eraseFolder(path);
            }

            if (container) {
                await removeIfEmpty(String(folder));
            }
        },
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
