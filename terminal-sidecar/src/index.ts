import { join } from 'node:path';
import { INSTANCE } from './containers.ts';
import { Network } from './network.ts';
import { ContainerSessions, createServer } from './server.ts';
import { Workers } from './workers.ts';

const env = process.env;
const secret = env.TERMINAL_SIGNING_SECRET ?? '';

if (process.getuid?.() === 0) {
    throw new Error('The terminal sidecar must not run as root.');
}

if (secret.length < 32) {
    throw new Error('Set TERMINAL_SIGNING_SECRET (32+ characters).');
}

const runtime = env.OWNSHELL_RUNTIME_DIR ?? '/run/ownshell';
const sessions = new ContainerSessions();
const network = new Network();
setInterval(() => network.renew().catch((error) => console.error(error.message)), 12 * 60 * 60 * 1000);
createServer({
    host: env.TERMINAL_SIDECAR_HOST ?? '127.0.0.1',
    port: Number(env.TERMINAL_SIDECAR_PORT ?? 3001),
    secret,
    workers: new Workers(join(runtime, INSTANCE), join(runtime, INSTANCE, '.login.sock')),
    sessions,
    network,
});

process.on('SIGTERM', () => {
    sessions.closeAll();
    process.exit(0);
});
