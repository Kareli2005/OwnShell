<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\CodingAgent;
use App\Services\Environments;
use App\Services\Projects;
use App\Services\TerminalTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class AgentController extends Controller
{
    public function __construct(private Projects $projects, private CodingAgent $agent) {}

    public function show(Environment $environment, string $project): Response
    {
        $this->check($environment, $project);

        return Inertia::render('agent', [
            'projectName' => $project,
            'environment' => $environment->only('id', 'name'),
            'path' => $environment->path($project),
            'groups' => Inertia::defer(fn () => $this->projects->switcher()),
        ]);
    }

    public function sessions(Environment $environment, string $project): JsonResponse
    {
        $this->check($environment, $project);

        try {
            return response()->json(['result' => $this->agent->sessions($environment, $project)]);
        } catch (AgentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }
    }

    public function upload(Request $request, Environment $environment, string $project): JsonResponse
    {
        $this->check($environment, $project);

        $data = $request->validate([
            'chat' => ['required', 'uuid'],
            'name' => ['required', 'string', 'max:1000'],
            'data' => ['present', 'nullable', 'string', 'max:42000000'],
        ]);

        try {
            return response()->json(['result' => $this->agent->upload($environment, $project, $data['chat'], $data['name'], $data['data'] ?? '')]);
        } catch (AgentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }
    }

    public function image(Request $request, Environment $environment, string $project): HttpResponse
    {
        $this->check($environment, $project);

        $data = $request->validate(['chat' => ['required', 'uuid'], 'name' => ['required', 'string', 'max:255']]);

        try {
            $image = $this->agent->image($environment, $project, $data['chat'], $data['name']);
        } catch (AgentException) {
            abort(404);
        }

        return response((string) base64_decode($image['data']), 200, [
            'Content-Type' => $image['type'],
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=86400',
        ]);
    }

    public function file(Request $request, Environment $environment, string $project): HttpResponse
    {
        $this->check($environment, $project);

        $data = $request->validate(['chat' => ['required', 'uuid'], 'name' => ['required', 'string', 'max:255']]);

        try {
            $file = $this->agent->file($environment, $project, $data['chat'], $data['name']);
        } catch (AgentException) {
            abort(404);
        }

        return response((string) base64_decode($file['data']), 200, [
            'Content-Type' => 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=86400',
        ]);
    }

    public function token(Request $request, Environment $environment, string $project, Environments $environments, TerminalTokenService $tokens): JsonResponse
    {
        $this->check($environment, $project);

        try {
            abort_unless($environments->state($environment) === 'running', 409, 'This environment is not running. Start it on the Environments page.');
        } catch (AgentException $exception) {
            abort(503, $exception->getMessage());
        }

        return response()->json([
            'result' => $tokens->agent((int) $request->user()->id, $environment->path($project), $environment->container),
        ]);
    }

    private function check(Environment $environment, string $project): void
    {
        abort_if($environment->agent === null, 404);

        try {
            abort_unless($this->projects->exists($environment, $project), 404);
        } catch (AgentException $exception) {
            abort(503, $exception->getMessage());
        }
    }
}
