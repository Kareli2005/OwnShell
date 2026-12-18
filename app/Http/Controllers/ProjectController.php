<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\CodingAgent;
use App\Services\Features;
use App\Services\Projects;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    public function __construct(private Projects $projects) {}

    public function index(): Response
    {
        return Inertia::render('projects', ['environments' => $this->projects->grouped()]);
    }

    public function show(Request $request, Environment $environment, string $project, Features $features, CodingAgent $agent): Response|RedirectResponse
    {
        try {
            abort_unless($this->projects->exists($environment, $project), 404);
        } catch (AgentException $exception) {
            abort(503, $exception->getMessage());
        }

        $ready = $agent->ready($environment);

        if ($ready && ! $request->boolean('terminal')) {
            return redirect()->route('agent', [$environment, $project]);
        }

        return Inertia::render('project', [
            'projectName' => $project,
            'environment' => $environment->only('id', 'name'),
            'path' => $environment->path($project),
            'terminalEnabled' => $features->enabled('terminal'),
            'agentReady' => $ready,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'environment' => ['required', 'integer', Rule::exists(Environment::class, 'id')],
            'name' => ['required', 'string', 'max:100', 'regex:'.Projects::NAME_PATTERN],
        ]);

        try {
            $this->projects->create(Environment::query()->findOrFail($data['environment']), $data['name']);
        } catch (AgentException $exception) {
            throw ValidationException::withMessages(['name' => $exception->getMessage()]);
        }

        return to_route('projects.index');
    }

    public function update(Request $request, Environment $environment, string $project): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', 'regex:'.Projects::NAME_PATTERN],
        ]);

        try {
            $this->projects->rename($environment, $project, $data['name']);
        } catch (AgentException $exception) {
            throw ValidationException::withMessages(['name' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Project saved.']);

        return to_route('projects.index');
    }

    public function destroy(Request $request, Environment $environment, string $project, Features $features): RedirectResponse
    {
        $features->confirmDeletion($request, $project);

        try {
            $this->projects->delete($environment, $project);
        } catch (AgentException $exception) {
            throw ValidationException::withMessages(['delete' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => "{$project} deleted."]);

        return to_route('projects.index');
    }
}
