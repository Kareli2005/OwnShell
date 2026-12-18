<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config([
        'ownshell.terminal.signing_secret' => str_repeat('s', 32),
    ]);

    $this->owner = User::factory()->create(['username' => 'admin', 'uid' => 2000]);
    fakeServer(['admin' => '12345678', 'ana' => 'x'], admins: ['admin']);
});

test('guests can not open the settings', function () {
    $this->get(route('settings'))->assertRedirect(route('login'));
});

test('everything is on one page', function () {
    $this->actingAs($this->owner)->get(route('settings'))->assertInertia(fn (Assert $page) => $page
        ->component('settings')
        ->where('account.username', 'admin')
        ->where('admin', true)
        ->where('features.0.enabled', true)
        ->has('access.ips'));
});

test('members see only their own settings', function () {
    $this->actingAs(User::factory()->create(['username' => 'ana', 'uid' => 2001]))->get(route('settings'))->assertInertia(fn (Assert $page) => $page
        ->where('admin', false)
        ->where('needsTwoFactor', false)
        ->where('features', [])
        ->where('access', null));

    $this->put(route('settings.features', 'terminal'), ['enabled' => false])->assertForbidden();
    $this->put(route('access.ips'), ['ips' => []])->assertForbidden();
    $this->get(route('environments.index'))->assertForbidden();
});

test('the name can be changed but not the username', function () {
    $this->actingAs($this->owner)
        ->patch(route('settings.account'), ['name' => 'Me', 'username' => 'boss'])
        ->assertSessionHasNoErrors();

    expect($this->owner->fresh())->name->toBe('Me')->username->toBe('admin');
});

test('resetting the accounts sets OwnShell up again with a new code', function () {
    $this->artisan('ownshell:reset-account --force')->expectsOutputToContain('Setup code:')->assertSuccessful();

    expect(User::count())->toBe(0);
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page->where('settingUp', true));
});

test('the password is confirmed with the password of the server account', function () {
    $this->actingAs($this->owner)
        ->post(route('password.confirm.store'), ['password' => 'wrong'])
        ->assertSessionHasErrors();

    $this->post(route('password.confirm.store'), ['password' => '12345678'])
        ->assertSessionHasNoErrors();
});

test('a disabled terminal gives no token', function () {
    $this->actingAs($this->owner);

    $this->put(route('settings.features', 'terminal'), ['enabled' => false])->assertSessionHasNoErrors();

    $this->postJson(route('terminal.token'), ['environment' => 1, 'project' => 'demo'])->assertForbidden();
});

test('unknown features are refused', function () {
    $this->actingAs($this->owner)
        ->put(route('settings.features', 'nope'), ['enabled' => true])
        ->assertNotFound();
});
