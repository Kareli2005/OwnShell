<?php

use App\Models\User;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);

    $this->owner = User::factory()->create(['username' => 'admin', 'uid' => 1000]);
    fakeServer(results: ['users.list' => [
        ['name' => 'admin', 'uid' => 1000, 'admin' => true, 'ready' => true],
        ['name' => 'ana', 'uid' => 1001, 'admin' => false, 'ready' => false],
    ]], admins: ['admin']);
});

test('admins see the accounts of the server and who may sign in', function () {
    $this->actingAs($this->owner)->getJson(route('users.index'))->assertOk()->assertJsonPath('result', [
        ['name' => 'admin', 'uid' => 1000, 'sudo' => true, 'ready' => true, 'allowed' => true, 'self' => true],
        ['name' => 'ana', 'uid' => 1001, 'sudo' => false, 'ready' => false, 'allowed' => false, 'self' => false],
    ]);
});

test('an account can be allowed and taken away again, and its sessions end', function () {
    $this->actingAs($this->owner);

    $this->put(route('users.update', 'ana'), ['allowed' => true])->assertSessionHasNoErrors();
    $ana = User::query()->where('username', 'ana')->first();
    expect($ana->uid)->toBe(1001);

    DB::table('sessions')->insert(['id' => 'x', 'user_id' => $ana->id, 'payload' => '', 'last_activity' => time()]);
    $this->put(route('users.update', 'ana'), ['allowed' => false])->assertSessionHasNoErrors();

    expect(User::query()->where('username', 'ana')->exists())->toBeFalse()
        ->and(DB::table('sessions')->where('user_id', $ana->id)->exists())->toBeFalse();
});

test('there is no way to make an admin in OwnShell', function () {
    $this->actingAs($this->owner);

    $this->put(route('users.update', 'ana'), ['allowed' => true, 'admin' => true])->assertSessionHasNoErrors();

    expect(User::query()->where('username', 'ana')->first()->getAttributes())->not->toHaveKey('is_admin');
    $this->actingAs(User::query()->where('username', 'ana')->first())->getJson(route('users.index'))->assertForbidden();
});

test('admins can not change their own access, and unknown accounts are refused', function () {
    $this->actingAs($this->owner);

    $this->put(route('users.update', 'admin'), ['allowed' => false])->assertSessionHasErrors('user');
    $this->put(route('users.update', 'nobody'), ['allowed' => true])->assertNotFound();
    $this->put(route('users.update', '../x'), ['allowed' => true])->assertNotFound();

    expect($this->owner->fresh())->not->toBeNull();
});

test('accounts that are not in the admin group can not manage users', function () {
    $this->actingAs(User::factory()->create(['username' => 'ana', 'uid' => 1001]));

    $this->getJson(route('users.index'))->assertForbidden();
    $this->put(route('users.update', 'ana'), ['allowed' => true])->assertForbidden();
});

test('requests to the service carry the signed-in account', function () {
    $this->actingAs($this->owner)->getJson(route('users.index'));

    Http::assertSent(function ($request) {
        [$payload] = explode('.', str_replace('Bearer ', '', $request->header('Authorization')[0]));

        return $request['method'] === 'users.list' && json_decode(base64_decode(strtr($payload, '-_', '+/')), true)['user'] === 'admin';
    });
});

test('a session ends when the account is gone from the server or became another one', function () {
    $this->actingAs($this->owner);
    Cache::flush();
    Http::swap(new Factory);
    Http::fake(['*' => Http::response(['result' => ['uid' => 9999, 'gid' => 9999, 'admin' => true]])]);

    $this->get(route('dashboard'))->assertRedirect(route('login'));
    $this->assertGuest();
});

test('admin rights follow the group of the server, within seconds', function () {
    $this->actingAs($this->owner)->getJson(route('users.index'))->assertOk();

    fakeServer(admins: []);
    Cache::flush();

    $this->getJson(route('users.index'))->assertForbidden();
});

test('admins without two-factor login reach nothing but their settings', function () {
    $this->actingAs(User::factory()->withoutTwoFactor()->create(['username' => 'boss', 'uid' => 1500]));
    fakeServer(admins: ['boss']);

    $this->get(route('dashboard'))->assertRedirect(route('settings'));
    $this->getJson(route('users.index'))->assertForbidden();
    $this->get(route('settings'))->assertOk()->assertInertia(fn ($page) => $page->where('needsTwoFactor', true)->where('admin', false));
});
