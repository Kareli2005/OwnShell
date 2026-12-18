import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PasswordGate } from '../src/password.ts';
import { accountOf, canSignIn, type Identity } from '../src/users.ts';

const person = (name: string, uid: number, shell = '/bin/bash'): Identity => ({ name, uid, gid: uid, home: `/home/${name}`, shell });

test('only people with a login shell can sign in', () => {
    assert.equal(canSignIn(person('ana', 1001)), true);
    assert.equal(canSignIn(person('root', 0)), false);
    assert.equal(canSignIn(person('www', 33, '/usr/sbin/nologin')), false);
    assert.equal(canSignIn(person('bot', 1002, '/usr/sbin/nologin')), false);
    assert.equal(canSignIn(person('nobody', 65534)), false);
    assert.equal(canSignIn(null), false);
});

test('names that are not account names find nothing', () => {
    for (const name of ['', '../etc', 'a b', 'UPPER', 'x'.repeat(40), '-flag']) {
        assert.equal(accountOf(name), null, name);
    }
});

test('the gate checks only its own account and asks for a real password', async () => {
    const seen: string[] = [];
    const gate = new PasswordGate('ana', async (name, password) => {
        seen.push(name);

        return password === 'right';
    });

    assert.equal(await gate.verify('right'), true);
    assert.equal(await gate.verify('wrong'), false);

    for (const value of ['', undefined, 5, 'x'.repeat(2000)]) {
        assert.equal(await gate.verify(value), false);
    }

    assert.deepEqual([...new Set(seen)], ['ana']);
    assert.equal(seen.length, 2);
});

test('admins are the members of the admin groups, even when some of the groups do not exist', async () => {
    const { adminMembers } = await import('../src/users.ts');
    const groups: Record<string, string> = { sudo: 'sudo:x:27:ubuntu,ana\n', admin: 'admin:x:110:\n' };
    const members = adminMembers((group) => groups[group] ?? '');

    assert.deepEqual([...members].sort(), ['#110', '#27', 'ana', 'ubuntu']);
    assert.deepEqual([...adminMembers(() => '')], []);
});
