<?php

namespace App\Http\Controllers;

use App\Http\Requests\Settings\TwoFactorAuthenticationRequest;
use App\Services\AccessRules;
use App\Services\Features;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function show(TwoFactorAuthenticationRequest $request, Features $features, AccessRules $access): Response
    {
        $request->ensureStateIsValid();

        return Inertia::render('settings', [
            'account' => ['name' => $request->user()->name, 'username' => $request->user()->username],
            'features' => $features->all(),
            'twoFactor' => [
                'enabled' => $request->user()->hasEnabledTwoFactorAuthentication(),
                'passwordConfirmed' => time() - $request->session()->get('auth.password_confirmed_at', 0) < config('auth.password_timeout'),
            ],
            'access' => ['ips' => $access->ips(), 'currentIp' => $request->ip(), 'location' => $access->location()],
        ]);
    }

    public function updateAccount(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:50', 'regex:/^[A-Za-z0-9._-]+$/'],
            'current_password' => ['required', 'string', 'current_password'],
        ]);

        $request->user()->forceFill(['name' => $data['name'], 'username' => Str::lower($data['username'])])->save();

        return $this->saved('Account updated.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', Password::default(), 'confirmed'],
        ]);

        $request->user()->forceFill(['password' => $data['password'], 'remember_token' => Str::random(60)])->save();
        DB::table('sessions')
            ->where('user_id', $request->user()->id)
            ->where('id', '!=', $request->session()->getId())
            ->delete();

        return $this->saved('Password updated.');
    }

    public function updateFeature(Request $request, Features $features, string $feature): RedirectResponse
    {
        $features->set($feature, $request->validate(['enabled' => ['required', 'boolean']])['enabled']);

        return $this->saved('Saved.');
    }

    private function saved(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
