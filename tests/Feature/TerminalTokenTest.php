<?php

use App\Models\User;
use App\Services\TerminalTarget;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->base = sys_get_temp_dir().'/ownshell-'.bin2hex(random_bytes(6));
    File::makeDirectory($this->base.'/demo', recursive: true);

    config([
        'ownshell.default_projects_root' => $this->base,
        'ownshell.terminal.signing_secret' => str_repeat('s', 32),
    ]);
});

afterEach(fn () => File::deleteDirectory($this->base));

test('guests can not get a terminal token', function () {
    $this->postJson(route('terminal.token'), ['project' => 'demo'])->assertUnauthorized();
});

test('the token is signed and bound to the project folder', function () {
    $token = $this->actingAs(User::factory()->create())
        ->postJson(route('terminal.token'), ['project' => 'demo'])
        ->assertOk()
        ->json('token');

    [$payload, $signature] = explode('.', $token);
    $expected = hash_hmac('sha256', $payload, str_repeat('s', 32), true);
    $data = json_decode(base64_decode(strtr($payload, '-_', '+/')), true);

    expect(base64_decode(strtr($signature, '-_', '+/')))->toBe($expected)
        ->and($data['cwd'])->toBe(realpath($this->base.'/demo'))
        ->and($data['exp'])->toBeGreaterThan(time());
});

test('folders outside the root get no token', function () {
    $this->actingAs(User::factory()->create())
        ->postJson(route('terminal.token'), ['project' => '..'])
        ->assertUnprocessable();
});

test('the server terminal gets the folder as the server sees it', function () {
    app(TerminalTarget::class)->save('server', '/srv/work/');

    $response = $this->actingAs(User::factory()->create())
        ->postJson(route('terminal.token'), ['project' => 'demo'])
        ->assertOk()
        ->assertJsonPath('path', '/terminal/server/ws');

    $payload = explode('.', $response->json('token'))[0];

    expect(json_decode(base64_decode(strtr($payload, '-_', '+/')), true)['cwd'])->toBe('/srv/work/demo');
});

test('no terminal opens while the password is the default', function () {
    $this->actingAs(User::firstWhere('username', 'admin'))
        ->postJson(route('terminal.token'), ['project' => 'demo'])
        ->assertForbidden();
});
