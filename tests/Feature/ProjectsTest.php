<?php

use App\Models\Environment;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    Environment::query()->whereKey(1)->update(['folder' => '/srv/work']);
    fakeAgent(['projects.list' => [['name' => 'demo', 'isRepository' => true, 'modifiedAt' => 1]]]);
});

test('guests are redirected to the login page', function () {
    $this->get(route('projects.index'))->assertRedirect(route('login'));
});

test('projects are grouped by environment', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('projects.index'))
        ->assertInertia(fn (Assert $page) => $page->where('environments.0.projects.0.name', 'demo'));
});

test('a project is created in the chosen environment', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('projects.store'), ['name' => 'gamma', 'environment' => 1])
        ->assertSessionHasNoErrors();

    Http::assertSent(fn ($request) => $request['method'] === 'projects.create' && $request['params'] === ['folder' => '/srv/work', 'name' => 'gamma']);
});

test('an environment has to be chosen', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('projects.store'), ['name' => 'gamma'])
        ->assertSessionHasErrors('environment');
});

test('project names can not leave the folder', function (string $name) {
    $this->actingAs(User::factory()->create())
        ->post(route('projects.store'), ['name' => $name, 'environment' => 1])
        ->assertSessionHasErrors('name');
})->with(['..', '../out', 'a/b', '.hidden']);

test('only existing projects can be opened', function () {
    $this->actingAs(User::factory()->create());

    $this->get(route('projects.show', [1, 'demo']))->assertRedirect(route('ide', [1, 'demo']));
    $this->get(route('projects.show', [1, 'missing']))->assertNotFound();
});

test('a project can be deleted', function () {
    $this->actingAs(User::factory()->create())
        ->delete(route('projects.destroy', [1, 'demo']), ['confirmation' => 'delete-demo'])
        ->assertRedirect(route('projects.index'));

    Http::assertSent(fn ($request) => $request['method'] === 'projects.delete'
        && $request['params'] === ['folder' => '/srv/work', 'name' => 'demo']);
});

test('guests can not delete projects', function () {
    $this->delete(route('projects.destroy', [1, 'demo']))->assertRedirect(route('login'));

    Http::assertNotSent(fn ($request) => ! in_array($request['method'], ['account.get'], true));
});

test('a project can be renamed', function () {
    $this->actingAs(User::factory()->create())
        ->put(route('projects.update', [1, 'demo']), ['name' => 'renamed'])
        ->assertRedirect(route('projects.index'));

    Http::assertSent(fn ($request) => $request['method'] === 'projects.rename'
        && $request['params'] === ['folder' => '/srv/work', 'name' => 'demo', 'to' => 'renamed']);
});

test('a project can not be renamed out of its folder', function () {
    $this->actingAs(User::factory()->create())
        ->put(route('projects.update', [1, 'demo']), ['name' => '../out'])
        ->assertSessionHasErrors('name');

    Http::assertNotSent(fn ($request) => ! in_array($request['method'], ['account.get'], true));
});

test('deleting needs the typed confirmation unless it is turned off', function () {
    $this->actingAs(User::factory()->create());

    $this->delete(route('projects.destroy', [1, 'demo']))->assertSessionHasErrors('confirmation');
    $this->delete(route('projects.destroy', [1, 'demo']), ['confirmation' => 'demo'])->assertSessionHasErrors('confirmation');
    Http::assertNotSent(fn ($request) => ! in_array($request['method'], ['account.get'], true));

    $this->put(route('settings.features', 'confirm_delete'), ['enabled' => false]);
    $this->delete(route('projects.destroy', [1, 'demo']))->assertSessionHasNoErrors();
});

test('a project holding another environment can not be deleted', function () {
    Environment::query()->create(['name' => 'Inside', 'folder' => '/srv/work/demo/sub']);

    $this->actingAs(User::factory()->create())
        ->delete(route('projects.destroy', [1, 'demo']), ['confirmation' => 'delete-demo'])
        ->assertSessionHasErrors('delete');

    Http::assertNotSent(fn ($request) => ! in_array($request['method'], ['account.get'], true));
});
