import { join } from 'node:path';
import { INSTANCE } from './instance.ts';
import { Network } from './network.ts';
import { docker, Proxy } from './proxy.ts';
import { createServer } from './server.ts';
import { Workers } from './workers.ts';

const env = process.env;
const secret = env.TERMINAL_SIGNING_SECRET ?? '';

if (process.getuid?.() === 0) {
    throw new Error('The terminal sidecar must not run as root.');
}

if (secret.length < 32) {
    throw new Error('Set TERMINAL_SIGNING_SECRET (32+ characters).');
}

const proxy = new Proxy('/var/lib/ownshell/proxy', docker);
setInterval(() => proxy.renew().catch((error) => console.error(error.message)), 12 * 60 * 60 * 1000);
createServer({
    host: env.TERMINAL_SIDECAR_HOST ?? '127.0.0.1',
    port: Number(env.TERMINAL_SIDECAR_PORT ?? 3001),
    secret,
    workers: new Workers(env.OWNSHELL_RUNTIME_DIR ?? join('/run/ownshell', INSTANCE)),
});

process.on('SIGTERM', () => process.exit(0));
