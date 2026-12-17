<?php

use App\Models\User;
use App\Services\AccessRules;

beforeEach(function () {
    $this->rules = app(AccessRules::class);
    $this->owner = User::factory()->create();
    $this->tbilisi = ['latitude' => 41.7151, 'longitude' => 44.8271, 'radius' => 5000];
});

test('other addresses are blocked, even from the login page', function () {
    $this->rules->saveIps(['203.0.113.0/24', '2001:db8::/32']);

    $this->get(route('login'))->assertForbidden();
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.9'])->get(route('login'))->assertOk();
    $this->withServerVariables(['REMOTE_ADDR' => '2001:db8::5'])->get(route('login'))->assertOk();
});

test('a forwarded header does not change the address', function () {
    $this->rules->saveIps(['203.0.113.9']);

    $this->withHeaders(['X-Forwarded-For' => '203.0.113.9', 'CF-Connecting-IP' => '203.0.113.9'])
        ->get(route('login'))->assertForbidden();
});

test('address rules are saved without locking the owner out', function () {
    $this->actingAs($this->owner);

    $this->put(route('access.ips'), ['ips' => '203.0.113.9'])->assertSessionHasErrors('ips');
    $this->put(route('access.ips'), ['ips' => '127.0.0.1 nonsense'])->assertSessionHasErrors('ips');
    $this->put(route('access.ips'), ['ips' => '127.0.0.1/0'])->assertSessionHasErrors('ips');
    expect($this->rules->ips())->toBe([]);

    $this->put(route('access.ips'), ['ips' => "127.0.0.1\n203.0.113.0/24"])->assertSessionHasNoErrors();
    expect($this->rules->ips())->toBe(['127.0.0.1', '203.0.113.0/24']);

    $this->put(route('access.ips'), ['ips' => ''])->assertSessionHasNoErrors();
    expect($this->rules->ips())->toBe([]);
});

test('the location is checked after login', function () {
    $this->rules->saveLocation($this->tbilisi);
    $this->actingAs($this->owner);

    $this->get(route('dashboard'))->assertRedirect(route('location.show'));
    $this->postJson(route('terminal.token'))->assertForbidden();

    $this->post(route('location.store'), ['latitude' => 42.2679, 'longitude' => 42.6946])->assertSessionHasErrors('latitude');
    $this->get(route('dashboard'))->assertRedirect(route('location.show'));

    $this->post(route('location.store'), ['latitude' => 41.72, 'longitude' => 44.83])->assertRedirect(route('dashboard'));
    $this->get(route('dashboard'))->assertOk();
});

test('a location rule needs the owner to be inside it', function () {
    $this->actingAs($this->owner);
    $inside = ['latitude' => 41.72, 'longitude' => 44.83];

    $this->put(route('access.location'), [...$this->tbilisi, 'enabled' => true, 'current' => ['latitude' => 0, 'longitude' => 0]])->assertSessionHasErrors('latitude');
    $this->put(route('access.location'), [...$this->tbilisi, 'enabled' => true])->assertSessionHasErrors('current.latitude');
    $this->put(route('access.location'), [...$this->tbilisi, 'enabled' => true, 'current' => $inside])->assertSessionHasNoErrors();
    $this->get(route('dashboard'))->assertOk();

    $this->put(route('access.location'), ['enabled' => false])->assertSessionHasNoErrors();
    expect($this->rules->location())->toBeNull();
});

test('the reset command removes the rules', function () {
    $this->rules->saveIps(['203.0.113.9']);

    $this->artisan('ownshell:reset-access')->assertSuccessful();

    $this->get(route('login'))->assertOk();
});
