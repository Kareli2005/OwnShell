<?php

use App\Models\Environment;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    Environment::query()->whereKey(1)->update(['folder' => '/srv/work']);
    fakeAgent(['projects.list' => [['name' => 'demo', 'isRepository' => false, 'modifiedAt' => 1]]]);
});

test('guests can not open the ide or its files', function () {
    $this->get(route('ide', [1, 'demo']))->assertRedirect(route('login'));
    $this->getJson(route('ide.files.index', [1, 'demo']))->assertUnauthorized();

    Http::assertNothingSent();
});

test('the ide opens for an existing project only', function () {
    $this->actingAs(User::factory()->create());

    $this->get(route('ide', [1, 'demo']))->assertInertia(fn (Assert $page) => $page->component('ide')->where('projectName', 'demo')->where('name', config('app.name')));
    $this->get(route('ide', [1, 'missing']))->assertNotFound();
});

test('a file is saved without its spaces being trimmed', function () {
    $this->actingAs(User::factory()->create())
        ->putJson(route('ide.files.update', [1, 'demo']), ['path' => 'a.py', 'content' => "  x\n\n", 'version' => 'v'])
        ->assertOk();

    Http::assertSent(fn ($request) => $request['params'] === ['folder' => '/srv/work', 'project' => 'demo', 'path' => 'a.py', 'content' => "  x\n\n", 'version' => 'v']);
});

test('deleting a file needs the typed confirmation', function () {
    $this->actingAs(User::factory()->create());

    $this->deleteJson(route('ide.files.destroy', [1, 'demo']), ['path' => 'src/a.js'])->assertUnprocessable();
    Http::assertNothingSent();

    $this->deleteJson(route('ide.files.destroy', [1, 'demo']), ['path' => 'src/a.js', 'confirmation' => 'delete-a.js'])->assertOk();
});

test('a file can be uploaded', function () {
    $this->actingAs(User::factory()->create())
        ->postJson(route('ide.files.upload', [1, 'demo']), ['path' => 'a.png', 'data' => 'AAEC'])
        ->assertOk();

    Http::assertSent(fn ($request) => $request['method'] === 'files.upload' && $request['params']['data'] === 'AAEC');
});
