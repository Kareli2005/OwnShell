<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\User;
use App\Services\ServerAgent;
use App\Services\SystemAuthenticator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class UserController extends Controller
{
    public function __construct(private ServerAgent $agent) {}

    /** The accounts of the server, whether each may sign in to OwnShell and whether it has started its worker. */
    public function index(Request $request): JsonResponse
    {
        try {
            $accounts = collect($this->accounts());
        } catch (AgentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        $allowed = User::query()->whereNotNull('uid')->pluck('uid', 'username');

        return response()->json(['result' => $accounts->map(fn (array $account) => [
            'name' => $account['name'],
            'uid' => $account['uid'],
            'sudo' => $account['admin'],
            'ready' => $account['ready'],
            'allowed' => $allowed->get($account['name']) === $account['uid'],
            'self' => $account['name'] === $request->user()->username,
        ])->values()]);
    }

    /** Let an account of the server sign in, or take its access away. Who is an admin is decided on the server. */
    public function update(Request $request, string $username): RedirectResponse
    {
        $data = $request->validate(['allowed' => ['required', 'boolean']]);

        if ($username === $request->user()->username) {
            throw ValidationException::withMessages(['user' => 'You can not change your own access.']);
        }

        $account = preg_match(SystemAuthenticator::USERNAME, $username)
            ? collect($this->accounts())->firstWhere('name', $username)
            : null;
        abort_if($account === null, 404, 'This account does not exist on the server.');

        $user = User::query()->where('username', $username)->first();

        if (! $data['allowed']) {
            if ($user) {
                DB::table('sessions')->where('user_id', $user->id)->delete();
                $user->delete();
            }

            return $this->saved("$username can no longer sign in.");
        }

        ($user ?? new User)->forceFill([
            'username' => $username,
            'name' => $user->name ?? $username,
            'email' => $user->email ?? $username.'@ownshell.local',
            'email_verified_at' => $user->email_verified_at ?? now(),
            'uid' => $account['uid'],
        ])->save();

        return $this->saved("$username can sign in.");
    }

    /** @return list<array{name: string, uid: int, admin: bool, ready: bool}> */
    private function accounts(): array
    {
        return $this->agent->call('users.list') ?? [];
    }

    private function saved(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
