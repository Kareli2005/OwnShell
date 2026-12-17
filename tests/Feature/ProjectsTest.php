<?php

use App\Models\User;
use Illuminate\Support\Facades\File;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->base = sys_get_temp_dir().'/ownshell-'.bin2hex(random_bytes(6));
    File::makeDirectory($this->base.'/beta/.git', recursive: true);
    File::makeDirectory($this->base.'/alpha');
    symlink(sys_get_temp_dir(), $this->base.'/escape');

    config(['ownshell.projects_root' => $this->base]);
});

afterEach(fn () => File::deleteDirectory($this->base));

test('guests are redirected to the login page', function () {
    $this->get(route('projects.index'))->assertRedirect(route('login'));
});

test('projects inside the root are listed without links', function () {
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

test('a missing root is reported', function () {
    config(['ownshell.projects_root' => null]);

    $this->actingAs(User::factory()->create())
        ->get(route('projects.index'))
        ->assertInertia(fn (Assert $page) => $page->has('projects', 0)->whereNot('error', null));
});
