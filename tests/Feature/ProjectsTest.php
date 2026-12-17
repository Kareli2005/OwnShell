<?php

use App\Models\User;
use App\Services\ProjectsFolder;
use Illuminate\Support\Facades\File;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->base = sys_get_temp_dir().'/ownshell-'.bin2hex(random_bytes(6));
    File::makeDirectory($this->base.'/beta/.git', recursive: true);
    File::makeDirectory($this->base.'/alpha');
    symlink(sys_get_temp_dir(), $this->base.'/escape');

    config(['ownshell.default_projects_root' => $this->base]);
});

afterEach(fn () => File::deleteDirectory($this->base));

test('guests are redirected to the login page', function () {
    $this->get(route('projects.index'))->assertRedirect(route('login'));
});

test('projects inside the root are listed without links', function () {
    app(ProjectsFolder::class)->select($this->base);

    $this->actingAs(User::factory()->create())
        ->get(route('projects.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('projects')
            ->has('projects', 2)
            ->where('projects.0.name', 'alpha')
            ->where('projects.1.isRepository', true),
        );
});

test('the owner has to choose a folder first', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('projects.index'))
        ->assertRedirect(route('projects.folder.edit'));
});

test('the chosen folder is saved', function () {
    $this->actingAs(User::factory()->create())
        ->put(route('projects.folder.update'), ['path' => $this->base.'/alpha'])
        ->assertRedirect(route('projects.index'));

    expect(app(ProjectsFolder::class)->selected())->toBe(realpath($this->base.'/alpha'));
});

test('folders outside the allowed ones are refused', function (string $path) {
    config(['ownshell.browse_root' => null]);

    $this->actingAs(User::factory()->create())
        ->put(route('projects.folder.update'), ['path' => str_replace('BASE', $this->base, $path)])
        ->assertSessionHasErrors('path');
})->with(['/etc', 'BASE/..', 'BASE/escape', 'BASE/missing']);

test('a project folder can be created', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('projects.store'), ['name' => 'gamma'])
        ->assertSessionHasNoErrors();

    expect(is_dir($this->base.'/gamma'))->toBeTrue();
});

test('project names can not leave the folder', function (string $name) {
    $this->actingAs(User::factory()->create())
        ->post(route('projects.store'), ['name' => $name])
        ->assertSessionHasErrors('name');
})->with(['..', '../out', 'a/b', '.hidden', 'alpha']);
