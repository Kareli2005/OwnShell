<?php

namespace App\Services;

use App\Exceptions\AgentException;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SystemAuthenticator
{
    public const USERNAME = '/^[a-z_][a-z0-9_.-]{0,31}$/';

    private const WRONG = 'Wrong username or password.';

    public function __construct(private ServerAgent $agent) {}

    /** Sign in with an account of the server; the first admin of the server to sign in sets up OwnShell. */
    public function attempt(string $username, string $password): ?User
    {
        $username = Str::lower($username);

        if (! preg_match(self::USERNAME, $username) || $password === '') {
            return null;
        }

        if (! $this->settingUp()) {
            $user = User::query()->where('username', $username)->whereNotNull('uid')->first();

            return $user && $this->start($user->username, $password) ? $user : null;
        }

        $account = $this->ask('auth.verify', $username, $password);

        if (! $account || ! $account['admin']) {
            return null;
        }

        $user = Cache::lock('first-admin', 10)->block(5, function () use ($username, $account) {
            abort_unless($this->settingUp(), 403, 'OwnShell was set up meanwhile. Sign in again.');

            return DB::transaction(function () use ($username, $account) {
                $user = User::query()->where('username', $username)->first() ?? new User;
                User::query()->whereNull('uid')->whereKeyNot($user->getKey())->delete();

                $user->forceFill([
                    'username' => $username,
                    'name' => $user->name ?? $username,
                    'email' => $user->email ?? $username.'@ownshell.local',
                    'email_verified_at' => $user->email_verified_at ?? now(),
                    'uid' => $account['uid'],
                    'is_admin' => true,
                ])->save();

                return $user;
            });
        });

        return $this->start($username, $password) ? $user : null;
    }

    /** Whether the password of an account that already signed in is still right. */
    public function confirm(User $user, ?string $password): bool
    {
        return $password !== null && $password !== '' && $this->ask('auth.verify', $user->username, $password) !== null;
    }

    /** Whether nobody has signed in with an account of the server yet. */
    public function settingUp(): bool
    {
        return User::query()->whereNotNull('uid')->doesntExist();
    }

    private function start(string $username, string $password): bool
    {
        return $this->ask('auth.start', $username, $password) !== null;
    }

    /** @return array{uid: int, gid: int, admin: bool}|null */
    private function ask(string $method, string $username, string $password): ?array
    {
        try {
            return $this->agent->call($method, ['username' => $username, 'password' => $password]);
        } catch (AgentException $exception) {
            if ($exception->getMessage() === self::WRONG) {
                return null;
            }

            throw ValidationException::withMessages(['username' => $exception->getMessage()]);
        }
    }
}
