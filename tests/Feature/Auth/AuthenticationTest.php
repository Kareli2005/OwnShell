<?php

use App\Models\User;
use App\Services\SetupCode;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->owner = User::factory()->withoutTwoFactor()->create(['username' => 'admin', 'uid' => 2000]);
    fakeServer(['admin' => '12345678', 'guest' => 'guest-pass', 'ana' => 'ana-pass'], admins: ['admin', 'ana']);
});

test('login screen can be rendered', function () {
    $this->get(route('login'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('auth/login')
        ->where('settingUp', false));
});

test('users sign in with their account on the server', function () {
    $response = $this->post(route('login.store'), [
        'username' => 'Admin',
        'password' => '12345678',
        'remember' => 'on',
    ]);

    $this->assertAuthenticatedAs($this->owner);
    $response->assertRedirect(route('dashboard', absolute: false));
    expect(auth()->guard()->viaRemember())->toBeFalse();
    Http::assertSent(fn ($request) => $request['method'] === 'auth.verify' && $request['params']['username'] === 'admin');
});

test('the account must still be the same one on the server', function () {
    Http::swap(new Factory);
    Http::fake(['*' => Http::response(['result' => ['uid' => 4242, 'gid' => 4242, 'admin' => true]])]);

    $this->post(route('login.store'), ['username' => 'admin', 'password' => '12345678']);

    $this->assertGuest();
});

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = $this->owner;
    $user->forceFill(User::factory()->raw(['username' => 'admin', 'uid' => $user->uid]))->save();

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

test('the first admin of the server sets OwnShell up with the setup code', function () {
    User::query()->delete();
    User::factory()->create(['username' => 'old', 'uid' => null]);
    $code = app(SetupCode::class)->create();

    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page->where('settingUp', true));

    $this->post(route('login.store'), ['username' => 'ana', 'password' => 'ana-pass', 'setup_code' => strtolower($code)]);

    $this->assertAuthenticated();
    expect(User::query()->pluck('username')->all())->toBe(['ana'])
        ->and(app(SetupCode::class)->matches($code))->toBeFalse()
        ->and(app(SetupCode::class)->needed())->toBeFalse();
});

test('without the right setup code nobody sets OwnShell up', function (?string $code) {
    User::query()->delete();
    app(SetupCode::class)->create();

    $this->post(route('login.store'), ['username' => 'ana', 'password' => 'ana-pass', 'setup_code' => $code]);

    $this->assertGuest();
    expect(User::count())->toBe(0);
    Http::assertNotSent(fn ($request) => $request['method'] === 'auth.verify');
})->with([[null], ['AAAAA-BBBBB-CCCCC-DDDDD']]);

test('an account outside the sudo group can not set up OwnShell', function () {
    User::query()->delete();
    $code = app(SetupCode::class)->create();

    $this->post(route('login.store'), ['username' => 'guest', 'password' => 'guest-pass', 'setup_code' => $code]);

    $this->assertGuest();
    expect(User::count())->toBe(0);
});

test('a worker that is not running is reported to an allowed account', function () {
    Http::swap(new Factory);
    Http::fake(['*' => Http::response(['message' => 'Your OwnShell worker is not running on the server.'], 409)]);

    $this->post(route('login.store'), ['username' => 'admin', 'password' => '12345678'])->assertSessionHasErrors('username');

    $this->assertGuest();
});
