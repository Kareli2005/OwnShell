<?php

use App\Models\Environment;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
});

test('guests are redirected to the login page', function () {
    $this->get(route('dashboard'))->assertRedirect(route('login'));
});

test('the dashboard shows the server and its projects by size', function () {
    fakeAgent([
        'system.stats' => ['hostname' => 'box'],
        'projects.usage' => [['folder' => '/srv/work', 'name' => 'small', 'bytes' => 1], ['folder' => '/srv/work', 'name' => 'big', 'bytes' => 9]],
    ]);
    Environment::query()->whereKey(1)->update(['folder' => '/srv/work']);

    $this->actingAs(User::factory()->create())
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('system.stats.hostname', 'box')
            ->loadDeferredProps(fn (Assert $reload) => $reload->where('projects.0.name', 'big')));
});

test('the docs page needs a login and renders for the owner', function () {
    $this->get(route('docs'))->assertRedirect(route('login'));

    $this->actingAs(User::factory()->create())
        ->get(route('docs'))
        ->assertInertia(fn (Assert $page) => $page->component('docs'));
});
