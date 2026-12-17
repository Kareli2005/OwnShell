<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;

class OwnerAuthenticator
{
    public function __construct(private OwnerAccount $owner) {}

    /** Return the owner account when the credentials match. */
    public function attempt(string $username, string $password): ?User
    {
        $owner = $this->owner->username();

        if ($owner === '' || ! hash_equals($owner, Str::lower($username)) || ! $this->owner->verify($password)) {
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
