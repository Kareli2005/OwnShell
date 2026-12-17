<?php

namespace App\Services;

use RuntimeException;

class TerminalTokenService
{
    /** Create a short lived HMAC signed token for the terminal sidecar. */
    public function issue(int $userId, string $cwd, int $ttl = 60): string
    {
        $payload = $this->encode((string) json_encode([
            'sub' => $userId,
            'cwd' => $cwd,
            'exp' => now()->getTimestamp() + $ttl,
        ], JSON_THROW_ON_ERROR));

        return $payload.'.'.$this->encode(hash_hmac('sha256', $payload, $this->secret(), true));
    }

    private function secret(): string
    {
        $secret = (string) config('ownshell.terminal.signing_secret');

        if (strlen($secret) < 32) {
            throw new RuntimeException('TERMINAL_SIGNING_SECRET must be at least 32 characters.');
        }

        return $secret;
    }

    private function encode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
