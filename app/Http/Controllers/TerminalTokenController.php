<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\Environments;
use App\Services\Features;
use App\Services\Projects;
use App\Services\TerminalTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TerminalTokenController extends Controller
{
    public function store(Request $request, Projects $projects, Environments $environments, TerminalTokenService $tokens, Features $features): JsonResponse
    {
        abort_unless($features->enabled('terminal'), 403, 'The terminal is disabled in the settings.');

        $data = $request->validate([
            'environment' => ['required', 'integer'],
            'project' => ['required', 'string', 'max:255'],
        ]);
        $environment = Environment::query()->findOrFail($data['environment']);

        try {
            abort_unless($projects->exists($environment, $data['project']), 422, 'This project does not exist.');
            abort_unless($environments->state($environment) === 'running', 409, 'This environment is not running. Start it on the Environments page.');
        } catch (AgentException $exception) {
            abort(503, $exception->getMessage());
        }

        return response()->json([
            'token' => $tokens->terminal((int) $request->user()->id, $environment->path($data['project']), $environment->container),
        ]);
    }
}
