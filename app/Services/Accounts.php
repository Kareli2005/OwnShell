<?php

namespace App\Services;

use App\Exceptions\AgentException;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

class Accounts
{
    public function __construct(private ServerAgent $agent) {}

    /**
     * The account on the server behind a username, with its rights as they are there now.
     *
     * @return array{uid: int, gid: int, admin: bool}|null
     */
    public function of(string $username): ?array
    {
        $key = 'account.'.$username;
        $known = Cache::get($key);

        if ($known !== null) {
            return $known;
        }

        $account = $this->agent->call('account.get', ['username' => $username]);

        if ($account !== null) {
            Cache::put($key, $account, config('ownshell.auth.cache_seconds'));
        }

        return $account;
    }

    /** Whether the account still exists on the server and still is the same one. A service that does not answer does not end sessions. */
    public function valid(User $user): bool
    {
        try {
            return ($this->of($user->username)['uid'] ?? null) === $user->uid;
        } catch (AgentException) {
            return true;
        }
    }

    /** Whether the account is in the admin group of the server right now. */
    public function isAdmin(User $user): bool
    {
        try {
            $account = $this->of($user->username);

            return $account !== null && $account['uid'] === $user->uid && $account['admin'];
        } catch (AgentException) {
            return false;
        }
    }
}
