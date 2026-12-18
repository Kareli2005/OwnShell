<?php

use App\Models\Environment;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    Environment::query()->whereKey(1)->update(['folder' => '/srv/work']);
    fakeAgent([
        'projects.list' => [['name' => 'demo', 'isRepository' => false, 'modifiedAt' => 1]],
        'agent.status' => ['installed' => true],
        'containers.list' => [],
        'folders.prepare' => '/srv/work',
    ]);
    $this->actingAs(User::factory()->create());
});

test('the agent is offered only when configured', function () {
    $this->get(route('projects.show', [1, 'demo']))->assertInertia(fn (Assert $page) => $page->where('agentReady', false));
    $this->get(route('agent', [1, 'demo']))->assertNotFound();
    $this->postJson(route('agent.token', [1, 'demo']))->assertNotFound();

    Environment::query()->whereKey(1)->update(['agent' => 'claude']);

    $this->get(route('projects.show', [1, 'demo']))->assertRedirect(route('agent', [1, 'demo']));
    $this->get(route('projects.show', [1, 'demo', 'terminal' => 1]))->assertInertia(fn (Assert $page) => $page->where('agentReady', true));
    $this->get(route('agent', [1, 'demo']))->assertInertia(fn (Assert $page) => $page->component('agent')->where('path', '/srv/work/demo'));
});

test('a token is signed for the agent in the project folder', function () {
    Environment::query()->whereKey(1)->update(['agent' => 'claude']);

    $token = $this->postJson(route('agent.token', [1, 'demo']))->assertOk()->json('result');
    $claims = json_decode(base64_decode(strtr(explode('.', $token)[0], '-_', '+/')), true);

    expect($claims)->toMatchArray(['aud' => 'agent', 'cwd' => '/srv/work/demo', 'container' => null]);
});

test('the agent of an environment can be chosen', function () {
    $this->put(route('environments.update', 1), ['name' => 'This server', 'folder' => '/srv/work', 'agent' => 'claude'])->assertSessionHasNoErrors();
    expect(Environment::query()->find(1)->agent)->toBe('claude');

    $this->put(route('environments.update', 1), ['name' => 'This server', 'folder' => '/srv/work', 'agent' => 'none']);
    expect(Environment::query()->find(1)->agent)->toBeNull();

    $this->put(route('environments.update', 1), ['name' => 'This server', 'folder' => '/srv/work', 'agent' => 'other'])->assertSessionHasErrors('agent');
});
