import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LoginHelper } from '../src/loginHelper.ts';
import { canSignIn, type Identity } from '../src/users.ts';

const people: Record<string, Identity> = {
    ana: { name: 'ana', uid: 1001, gid: 1001, home: '/home/ana', shell: '/bin/bash' },
    root: { name: 'root', uid: 0, gid: 0, home: '/root', shell: '/bin/bash' },
    www: { name: 'www', uid: 33, gid: 33, home: '/var/www', shell: '/usr/sbin/nologin' },
    bot: { name: 'bot', uid: 1002, gid: 1002, home: '/home/bot', shell: '/usr/sbin/nologin' },
};

function helper() {
    const calls: string[][] = [];
    const login = new LoginHelper({
        instance: 'test',
        checkPassword: async (name, password) => password === `${name}-secret`,
        lookup: (name) => people[name] ?? null,
        isAdmin: (name) => name === 'ana',
        systemctl: async (...args) => void calls.push(args),
    });

    return { login, calls };
}

test('only people with a login shell can sign in', () => {
    assert.equal(canSignIn(people.ana), true);
    assert.equal(canSignIn(people.root), false);
    assert.equal(canSignIn(people.www), false);
    assert.equal(canSignIn(people.bot), false);
});

test('a right password is accepted and reports the admin rights', async () => {
    const { login } = helper();

    assert.deepEqual(await login.handle({ action: 'verify', username: 'ana', password: 'ana-secret' }), { uid: 1001, gid: 1001, admin: true });
});

test('root, service accounts and wrong passwords are refused', async () => {
    const { login } = helper();

    for (const [username, password] of [['root', 'root-secret'], ['www', 'www-secret'], ['ana', 'wrong'], ['ana', ''], ['nobody', 'x'], ['../x', 'x']]) {
        await assert.rejects(login.handle({ action: 'verify', username, password }), /Wrong/, username);
    }
});

test('a worker starts only after the right password', async () => {
    const { login, calls } = helper();

    await assert.rejects(login.handle({ action: 'start', username: 'ana', password: 'wrong' }));
    await assert.rejects(login.handle({ action: 'start', username: 'ana' }));
    assert.deepEqual(calls, []);

    await login.handle({ action: 'start', username: 'ana', password: 'ana-secret' });
    assert.deepEqual(calls, [['start', 'ownshell-worker-test@ana.socket']]);

    await login.handle({ action: 'stop', username: 'ana' });
    assert.deepEqual(calls[1], ['stop', 'ownshell-worker-test@ana.socket', 'ownshell-worker-test@ana.service']);
});

test('repeated failures lock the account for a while', async () => {
    const { login } = helper();

    for (let attempt = 0; attempt < 5; attempt++) {
        await assert.rejects(login.handle({ action: 'verify', username: 'ana', password: 'wrong' }), /Wrong/);
    }

    await assert.rejects(login.handle({ action: 'verify', username: 'ana', password: 'ana-secret' }), /Too many/);
});

test('unknown actions are refused', async () => {
    const { login } = helper();

    await assert.rejects(login.handle({ action: 'run' as 'verify', username: 'ana', password: 'ana-secret' }), /Unknown/);
});
