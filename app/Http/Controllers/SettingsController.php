<?php

namespace App\Http\Controllers;

use App\Http\Requests\Settings\TwoFactorAuthenticationRequest;
use App\Services\AccessRules;
use App\Services\Features;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function show(TwoFactorAuthenticationRequest $request, Features $features, AccessRules $access): Response
    {
        $request->ensureStateIsValid();

        $admin = $request->user()->is_admin;

        return Inertia::render('settings', [
            'account' => ['name' => $request->user()->name, 'username' => $request->user()->username],
            'admin' => $admin,
            'features' => $admin ? $features->all() : [],
            'twoFactor' => [
                'enabled' => $request->user()->hasEnabledTwoFactorAuthentication(),
                'passwordConfirmed' => time() - $request->session()->get('auth.password_confirmed_at', 0) < config('auth.password_timeout'),
            ],
            'access' => $admin ? ['ips' => $access->ips(), 'currentIp' => $request->ip(), 'location' => $access->location()] : null,
        ]);
    }

    public function updateAccount(Request $request): RedirectResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:255']]);

        $request->user()->forceFill(['name' => $data['name']])->save();

        return $this->saved('Account updated.');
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
