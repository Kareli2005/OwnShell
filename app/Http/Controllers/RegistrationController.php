<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationController extends Controller
{
    public function show(): Response|RedirectResponse
    {
        return User::query()->exists() ? to_route('login') : Inertia::render('auth/register');
    }

    /** Create the only account. Registration closes as soon as one exists. */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'username' => ['required', 'string', 'max:50', 'regex:/^[A-Za-z0-9._-]+$/'],
            'password' => ['required', 'string', Password::default(), 'confirmed'],
        ]);
        $username = Str::lower($data['username']);

        $user = Cache::lock('register-owner', 10)->block(5, function () use ($data, $username) {
            abort_if(User::query()->exists(), 403, 'An account already exists.');

            $user = new User;
            $user->forceFill([
                'username' => $username,
                'name' => $data['username'],
                'email' => $username.'@ownshell.local',
                'email_verified_at' => now(),
                'password' => $data['password'],
            ])->save();

            return $user;
        });

        Auth::login($user);
        $request->session()->regenerate();

        return to_route('dashboard');
    }
}
