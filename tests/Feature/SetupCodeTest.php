<?php

use App\Models\User;
use App\Services\SetupCode;

test('a setup code is made only while nobody has signed in', function () {
    User::query()->delete();
    $this->artisan('ownshell:setup-code --if-needed')->expectsOutputToContain('Setup code:')->assertSuccessful();

    User::factory()->create();
    $this->artisan('ownshell:setup-code --if-needed')->doesntExpectOutputToContain('Setup code:')->assertSuccessful();
});

test('only the hash is kept and the dashes and case do not matter', function () {
    $code = app(SetupCode::class)->create();

    expect($code)->toMatch('/^[0-9A-F]{5}(-[0-9A-F]{5}){3}$/')
        ->and(DB::table('settings')->where('key', 'setup_code')->value('value'))->not->toContain(str_replace('-', '', $code))
        ->and(app(SetupCode::class)->matches(strtolower(str_replace('-', ' ', $code))))->toBeTrue()
        ->and(app(SetupCode::class)->matches('00000-00000-00000-00000'))->toBeFalse()
        ->and(app(SetupCode::class)->matches(null))->toBeFalse();
});
