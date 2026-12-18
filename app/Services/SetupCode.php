<?php

namespace App\Services;

use App\Models\User;

class SetupCode
{
    private const KEY = 'setup_code';

    public function __construct(private Settings $settings) {}

    /** Make a new code, replacing any earlier one, and return it. It is shown once and only its hash is kept. */
    public function create(): string
    {
        $code = strtoupper(implode('-', str_split(bin2hex(random_bytes(10)), 5)));

        $this->settings->put(self::KEY, $this->hash($code));

        return $code;
    }

    public function matches(?string $code): bool
    {
        $saved = $this->settings->get(self::KEY);

        return $saved !== null && $code !== null && hash_equals($saved, $this->hash($code));
    }

    public function forget(): void
    {
        $this->settings->forget(self::KEY);
    }

    /** Whether nobody has signed in yet, so that the first admin of the server sets OwnShell up. */
    public function needed(): bool
    {
        return User::query()->whereNotNull('uid')->doesntExist();
    }

    private function hash(string $code): string
    {
        return hash('sha256', strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $code) ?? ''));
    }
}
