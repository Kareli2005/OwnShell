<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\Projects;
use App\Services\ServerAgent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** The domains on which the shared proxy serves the app of a project. */
class DomainController extends Controller
{
    private const DOMAIN = ['string', 'max:253', 'regex:/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$/'];

    public function __construct(private Projects $projects, private ServerAgent $agent) {}

    public function index(Environment $environment, string $project): JsonResponse
    {
        $this->check($environment, $project);

        try {
            return response()->json(['result' => $this->agent->call('sites.list', ['path' => $environment->path($project)])]);
        } catch (AgentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }
    }

    public function update(Request $request, Environment $environment, string $project): JsonResponse
    {
        $this->check($environment, $project);
        $request->merge([
            'domain' => Str::lower(trim((string) $request->input('domain'))),
            'previous' => $request->filled('previous') ? Str::lower((string) $request->input('previous')) : null,
        ]);

        $data = $request->validate([
            'domain' => ['required', ...self::DOMAIN],
            'previous' => ['nullable', ...self::DOMAIN],
            'port' => ['required', 'integer', 'between:1024,65535'],
            'tls' => ['required', Rule::in(['http', 'letsencrypt'])],
            'email' => ['nullable', 'required_if:tls,letsencrypt', 'email'],
        ]);

        return response()->json(['result' => $this->send('sites.save', [
            ...$data,
            'email' => $data['email'] ?? '',
            'path' => $environment->path($project),
        ])]);
    }

    public function destroy(Request $request, Environment $environment, string $project): JsonResponse
    {
        $this->check($environment, $project);
        $data = $request->validate(['domain' => ['required', ...self::DOMAIN]]);

        $this->send('sites.remove', $data);

        return response()->json(['result' => true]);
    }

    /** @param  array<string, mixed>  $params */
    private function send(string $method, array $params): mixed
    {
        try {
            return $this->agent->call($method, $params);
        } catch (AgentException $exception) {
            throw ValidationException::withMessages(['domain' => $exception->getMessage()]);
        }
    }

    private function check(Environment $environment, string $project): void
    {
        try {
            abort_unless($this->projects->exists($environment, $project), 404);
        } catch (AgentException $exception) {
            abort(503, $exception->getMessage());
        }
    }
}
