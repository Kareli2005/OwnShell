<?php

use App\Models\Environment;
use App\Models\User;
use App\Services\Settings;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    app(Settings::class)->put('feature_confirm_delete', '0');
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    $this->actingAs(User::factory()->create());
});

function dockerEnvironment(string $name = 'Node'): Environment
{
    return Environment::query()->create([
        'name' => $name, 'type' => 'docker', 'image' => 'node:22', 'folder' => '/srv/node', 'container' => 'ownshell-env-'.strtolower($name),
    ]);
}

test('a new install has only the server environment', function () {
    fakeAgent(['containers.list' => []]);

    $this->get(route('environments.index'))->assertInertia(fn (Assert $page) => $page
        ->has('environments', 1)
        ->where('environments.0.type', 'server')
        ->where('environments.0.state', 'running'));
});

test('the status comes from docker', function () {
    dockerEnvironment();
    dockerEnvironment('Gone');
    fakeAgent(['containers.list' => ['ownshell-env-node' => ['state' => 'exited', 'detail' => '']]]);

    $this->get(route('environments.index'))->assertInertia(fn (Assert $page) => $page
        ->where('environments.1.state', 'exited')
        ->where('environments.2.state', 'missing'));
});

test('a stopped service is shown', function () {
    Http::fake(['*' => Http::failedConnection()]);

    $this->get(route('environments.index'))->assertInertia(fn (Assert $page) => $page
        ->where('environments.0.state', 'unreachable'));
});

test('a docker environment can be created', function () {
    fakeAgent(['folders.prepare' => '/home/me/ownshell/node']);

    $this->post(route('environments.store'), ['name' => 'Node', 'image' => 'node:22'])->assertSessionHasNoErrors();

    $environment = Environment::firstWhere('name', 'Node');

    expect($environment->folder)->toBe('/home/me/ownshell/node');
    Http::assertSent(fn ($request) => $request['method'] === 'containers.create' && $request['params']['name'] === $environment->container);
});

test('nothing is saved when the service refuses', function () {
    Http::fake(['*' => Http::response(['message' => 'No.'], 422)]);

    $this->post(route('environments.store'), ['name' => 'Node', 'image' => 'node:22', 'folder' => '/x'])->assertSessionHasErrors('folder');

    expect(Environment::count())->toBe(1);
});

test('images can not be options', function () {
    $this->post(route('environments.store'), ['name' => 'Node', 'image' => '--privileged'])->assertSessionHasErrors('image');
});

test('only a new folder replaces the container', function () {
    $environment = dockerEnvironment();
    fakeAgent(['folders.prepare' => '/srv/node']);

    $this->put(route('environments.update', $environment), ['name' => 'Renamed', 'folder' => '/srv/node'])->assertSessionHasNoErrors();

    expect($environment->fresh()->name)->toBe('Renamed');
    Http::assertNotSent(fn ($request) => $request['method'] === 'containers.remove');

    $environment->forceFill(['folder' => '/srv/old'])->save();
    $this->put(route('environments.update', $environment), ['name' => 'Renamed', 'folder' => '/srv/node']);

    Http::assertSent(fn ($request) => $request['method'] === 'containers.remove');
});

test('bulk actions skip the server and recreate missing containers', function () {
    dockerEnvironment();
    dockerEnvironment('Gone');
    fakeAgent(['containers.list' => ['ownshell-env-node' => ['state' => 'exited', 'detail' => '']]]);

    $this->post(route('environments.bulk'), ['action' => 'start', 'ids' => Environment::pluck('id')->all()])->assertSessionHasNoErrors();

    Http::assertSent(fn ($request) => $request['method'] === 'containers.start' && $request['params']['names'] === ['ownshell-env-node']);
    Http::assertSent(fn ($request) => $request['method'] === 'containers.create' && $request['params']['name'] === 'ownshell-env-gone');

    $this->post(route('environments.bulk'), ['action' => 'stop', 'ids' => [1]])->assertSessionHasErrors('action');
});

test('the server environment can be deleted and added back', function () {
    fakeAgent(['folders.prepare' => '/srv/work']);
    $add = ['type' => 'server', 'name' => 'This server', 'folder' => '/srv/work'];

    $this->post(route('environments.store'), [...$add, 'name' => 'Second'])->assertForbidden();
    $this->delete(route('environments.destroy', 1))->assertSessionHasNoErrors();

    Http::assertSent(fn ($request) => $request['method'] === 'shells.close');
    expect(Environment::count())->toBe(0);

    $this->post(route('environments.store'), $add)->assertSessionHasNoErrors();

    expect(Environment::sole()->type)->toBe('server');
});

test('server folders can be browsed', function () {
    fakeAgent(['folders.list' => ['path' => '/srv', 'folders' => ['work']]]);

    $this->getJson(route('folders.index', ['path' => '/srv']))->assertOk()->assertJsonPath('folders.0', 'work');
    $this->getJson(route('folders.index', ['path' => 'srv']))->assertUnprocessable();

    auth()->logout();
    $this->getJson(route('folders.index'))->assertUnauthorized();
});

test('deleting an environment erases its projects', function () {
    fakeAgent(['projects.list' => [['name' => 'demo']], 'containers.list' => []]);
    $environment = dockerEnvironment();

    $this->get(route('environments.index'))->assertInertia(fn (Assert $page) => $page->where('environments.1.projects', ['demo']));
    $this->delete(route('environments.destroy', $environment))->assertSessionHasNoErrors();

    Http::assertSent(fn ($request) => $request['method'] === 'projects.purge' && $request['params']['folder'] === '/srv/node');
});

test('a shared projects folder is not erased', function () {
    fakeAgent([]);
    $environment = dockerEnvironment();
    dockerEnvironment('Twin');

    $this->delete(route('environments.destroy', $environment))->assertSessionHasNoErrors();

    Http::assertNotSent(fn ($request) => $request['method'] === 'projects.purge');
});
