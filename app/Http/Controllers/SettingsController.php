<?php

namespace App\Http\Controllers;

use App\Services\Features;
use App\Services\OwnerAccount;
use App\Services\ProjectsFolder;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function __construct(private OwnerAccount $account) {}

    public function show(Request $request, ProjectsFolder $folder, Features $features): Response
    {
        return Inertia::render('settings', [
            'account' => ['name' => $request->user()->name, 'username' => $this->account->username()],
            'folder' => [
                ...$folder->browse($request->string('path')->value()),
                'selected' => $folder->selected(),
            ],
            'features' => $features->all(),
        ]);
    }

    public function updateAccount(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:50', 'regex:/^[A-Za-z0-9._-]+$/'],
            'current_password' => ['required', 'string', $this->isCurrentPassword()],
        ]);

        $request->user()->forceFill(['name' => $data['name']]);

        if (Str::lower($data['username']) === $this->account->username()) {
            $request->user()->save();
        } else {
            $this->account->rename($request->user(), $data['username']);
        }

        return $this->saved('Account updated.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string', $this->isCurrentPassword()],
            'password' => ['required', 'string', Password::default(), 'confirmed'],
        ]);

        $this->account->changePassword($data['password']);

        $request->user()->forceFill(['remember_token' => Str::random(60)])->save();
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

    private function isCurrentPassword(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! $this->account->verify((string) $value)) {
                $fail(__('The password is incorrect.'));
            }
        };
    }

    private function saved(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
