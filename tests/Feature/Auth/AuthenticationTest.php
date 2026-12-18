<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->owner = User::factory()->create(['username' => 'admin']);
    fakeServer(['admin' => '12345678', 'guest' => 'guest-pass', 'ana' => 'ana-pass'], admins: ['admin', 'ana']);
});

test('login screen can be rendered', function () {
    $this->get(route('login'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('auth/login')
        ->where('settingUp', false));
});

test('users sign in with their account on the server and their worker is started', function () {
    $response = $this->post(route('login.store'), [
        'username' => 'Admin',
        'password' => '12345678',
    ]);

    $this->assertAuthenticatedAs($this->owner);
    $response->assertRedirect(route('dashboard', absolute: false));
    Http::assertSent(fn ($request) => $request['method'] === 'auth.start' && $request['params']['username'] === 'admin');
});

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = $this->owner;
    $user->forceFill(User::factory()->withTwoFactor()->raw(['username' => 'admin', 'uid' => $user->uid]))->save();

    $response = $this->post(route('login'), [
        'username' => 'admin',
        'password' => '12345678',
    ]);

    $response->assertRedirect(route('two-factor.login'));
    $response->assertSessionHas('login.id', $user->id);
    $this->assertGuest();
});

test('users can not authenticate with invalid password', function () {
    $this->post(route('login.store'), [
        'username' => 'admin',
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('accounts of the server that an admin did not allow can not sign in', function () {
    $this->post(route('login.store'), ['username' => 'guest', 'password' => 'guest-pass']);

    $this->assertGuest();
    Http::assertNothingSent();
});

test('users can logout', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('home'));

    $this->assertGuest();
});

test('users are rate limited', function () {
    RateLimiter::increment(md5('login'.implode('|', ['admin', '127.0.0.1'])), amount: 5);

    $response = $this->post(route('login.store'), [
        'username' => 'admin',
        'password' => 'wrong-password',
    ]);

    $response->assertTooManyRequests();
});

test('an email address can not be used to log in', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'username' => $user->email,
        'password' => '12345678',
    ]);

    $this->assertGuest();
});

test('the first admin of the server to sign in sets up OwnShell', function () {
    User::query()->delete();
    User::factory()->create(['username' => 'old', 'uid' => null]);

    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page->where('settingUp', true));

    $this->post(route('login.store'), ['username' => 'ana', 'password' => 'ana-pass']);

    $this->assertAuthenticated();
    expect(User::query()->pluck('username')->all())->toBe(['ana'])
        ->and(User::query()->first()->is_admin)->toBeTrue();
});

test('an account outside the sudo group can not set up OwnShell', function () {
    User::query()->delete();

    $this->post(route('login.store'), ['username' => 'guest', 'password' => 'guest-pass']);

    $this->assertGuest();
    expect(User::count())->toBe(0);
    Http::assertNotSent(fn ($request) => $request['method'] === 'auth.start');
});
