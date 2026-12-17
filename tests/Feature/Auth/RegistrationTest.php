<?php

use App\Models\User;

$account = ['username' => 'Me', 'password' => 'A-long-passw0rd!', 'password_confirmation' => 'A-long-passw0rd!'];

test('the first visit leads to registration', function () {
    $this->get(route('login'))->assertRedirect(route('register'));
    $this->get(route('register'))->assertOk();
});

test('the owner can register and log in again', function () use ($account) {
    $this->post(route('register.store'), $account)->assertRedirect(route('dashboard'));
    $this->assertAuthenticated();

    $this->post(route('logout'));
    $this->post(route('login.store'), ['username' => 'me', 'password' => $account['password']]);
    $this->assertAuthenticated();
});

test('registration closes once an account exists', function () use ($account) {
    User::factory()->create();

    $this->get(route('register'))->assertRedirect(route('login'));
    $this->post(route('register.store'), $account)->assertForbidden();

    expect(User::count())->toBe(1);
});
