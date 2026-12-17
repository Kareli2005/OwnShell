<?php

use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;

beforeEach(function () {
    config([
        'ownshell.owner.username' => 'admin',
        'ownshell.owner.password_hash' => password_hash('password', PASSWORD_ARGON2ID),
    ]);
});

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('users can authenticate using the login screen', function () {
    $response = $this->post(route('login.store'), [
        'username' => 'admin',
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = User::factory()->withTwoFactor()->create(['username' => 'admin']);

    $response = $this->post(route('login'), [
        'username' => 'admin',
        'password' => 'password',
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

test('other accounts in the database can not log in', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'username' => $user->email,
        'password' => 'password',
    ]);

    $this->assertGuest();
});

test('registration is not available', function () {
    $this->get('/register')->assertNotFound();
});
