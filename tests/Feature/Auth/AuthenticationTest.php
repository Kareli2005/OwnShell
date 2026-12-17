<?php

use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->owner = User::factory()->create(['username' => 'admin', 'password' => '12345678']);
});

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('users can authenticate using the login screen', function () {
    $response = $this->post(route('login.store'), [
        'username' => 'admin',
        'password' => '12345678',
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

    $user = $this->owner;
    $user->forceFill(User::factory()->withTwoFactor()->raw(['username' => 'admin']))->save();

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

test('an email address can not be used to log in', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'username' => $user->email,
        'password' => 'password',
    ]);

    $this->assertGuest();
});
