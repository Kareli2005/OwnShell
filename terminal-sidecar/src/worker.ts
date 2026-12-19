import { execFile } from 'node:child_process';
import { chmodSync, lstatSync, rmSync } from 'node:fs';
import { userInfo } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { AgentManager } from './agent.ts';
import { PasswordGate } from './password.ts';
import { PtyManager } from './ptyManager.ts';
import { createWorkerServer } from './server.ts';

const { OWNSHELL_RUNTIME_DIR = '', OWNSHELL_BROKER_USER = '' } = process.env;
const me = userInfo();

if (process.getuid?.() === 0) {
    throw new Error('A worker must not run as root.');
}

if (!OWNSHELL_RUNTIME_DIR || !/^[a-z_][a-z0-9_.-]{0,31}$/.test(OWNSHELL_BROKER_USER)) {
    throw new Error('Set OWNSHELL_RUNTIME_DIR and OWNSHELL_BROKER_USER.');
}

const socket = join(OWNSHELL_RUNTIME_DIR, `${me.username}.sock`);

try {
    const old = lstatSync(socket);

    if (old.isSocket() && old.uid === me.uid) {
        rmSync(socket);
    }
} catch {}

const shells = new PtyManager(process.env.SHELL || '/bin/bash');
const agents = new AgentManager();
const server = createWorkerServer(shells, agents, new PasswordGate(me.username));
const umask = process.umask(0o177);

server.listen(socket, async () => {
    process.umask(umask);

    try {
        chmodSync(socket, 0o600);

        if (OWNSHELL_BROKER_USER !== me.username) {
            await promisify(execFile)('setfacl', ['-m', `u:${OWNSHELL_BROKER_USER}:rw`, socket]);
        }
    } catch (error) {
        console.error(`The socket can not be opened to the OwnShell service: ${(error as Error).message}`);
        process.exit(1);
    }
});

process.on('SIGTERM', () => {
    shells.closeAll();
    agents.closeAll();
    rmSync(socket, { force: true });
    process.exit(0);
});
