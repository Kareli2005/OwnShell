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

    public function __construct(private ServerAgent $agent, private SetupCode $setup) {}

    /**
     * Sign in with an account of the server. Only accounts that an admin allowed get in; the first sign-in
     * of an admin of the server, with the setup code, sets OwnShell up. A failure always takes the same time.
     */
    public function attempt(string $username, string $password, ?string $code = null): ?User
    {
        $started = microtime(true);
        $user = $this->check(Str::lower($username), $password, $code);

        if ($user === null) {
            $wait = (float) config('ownshell.auth.min_seconds') - (microtime(true) - $started);
            usleep((int) (max(0, $wait) * 1_000_000));
        }

        return $user;
    }

    /** Whether the password of an account that is signed in is still right. */
    public function confirm(User $user, ?string $password): bool
    {
        $account = $password === null || $password === '' ? null : $this->verify($user->username, $password);

        return $account !== null && $account['uid'] === $user->uid;
    }

    private function check(string $username, string $password, ?string $code): ?User
    {
        if (! preg_match(self::USERNAME, $username) || $password === '') {
            return null;
        }

        $settingUp = $this->setup->needed();
        $user = User::query()->where('username', $username)->whereNotNull('uid')->first();

        if (($settingUp && ! $this->setup->matches($code)) || (! $settingUp && ! $user)) {
            return null;
        }

        $account = $this->verify($username, $password);

        if ($account === null) {
            return null;
        }

        if (! $settingUp) {
            return $account['uid'] === $user->uid ? $user : null;
        }

        return $account['admin'] ? $this->createFirstAdmin($username, $account['uid']) : null;
    }

    private function createFirstAdmin(string $username, int $uid): ?User
    {
        return Cache::lock('first-admin', 10)->block(5, function () use ($username, $uid) {
            if (! $this->setup->needed()) {
                return null;
            }

            return DB::transaction(function () use ($username, $uid) {
                $user = User::query()->where('username', $username)->first() ?? new User;
                User::query()->whereNull('uid')->whereKeyNot($user->getKey())->delete();

                $user->forceFill([
                    'username' => $username,
                    'name' => $user->name ?? $username,
                    'email' => $user->email ?? $username.'@ownshell.local',
                    'email_verified_at' => $user->email_verified_at ?? now(),
                    'uid' => $uid,
                ])->save();
                $this->setup->forget();

                return $user;
            });
        });
    }

    /** @return array{uid: int, gid: int, admin: bool}|null */
    private function verify(string $username, string $password): ?array
    {
        try {
            return $this->agent->call('auth.verify', ['username' => $username, 'password' => $password]);
        } catch (AgentException $exception) {
            if ($exception->getMessage() === self::WRONG) {
                return null;
            }

            throw ValidationException::withMessages(['username' => $exception->getMessage()]);
        }
    }
}
