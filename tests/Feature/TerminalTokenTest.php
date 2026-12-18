<?php

use App\Models\Environment;
use App\Models\User;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    Environment::query()->whereKey(1)->update(['folder' => '/srv/work']);
});

function agentWithDemo(): void
{
    fakeServer(results: ['projects.list' => [['name' => 'demo', 'isRepository' => false, 'modifiedAt' => 1]]]);
}

test('guests can not get a terminal token', function () {
    $this->postJson(route('terminal.token'), ['environment' => 1, 'project' => 'demo'])->assertUnauthorized();
});

test('the token is signed and bound to the folder and the account', function () {
    agentWithDemo();
    $this->actingAs(User::factory()->create(['username' => 'ana']));

    $token = $this->postJson(route('terminal.token'), ['environment' => 1, 'project' => 'demo'])->assertOk()->json('token');
    [$payload, $signature] = explode('.', $token);

    expect(base64_decode(strtr($signature, '-_', '+/')))->toBe(hash_hmac('sha256', $payload, str_repeat('s', 32), true))
        ->and(json_decode(base64_decode(strtr($payload, '-_', '+/')), true))
        ->toMatchArray(['aud' => 'terminal', 'cwd' => '/srv/work/demo', 'user' => 'ana'])
        ->not->toHaveKey('container');
});

test('unknown projects get no token', function () {
    agentWithDemo();
    $this->actingAs(User::factory()->create());

    $this->postJson(route('terminal.token'), ['environment' => 1, 'project' => '..'])->assertUnprocessable();
});
