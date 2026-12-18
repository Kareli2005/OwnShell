<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    $this->owner = User::factory()->create(['username' => 'owner']);
    fakeServer(['owner' => '12345678']);
    $this->settings = [
        'current_password' => '12345678',
        'domain' => 'Shell.example.com',
        'direct' => true,
        'port' => 8080,
        'httpPort' => 80,
        'httpsPort' => 443,
        'tls' => 'self',
        'email' => '',
    ];
});

test('guests can not change the address', function () {
    $this->putJson(route('network.update'), $this->settings)->assertUnauthorized();
    Http::assertNothingSent();
});

test('the settings are handed to the service without the password', function () {
    $this->actingAs($this->owner)->putJson(route('network.update'), $this->settings)->assertOk();

    Http::assertSent(fn ($request) => $request['method'] === 'network.apply'
        && $request['params']['domain'] === 'shell.example.com'
        && ! isset($request['params']['current_password']));
});

test('the current password and a safe domain are needed', function (array $change, string $field) {
    $this->actingAs($this->owner)->putJson(route('network.update'), [...$this->settings, ...$change])
        ->assertJsonValidationErrorFor($field);
    Http::assertNotSent(fn ($request) => $request['method'] === 'network.apply');
})->with([
    'wrong password' => [['current_password' => 'wrong'], 'current_password'],
    'bad domain' => [['domain' => 'a.com; }'], 'domain'],
    'direct access off from elsewhere' => [['direct' => false], 'direct'],
]);

test('only admins can change the address', function () {
    $this->actingAs(User::factory()->member()->create())->getJson(route('network.show'))->assertForbidden();
    $this->putJson(route('network.update'), $this->settings)->assertForbidden();
});

test('direct access can be turned off from the domain itself', function () {
    $this->actingAs($this->owner)
        ->putJson('https://shell.example.com/api/settings/network', [...$this->settings, 'direct' => false])
        ->assertOk();
});
