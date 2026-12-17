import { createHmac, timingSafeEqual } from 'node:crypto';

export type TokenClaims = { sub: number; cwd: string; exp: number };

/** Return the claims of a valid, unexpired token signed by Laravel. */
export function validateToken(token: string, secret: string): TokenClaims | null {
    const [payload, signature, extra] = token.split('.');

    if (!payload || !signature || extra !== undefined || secret.length < 32) {
        return null;
    }

    const expected = createHmac('sha256', secret).update(payload).digest();
    const given = Buffer.from(signature, 'base64url');

    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
        return null;
    }

    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as TokenClaims;

    return claims.exp > Date.now() / 1000 ? claims : null;
}
