<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class OwnerAuthenticator
{
    /** Return the account when the username and password match. */
    public function attempt(string $username, string $password): ?User
    {
        $user = User::query()->where('username', Str::lower($username))->first();

        return $user && Hash::check($password, $user->password) ? $user : null;
    }
}
