<?php

use App\Models\User;
use PragmaRX\Google2FA\Google2FA;

test('an authenticator app can be set up and is asked for at login', function () {
    $user = User::factory()->withoutTwoFactor()->create(['username' => 'me', 'uid' => 2000]);
    fakeServer(['me' => 'secret-pass']);
    $this->actingAs($user);

    $this->post(route('two-factor.enable'))->assertRedirect(route('password.confirm'));
    $this->post(route('password.confirm.store'), ['password' => 'secret-pass'])->assertSessionHasNoErrors();
    $this->post(route('two-factor.enable'))->assertSessionHasNoErrors();

    $secret = decrypt($user->fresh()->two_factor_secret);
    $this->post(route('two-factor.confirm'), ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertSessionHasNoErrors();

    expect($user->fresh()->hasEnabledTwoFactorAuthentication())->toBeTrue();

    $this->post(route('logout'));
    $this->post(route('login.store'), ['username' => 'me', 'password' => 'secret-pass'])->assertRedirect(route('two-factor.login'));
    $this->assertGuest();
});
