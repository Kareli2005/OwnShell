<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);

    $this->owner = User::factory()->create(['username' => 'admin', 'uid' => 1000]);
    fakeServer([], ['users.list' => [
        ['name' => 'admin', 'uid' => 1000, 'admin' => true],
        ['name' => 'ana', 'uid' => 1001, 'admin' => false],
    ]]);
});

test('admins see the accounts of the server and who may sign in', function () {
    $this->actingAs($this->owner)->getJson(route('users.index'))->assertOk()->assertJsonPath('result', [
        ['name' => 'admin', 'uid' => 1000, 'sudo' => true, 'allowed' => true, 'admin' => true, 'self' => true],
        ['name' => 'ana', 'uid' => 1001, 'sudo' => false, 'allowed' => false, 'admin' => false, 'self' => false],
    ]);
});

test('an account can be allowed, made an admin and taken away', function () {
    $this->actingAs($this->owner);

    $this->put(route('users.update', 'ana'), ['allowed' => true, 'admin' => false])->assertSessionHasNoErrors();
    expect(User::query()->where('username', 'ana')->first())->uid->toBe(1001)->is_admin->toBeFalse();

    $this->put(route('users.update', 'ana'), ['allowed' => true, 'admin' => true])->assertSessionHasNoErrors();
    expect(User::query()->where('username', 'ana')->first()->is_admin)->toBeTrue();

    $this->put(route('users.update', 'ana'), ['allowed' => false, 'admin' => false])->assertSessionHasNoErrors();
    expect(User::query()->where('username', 'ana')->exists())->toBeFalse();
    Http::assertSent(fn ($request) => $request['method'] === 'users.close' && $request['params']['username'] === 'ana');
});

test('admins can not change their own access, and unknown accounts are refused', function () {
    $this->actingAs($this->owner);

    $this->put(route('users.update', 'admin'), ['allowed' => false, 'admin' => false])->assertSessionHasErrors('user');
    $this->put(route('users.update', 'nobody'), ['allowed' => true, 'admin' => false])->assertNotFound();
    $this->put(route('users.update', '../x'), ['allowed' => true, 'admin' => false])->assertNotFound();

    expect($this->owner->fresh()->is_admin)->toBeTrue();
});

test('members can not manage users', function () {
    $this->actingAs(User::factory()->member()->create());

    $this->getJson(route('users.index'))->assertForbidden();
    $this->put(route('users.update', 'ana'), ['allowed' => true, 'admin' => true])->assertForbidden();
});

test('requests to the service carry the signed-in user', function () {
    $this->actingAs($this->owner)->getJson(route('users.index'));

    Http::assertSent(function ($request) {
        [$payload] = explode('.', str_replace('Bearer ', '', $request->header('Authorization')[0]));

        return json_decode(base64_decode(strtr($payload, '-_', '+/')), true)['user'] === 'admin';
    });
});
