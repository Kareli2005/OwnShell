<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\CodingAgent;
use App\Services\Features;
use App\Services\Projects;
use Inertia\Inertia;
use Inertia\Response;

class IdeController extends Controller
{
    public function __invoke(Environment $environment, string $project, Projects $projects, Features $features, CodingAgent $agent): Response
    {
        try {
            abort_unless($projects->exists($environment, $project), 404);
        } catch (AgentException $exception) {
            abort(503, $exception->getMessage());
        }

        return Inertia::render('ide', [
            'projectName' => $project,
            'environment' => $environment->only('id', 'name'),
            'terminalEnabled' => $features->enabled('terminal'),
            'groups' => Inertia::defer(fn () => $projects->switcher()),
            'agentReady' => $agent->ready($environment),
        ]);
    }
}
