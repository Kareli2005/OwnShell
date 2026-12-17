<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;

class OwnerAuthenticator
{
    /** Return the owner account when the credentials match the environment. */
    public function attempt(string $username, string $password): ?User
    {
        $owner = Str::lower((string) config('ownshell.owner.username'));
        $hash = (string) config('ownshell.owner.password_hash');

        if ($owner === '' || $hash === '') {
            return null;
        }

        if (! hash_equals($owner, Str::lower($username)) || ! password_verify($password, $hash)) {
            return null;
        }

        return $this->account($owner);
    }

    private function account(string $username): User
    {
        $user = User::query()->where('username', $username)->first();

        if ($user) {
            return $user;
        }

        $user = new User;

        $user->forceFill([
            'username' => $username,
            'name' => $username,
            'email' => $username.'@ownshell.local',
            'email_verified_at' => now(),
            'password' => Str::random(64),
        ])->save();

        return $user;
    }
}
