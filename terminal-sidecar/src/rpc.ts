import { Network, type NetworkInput } from './network.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AgentManager } from './agent.ts';
import { Containers, INSTANCE } from './containers.ts';
import { ProjectFiles } from './files.ts';
import { ProjectGit } from './git.ts';
import { createProject, eraseFolder, listFolders, listProjects, prepareFolder, projectPath, purgeable, removeIfEmpty, renameProject, UPLOADS } from './folders.ts';
import { SystemStats } from './stats.ts';
import { validateToken } from './tokenValidator.ts';

type Params = Record<string, unknown>;
type CloseShells = (cwd: string, container: string | null) => void;

const BODY_LIMIT = 48 * 1024 * 1024;

/** Answers signed requests from Laravel about containers and folders. */
export function createRpc(secret: string, closeShells: CloseShells, agents: AgentManager, containers = new Containers(), stats = new SystemStats(), network = new Network()) {
    const closeProject = ({ folder, name, container }: Params) =>
        closeShells(join(container ? '/projects' : String(folder), String(name)), container ? String(container) : null);

    const files = ({ folder, project }: Params) => new ProjectFiles(String(folder), String(project));

    const git = ({ folder, project }: Params) => new ProjectGit(new ProjectFiles(String(folder), String(project)));
    const paths = ({ paths }: Params) => ((paths as unknown[] | undefined) ?? []).map(String);

    const methods: Record<string, (params: Params) => unknown> = {
        'agent.status': ({ container }) => agents.runtime.status(container ? String(container) : null),
        'agent.sessions': ({ cwd, container }) => agents.history(String(cwd), container ? String(container) : null),
        'agent.upload': ({ container, cwd, chat, name, data }) =>
            agents.upload(container ? String(container) : null, String(cwd), String(chat), String(name), String(data)),
        'agent.image': ({ container, cwd, chat, name }) =>
            agents.image(container ? String(container) : null, String(cwd), String(chat), String(name)),
        'agent.file': ({ container, cwd, chat, name }) =>
            agents.file(container ? String(container) : null, String(cwd), String(chat), String(name)),
        'system.stats': () => stats.current(),
        'network.status': () => network.status(),
        'network.apply': (params) => network.apply(params as unknown as NetworkInput),
        'projects.usage': ({ folders }) => stats.usage((folders as unknown[]).map(String)),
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
        'containers.list': () => containers.list(),
        'containers.create': ({ name, image, folder }) => containers.create(String(name), String(image), String(folder)),
        'containers.start': ({ names }) => containers.change((names as unknown[]).map(String), 'start'),
        'containers.stop': ({ names }) => containers.change((names as unknown[]).map(String), 'stop'),
        'containers.remove': ({ name }) => containers.remove(String(name)),
        'folders.prepare': ({ folder, fallback }) =>
            prepareFolder(folder ? String(folder) : join(homedir(), 'ownshell', INSTANCE, String(fallback).replace(/[^a-z0-9-]/g, ''))),
        'folders.list': ({ path }) => listFolders(path ? String(path) : homedir()),
        'projects.list': ({ folder }) => listProjects(String(folder)),
        'projects.create': ({ folder, name }) => createProject(String(folder), String(name)),
        'projects.rename': async (params) => {
            if (params.to !== params.name) {
                await renameProject(String(params.folder), String(params.name), String(params.to));
                closeProject(params);
            }
        },
        'projects.delete': async (params) => {
            const { path } = await projectPath(String(params.folder), String(params.name));

            closeProject(params);

            if (params.container) {
                await containers.erase(String(params.container), String(params.name));
            }

            await eraseFolder(path);
            await eraseFolder(join(dirname(path), UPLOADS, String(params.name)));
        },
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
        'shells.close': ({ folder }) => closeShells(String(folder), null),
    };

    return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
        const reply = (status: number, body: object) => {
            response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
        };
        const token = request.headers.authorization?.replace(/^Bearer /, '') ?? '';

        if (request.method !== 'POST' || request.url !== '/rpc' || !validateToken(token, secret, 'rpc')) {
            return reply(401, { message: 'Unauthorized.' });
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

            if (!Object.hasOwn(methods, method)) {
                return reply(404, { message: 'Unknown method.' });
            }

            reply(200, { result: (await methods[method](params ?? {})) ?? null });
        } catch (error) {
            reply(422, { message: (error as Error).message });
        }
    };
}
