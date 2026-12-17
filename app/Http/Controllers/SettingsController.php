<?php

namespace App\Http\Controllers;

use App\Services\Features;
use App\Services\ProjectsFolder;
use App\Services\TerminalTarget;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function show(Request $request, ProjectsFolder $folder, Features $features, TerminalTarget $terminal): Response
    {
        return Inertia::render('settings', [
            'account' => ['name' => $request->user()->name, 'username' => $request->user()->username],
            'folder' => ['selected' => $folder->selected(), 'default' => $folder->default()],
            'features' => $features->all(),
            'terminal' => [
                'mode' => $terminal->mode(),
                'serverRoot' => $terminal->serverRoot(),
                'serverReachable' => $terminal->serverReachable(),
            ],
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

    public function updateTerminal(Request $request, TerminalTarget $terminal): RedirectResponse
    {
        $data = $request->validate([
            'mode' => ['required', 'in:container,server'],
            'server_root' => ['required_if:mode,server', 'nullable', 'string', 'max:4096', 'starts_with:/', 'not_regex:/\\.\\./'],
        ]);

        $terminal->save($data['mode'], $data['server_root'] ?? null);

        return $this->saved('Terminal settings saved.');
    }

    private function saved(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
