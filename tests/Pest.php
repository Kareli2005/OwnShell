<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->beforeEach(fn () => fakeServer())
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function something()
{
    // ..
}

/**
 * Fake the service on the server. Accounts sign in with the given passwords; the accounts of signed-in users
 * stay valid and are admins unless a list of admins is given. Other methods answer from the results.
 *
 * @param  array<string, string>  $passwords
 * @param  array<string, mixed>  $results
 * @param  list<string>|null  $admins
 */
function fakeServer(array $passwords = [], array $results = [], ?array $admins = null): void
{
    Http::swap(new Factory);

    $uidOf = fn (string $name) => User::query()->where('username', $name)->value('uid')
        ?? 2000 + (int) array_search($name, array_keys($passwords), true);

    Http::fake(function ($request) use ($passwords, $results, $admins, $uidOf) {
        $name = $request['params']['username'] ?? null;
        $uid = $name ? $uidOf($name) : 0;
        $account = ['uid' => $uid, 'gid' => $uid, 'admin' => $admins === null || in_array($name, $admins, true)];

        return match ($request['method']) {
            'auth.verify' => ($passwords[$name] ?? null) === $request['params']['password']
                ? Http::response(['result' => $account])
                : Http::response(['message' => 'Wrong username or password.'], 403),
            'account.get' => Http::response(['result' => User::query()->where('username', $name)->exists() || isset($passwords[$name]) ? $account : null]),
            default => Http::response(['result' => $results[$request['method']] ?? null]),
        };
    });
}

/** @param  array<string, mixed>  $results */
function fakeAgent(array $results): void
{
    fakeServer([], $results);
}
