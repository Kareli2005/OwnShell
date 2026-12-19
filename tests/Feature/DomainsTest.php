<?php

use App\Models\Environment;
use App\Models\User;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['ownshell.terminal.signing_secret' => str_repeat('s', 32)]);
    Environment::query()->whereKey(1)->update(['folder' => '/srv/work']);
    fakeAgent([
        'projects.list' => [['name' => 'shop', 'isRepository' => false, 'modifiedAt' => 1]],
        'sites.list' => ['available' => true, 'sites' => []],
        'sites.save' => ['domain' => 'shop.example.com'],
    ]);
    $this->actingAs(User::factory()->create());
    $this->site = ['domain' => ' Shop.Example.com ', 'port' => 3000, 'tls' => 'http', 'email' => ''];
});

test('the domains of a project are asked for by its folder', function () {
    $this->getJson(route('domains.index', [1, 'shop']))->assertOk()->assertJsonPath('result.available', true);

    Http::assertSent(fn ($request) => $request['method'] === 'sites.list' && $request['params']['path'] === '/srv/work/shop');
});

test('a domain is saved for the project folder', function () {
    $this->putJson(route('domains.update', [1, 'shop']), $this->site)->assertOk();

    Http::assertSent(fn ($request) => $request['method'] === 'sites.save'
        && $request['params']['domain'] === 'shop.example.com'
        && $request['params']['path'] === '/srv/work/shop'
        && $request['params']['port'] === 3000);
});

test('unsafe or incomplete settings are refused', function (array $change, string $field) {
    $this->putJson(route('domains.update', [1, 'shop']), [...$this->site, ...$change])->assertJsonValidationErrorFor($field);

    Http::assertNotSent(fn ($request) => $request['method'] === 'sites.save');
})->with([
    'bad domain' => [['domain' => 'a.com; }'], 'domain'],
    'privileged port' => [['port' => 80], 'port'],
    'unknown tls' => [['tls' => 'custom'], 'tls'],
    "Let's Encrypt without email" => [['tls' => 'letsencrypt'], 'email'],
]);

test('a domain can be removed', function () {
    $this->deleteJson(route('domains.destroy', [1, 'shop']), ['domain' => 'shop.example.com'])->assertOk();

    Http::assertSent(fn ($request) => $request['method'] === 'sites.remove' && $request['params']['domain'] === 'shop.example.com');
});

test('the domains of a missing project can not be touched', function () {
    $this->getJson(route('domains.index', [1, 'other']))->assertNotFound();
    $this->putJson(route('domains.update', [1, 'other']), $this->site)->assertNotFound();
});

test('an error of the server is shown on the domain', function () {
    $uid = auth()->user()->uid;
    Http::swap(new Factory);
    Http::fake(fn ($request) => match ($request['method']) {
        'account.get' => Http::response(['result' => ['uid' => $uid, 'gid' => $uid, 'admin' => true]]),
        'sites.save' => Http::response(['message' => 'Another project already uses this domain.'], 409),
        default => Http::response(['result' => [['name' => 'shop', 'isRepository' => false, 'modifiedAt' => 1]]]),
    });

    $this->putJson(route('domains.update', [1, 'shop']), $this->site)
        ->assertJsonValidationErrors(['domain' => 'Another project already uses this domain.']);
});
