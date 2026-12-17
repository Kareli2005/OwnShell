<?php

use App\Models\User;
use App\Services\OwnerAccount;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config([
        'ownshell.owner.username' => 'admin',
        'ownshell.owner.password_hash' => password_hash('password', PASSWORD_ARGON2ID),
        'ownshell.default_projects_root' => sys_get_temp_dir().'/ownshell-settings',
        'ownshell.terminal.signing_secret' => str_repeat('s', 32),
    ]);

    $this->owner = User::factory()->create(['username' => 'admin']);
});

test('guests can not open the settings', function () {
    $this->get(route('settings'))->assertRedirect(route('login'));
});

test('everything is on one page', function () {
    $this->actingAs($this->owner)->get(route('settings'))->assertInertia(fn (Assert $page) => $page
        ->component('settings')
        ->where('account.username', 'admin')
        ->where('features.0.enabled', true)
        ->has('folder.path'));
});

test('the username and password can be changed and used to log in', function () {
    $this->actingAs($this->owner);

    $this->patch(route('settings.account'), ['name' => 'Me', 'username' => 'Boss', 'current_password' => 'password'])
        ->assertSessionHasNoErrors();
    $this->put(route('settings.password'), [
        'current_password' => 'password',
        'password' => 'A-new-long-passw0rd!',
        'password_confirmation' => 'A-new-long-passw0rd!',
    ])->assertSessionHasNoErrors();

    $this->post(route('logout'));
    $this->post(route('login.store'), ['username' => 'boss', 'password' => 'A-new-long-passw0rd!']);

    $this->assertAuthenticatedAs($this->owner->fresh());
    expect(User::count())->toBe(1);
});

test('account changes need the current password', function () {
    $this->actingAs($this->owner)
        ->patch(route('settings.account'), ['name' => 'Me', 'username' => 'boss', 'current_password' => 'wrong'])
        ->assertSessionHasErrors('current_password');

    expect(app(OwnerAccount::class)->username())->toBe('admin');
});

test('the reset command returns to the environment credentials', function () {
    app(OwnerAccount::class)->changePassword('something-else');

    $this->artisan('ownshell:reset-account')->assertSuccessful();

    expect(app(OwnerAccount::class)->verify('password'))->toBeTrue();
});

test('the password can be confirmed with the owner password', function () {
    $this->actingAs($this->owner)
        ->post(route('password.confirm.store'), ['password' => 'password'])
        ->assertSessionHasNoErrors();
});

test('a disabled terminal gives no token', function () {
    $this->actingAs($this->owner);

    $this->put(route('settings.features', 'terminal'), ['enabled' => false])->assertSessionHasNoErrors();

    $this->postJson(route('terminal.token'), ['project' => '.'])->assertForbidden();
});

test('unknown features are refused', function () {
    $this->actingAs($this->owner)
        ->put(route('settings.features', 'nope'), ['enabled' => true])
        ->assertNotFound();
});
