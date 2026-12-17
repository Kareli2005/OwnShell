import { AgentManager } from './agent.ts';
import { PtyManager } from './ptyManager.ts';
import { createServer } from './server.ts';

const env = process.env;
const secret = env.TERMINAL_SIGNING_SECRET ?? '';

if (process.getuid?.() === 0) {
    throw new Error('The terminal sidecar must not run as root.');
}

if (secret.length < 32 || !env.APP_URL) {
    throw new Error('Set TERMINAL_SIGNING_SECRET (32+ characters) and APP_URL.');
}

const manager = new PtyManager(env.TERMINAL_SHELL);
const agents = new AgentManager();
createServer({
    host: env.TERMINAL_SIDECAR_HOST ?? '127.0.0.1',
    port: Number(env.TERMINAL_SIDECAR_PORT ?? 3001),
    secret,
    origin: new URL(env.APP_URL).origin,
    manager,
    agents,
});

process.on('SIGTERM', () => {
    manager.closeAll();
    agents.closeAll();
    process.exit(0);
});
