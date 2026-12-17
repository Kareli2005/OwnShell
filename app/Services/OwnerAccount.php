<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;

class OwnerAccount
{
    public function __construct(private Settings $settings) {}

    /** The username saved in the app, falling back to the environment. */
    public function username(): string
    {
        return Str::lower($this->settings->get('owner_username') ?? (string) config('ownshell.owner.username'));
    }

    public function verify(string $password): bool
    {
        $hash = $this->settings->get('owner_password_hash') ?? (string) config('ownshell.owner.password_hash');

        return $hash !== '' && password_verify($password, $hash);
    }

    public function rename(User $user, string $username): void
    {
        $username = Str::lower($username);

        $this->settings->put('owner_username', $username);
        $user->forceFill(['username' => $username])->save();
    }

    public function changePassword(string $password): void
    {
        $this->settings->put('owner_password_hash', password_hash($password, PASSWORD_ARGON2ID));
    }

    /** Return to the credentials from the environment. */
    public function reset(): void
    {
        $this->settings->forget('owner_username', 'owner_password_hash');
    }
}
