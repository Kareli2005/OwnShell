import { AgentManager } from './agent.ts';
import { Network } from './network.ts';
import { PtyManager } from './ptyManager.ts';
import { createServer } from './server.ts';

const env = process.env;
const secret = env.TERMINAL_SIGNING_SECRET ?? '';

if (process.getuid?.() === 0) {
    throw new Error('The terminal sidecar must not run as root.');
}

if (secret.length < 32) {
    throw new Error('Set TERMINAL_SIGNING_SECRET (32+ characters).');
}

const manager = new PtyManager(env.TERMINAL_SHELL);
const agents = new AgentManager();
const network = new Network();
setInterval(() => network.renew().catch((error) => console.error(error.message)), 12 * 60 * 60 * 1000);
createServer({
    host: env.TERMINAL_SIDECAR_HOST ?? '127.0.0.1',
    port: Number(env.TERMINAL_SIDECAR_PORT ?? 3001),
    secret,
    manager,
    agents,
    network,
});

process.on('SIGTERM', () => {
    manager.closeAll();
    agents.closeAll();
    process.exit(0);
});
