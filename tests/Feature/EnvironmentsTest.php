<?php

use App\Models\Environment;
use App\Models\User;
use App\Services\Settings;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    app(Settings::class)->put('feature_confirm_delete', '0');
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    $this->actingAs(User::factory()->create(['username' => 'admin']));
});

function folderEnvironment(string $name = 'Work', string $folder = '/srv/work'): Environment
{
    return Environment::query()->create(['name' => $name, 'folder' => $folder]);
}

test('a new install has one environment for the server', function () {
    fakeServer(results: ['projects.list' => []]);

    $this->get(route('environments.index'))->assertInertia(fn (Assert $page) => $page
        ->has('environments', 1)
        ->where('environments.0.name', 'This server')
        ->missing('environments.0.type'));
});

test('an environment is a folder that the signed-in account prepared', function () {
    fakeServer(results: ['folders.prepare' => '/home/me/work']);

    $this->post(route('environments.store'), ['name' => 'Work', 'folder' => '/home/me/work'])->assertSessionHasNoErrors();

    expect(Environment::firstWhere('name', 'Work')->folder)->toBe('/home/me/work');
    Http::assertSent(fn ($request) => $request['method'] === 'folders.prepare'
        && $request['params'] === ['folder' => '/home/me/work']
        && (json_decode(base64_decode(strtr(explode('.', str_replace('Bearer ', '', $request->header('Authorization')[0]))[0], '-_', '+/')), true)['user'] ?? null) === 'admin');
});

test('nothing is saved when the service refuses', function () {
    Http::swap(new Factory);
    Http::fake(function ($request) {
        return $request['method'] === 'account.get'
            ? Http::response(['result' => ['uid' => auth()->user()->uid, 'gid' => 1, 'admin' => true]])
            : Http::response(['message' => 'This folder can not be created or written to.'], 422);
    });

    $this->post(route('environments.store'), ['name' => 'Work', 'folder' => '/x'])->assertSessionHasErrors('folder');

    expect(Environment::count())->toBe(1);
});

test('folders must be full paths and names unique', function () {
    fakeServer(results: ['folders.prepare' => '/srv/work']);

    $this->post(route('environments.store'), ['name' => 'Work', 'folder' => 'relative'])->assertSessionHasErrors('folder');
    $this->post(route('environments.store'), ['name' => 'This server', 'folder' => '/srv/work'])->assertSessionHasErrors('name');
});

test('an environment can be renamed and moved', function () {
    $environment = folderEnvironment();
    fakeServer(results: ['folders.prepare' => '/srv/new']);

    $this->put(route('environments.update', $environment), ['name' => 'Renamed', 'folder' => '/srv/new'])->assertSessionHasNoErrors();

    expect($environment->fresh())->name->toBe('Renamed')->folder->toBe('/srv/new');
});

test('an environment can be deleted and its shells close', function () {
    fakeServer(results: ['folders.prepare' => '/srv/work']);

    $this->delete(route('environments.destroy', 1))->assertSessionHasNoErrors();

    Http::assertSent(fn ($request) => $request['method'] === 'shells.close');
    expect(Environment::count())->toBe(0);
});

test('server folders can be browsed', function () {
    fakeServer(results: ['folders.list' => ['path' => '/srv', 'folders' => ['work']]]);

    $this->getJson(route('folders.index', ['path' => '/srv']))->assertOk()->assertJsonPath('folders.0', 'work');
    $this->getJson(route('folders.index', ['path' => 'srv']))->assertUnprocessable();

    auth()->logout();
    $this->getJson(route('folders.index'))->assertUnauthorized();
});

test('deleting an environment erases its projects', function () {
    fakeServer(results: ['projects.list' => [['name' => 'demo']]]);
    $environment = folderEnvironment();

    $this->get(route('environments.index'))->assertInertia(fn (Assert $page) => $page->where('environments.1.projects', ['demo']));
    $this->delete(route('environments.destroy', $environment))->assertSessionHasNoErrors();

    Http::assertSent(fn ($request) => $request['method'] === 'projects.purge' && $request['params']['folder'] === '/srv/work');
});

test('a shared projects folder is not erased', function () {
    fakeServer();
    $environment = folderEnvironment();
    folderEnvironment('Twin');

    $this->delete(route('environments.destroy', $environment))->assertSessionHasNoErrors();

    Http::assertNotSent(fn ($request) => $request['method'] === 'projects.purge');
});
