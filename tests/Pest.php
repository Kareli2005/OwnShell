<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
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

/** @param  array<string, mixed>  $results */
function fakeAgent(array $results): void
{
    Http::fake(
        fn ($request) => Http::response(['result' => $results[$request['method']] ?? null]),
    );
}

/**
 * Fake the service on the server: accounts sign in with the given passwords, other methods answer from the results.
 *
 * @param  array<string, string>  $passwords
 * @param  array<string, mixed>  $results
 * @param  list<string>  $admins
 */
function fakeServer(array $passwords, array $results = [], array $admins = []): void
{
    Http::fake(function ($request) use ($passwords, $results, $admins) {
        if (! in_array($request['method'], ['auth.verify', 'auth.start'], true)) {
            return Http::response(['result' => $results[$request['method']] ?? null]);
        }

        $name = $request['params']['username'];

        if (($passwords[$name] ?? null) !== $request['params']['password']) {
            return Http::response(['message' => 'Wrong username or password.'], 403);
        }

        $uid = 2000 + (int) array_search($name, array_keys($passwords), true);

        return Http::response(['result' => ['uid' => $uid, 'gid' => $uid, 'admin' => in_array($name, $admins, true)]]);
    });
}
