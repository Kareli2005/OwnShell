import { createHmac, timingSafeEqual } from 'node:crypto';

export type TokenClaims = { aud: 'terminal' | 'agent' | 'rpc'; sub: number; cwd: string; container?: string | null; user?: string; exp: number };

/** Return the claims of a valid, unexpired token that Laravel signed for this use. */
export function validateToken(token: string, secret: string, aud: TokenClaims['aud']): TokenClaims | null {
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

    return claims.aud === aud && claims.exp > Date.now() / 1000 ? claims : null;
}
