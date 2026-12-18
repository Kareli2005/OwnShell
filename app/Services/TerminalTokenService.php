<?php

namespace App\Services;

use App\Models\User;
use RuntimeException;

class TerminalTokenService
{
    /** Create a token that opens a shell in one folder as a user of the server, optionally inside a container. */
    public function terminal(User $user, string $cwd, ?string $container): string
    {
        return $this->sign(['aud' => 'terminal', 'sub' => $user->id, 'user' => $user->username, 'cwd' => $cwd, 'container' => $container]);
    }

    /** Create a token that talks to the coding agent in one folder as a user of the server. */
    public function agent(User $user, string $cwd, ?string $container): string
    {
        return $this->sign(['aud' => 'agent', 'sub' => $user->id, 'user' => $user->username, 'cwd' => $cwd, 'container' => $container]);
    }

    /** Create a token for a request to the service on the server, made for a user when one is given. */
    public function request(?string $user = null): string
    {
        return $this->sign(['aud' => 'rpc', 'user' => $user]);
    }

    /** @param  array<string, mixed>  $claims */
    private function sign(array $claims): string
    {
        $payload = $this->encode(json_encode([...$claims, 'exp' => now()->getTimestamp() + 60], JSON_THROW_ON_ERROR));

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
