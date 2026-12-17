<?php

namespace App\Http\Controllers;

use App\Exceptions\PathNotAllowed;
use App\Models\User;
use App\Services\Features;
use App\Services\PathGuard;
use App\Services\TerminalTarget;
use App\Services\TerminalTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class TerminalTokenController extends Controller
{
    public function store(Request $request, PathGuard $guard, TerminalTokenService $tokens, Features $features, TerminalTarget $target): JsonResponse
    {
        abort_unless($features->enabled('terminal'), 403, 'The terminal is disabled in the settings.');
        abort_if(Hash::check(User::DEFAULT_PASSWORD, $request->user()->password), 403, 'Change the default password before using the terminal.');

        $project = $request->validate(['project' => ['required', 'string', 'max:255']])['project'];

        try {
            $cwd = $guard->resolve($project);
        } catch (PathNotAllowed $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        return response()->json([
            'token' => $tokens->issue((int) $request->user()->id, $target->directory($cwd)),
            'path' => $target->socketPath(),
        ]);
    }
}
