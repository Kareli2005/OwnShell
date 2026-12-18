import { AgentManager } from './agent.ts';
import { PtyManager } from './ptyManager.ts';
import { createWorkerServer } from './server.ts';

const IDLE_LIMIT = 24 * 60 * 60 * 1000;

if (process.getuid?.() === 0) {
    throw new Error('A user worker must not run as root.');
}

const shells = new PtyManager(process.env.SHELL || '/bin/bash');
const agents = new AgentManager();
const server = createWorkerServer(shells, agents);
let lastUsed = Date.now();

server.on('request', () => (lastUsed = Date.now()));
server.on('upgrade', () => (lastUsed = Date.now()));

if (process.env.LISTEN_FDS === '1') {
    server.listen({ fd: 3 });
} else {
    server.listen(process.env.WORKER_SOCKET);
}

setInterval(() => {
    server.getConnections((error, count) => {
        if (!error && count === 0 && shells.size === 0 && !agents.busy && Date.now() - lastUsed > IDLE_LIMIT) {
            process.exit(0);
        }
    });
}, 10 * 60 * 1000).unref();

process.on('SIGTERM', () => {
    shells.closeAll();
    agents.closeAll();
    process.exit(0);
});
