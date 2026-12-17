import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { validateToken } from '../src/tokenValidator.ts';

const secret = 's'.repeat(32);

function sign(exp: number, key = secret): string {
    const payload = Buffer.from(JSON.stringify({ sub: 1, cwd: '/tmp', exp })).toString('base64url');

    return `${payload}.${createHmac('sha256', key).update(payload).digest('base64url')}`;
}

const later = Math.floor(Date.now() / 1000) + 60;

test('accepts a signed token', () => {
    assert.equal(validateToken(sign(later), secret)?.cwd, '/tmp');
});

test('refuses expired, forged and malformed tokens', () => {
    assert.equal(validateToken(sign(later - 120), secret), null);
    assert.equal(validateToken(sign(later, 'x'.repeat(32)), secret), null);
    assert.equal(validateToken('nonsense', secret), null);
});
