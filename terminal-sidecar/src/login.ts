import { chmodSync, chownSync, rmSync } from 'node:fs';
import { LoginHelper, serveHelper } from './loginHelper.ts';

const { LOGIN_SOCKET = '', OWNER_UID = '', OWNSHELL_INSTANCE = '' } = process.env;

if (process.getuid?.() !== 0) {
    throw new Error('The login helper must run as root.');
}

if (!LOGIN_SOCKET || !/^\d+$/.test(OWNER_UID) || !/^[a-z0-9-]+$/.test(OWNSHELL_INSTANCE)) {
    throw new Error('Set LOGIN_SOCKET, OWNER_UID and OWNSHELL_INSTANCE.');
}

rmSync(LOGIN_SOCKET, { force: true });
process.umask(0o177);

const server = serveHelper(new LoginHelper({ instance: OWNSHELL_INSTANCE }));

server.listen(LOGIN_SOCKET, () => {
    chownSync(LOGIN_SOCKET, Number(OWNER_UID), 0);
    chmodSync(LOGIN_SOCKET, 0o600);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
