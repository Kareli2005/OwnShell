<?php

use App\Models\Environment;
use App\Models\User;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    Environment::query()->whereKey(1)->update(['folder' => '/srv/work']);
    $this->docker = Environment::query()->create([
        'name' => 'Node', 'type' => 'docker', 'image' => 'node:22', 'folder' => '/srv/node', 'container' => 'ownshell-env-node',
    ]);
});

function agentWithDemo(string $state = 'running'): void
{
    fakeAgent([
        'projects.list' => [['name' => 'demo', 'isRepository' => false, 'modifiedAt' => 1]],
        'containers.list' => ['ownshell-env-node' => ['state' => $state, 'detail' => '']],
    ]);
}

test('guests can not get a terminal token', function () {
    $this->postJson(route('terminal.token'), ['environment' => 1, 'project' => 'demo'])->assertUnauthorized();
});

test('the token is signed and bound to the folder and container', function () {
    agentWithDemo();
    $this->actingAs(User::factory()->create());

    $claims = function (int $environment): array {
        $token = $this->postJson(route('terminal.token'), ['environment' => $environment, 'project' => 'demo'])->assertOk()->json('token');
        [$payload, $signature] = explode('.', $token);

        expect(base64_decode(strtr($signature, '-_', '+/')))->toBe(hash_hmac('sha256', $payload, str_repeat('s', 32), true));

        return json_decode(base64_decode(strtr($payload, '-_', '+/')), true);
    };

    expect($claims(1))->toMatchArray(['aud' => 'terminal', 'cwd' => '/srv/work/demo', 'container' => null])
        ->and($claims($this->docker->id))->toMatchArray(['cwd' => '/projects/demo', 'container' => 'ownshell-env-node']);
});

test('unknown projects and stopped environments get no token', function () {
    agentWithDemo('exited');
    $this->actingAs(User::factory()->create());

    $this->postJson(route('terminal.token'), ['environment' => 1, 'project' => '..'])->assertUnprocessable();
    $this->postJson(route('terminal.token'), ['environment' => $this->docker->id, 'project' => 'demo'])->assertConflict();
});

test('no terminal opens while the password is the default', function () {
    $this->actingAs(User::firstWhere('username', 'admin'))
        ->postJson(route('terminal.token'), ['environment' => 1, 'project' => 'demo'])
        ->assertForbidden();
});
