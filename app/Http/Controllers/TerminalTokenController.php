<?php

namespace App\Http\Controllers;

use App\Exceptions\PathNotAllowed;
use App\Services\Features;
use App\Services\PathGuard;
use App\Services\TerminalTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TerminalTokenController extends Controller
{
    public function store(Request $request, PathGuard $guard, TerminalTokenService $tokens, Features $features): JsonResponse
    {
        abort_unless($features->enabled('terminal'), 403, 'The terminal is disabled in the settings.');

        $project = $request->validate(['project' => ['required', 'string', 'max:255']])['project'];

        try {
            $cwd = $guard->resolve($project);
        } catch (PathNotAllowed $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        return response()->json(['token' => $tokens->issue((int) $request->user()->id, $cwd)]);
    }
}
