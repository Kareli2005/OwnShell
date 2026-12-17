<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\Environments;
use App\Services\Features;
use App\Services\Projects;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EnvironmentController extends Controller
{
    private const FOLDER = ['string', 'max:4096', 'starts_with:/'];

    private const AGENT = ['nullable', 'in:none,claude'];

    public function __construct(private Environments $environments, private Projects $projects) {}

    public function index(): Response
    {
        return Inertia::render('environments', [
            'environments' => fn () => $this->environments->all()->map(function (array $environment) {
                $model = Environment::query()->findOrFail($environment['id']);

                return [
                    ...$environment,
                    'projects' => $this->projects->names($model),
                    'sharesFolder' => $this->environments->sharesFolder($model),
                ];
            }),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        if ($request->input('type') === 'server') {
            return $this->storeServer($request);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:50', Rule::unique(Environment::class)],
            'image' => ['required', 'string', 'max:255', 'regex:/^[a-z0-9][A-Za-z0-9._\/:@-]*$/'],
            'folder' => ['nullable', ...self::FOLDER],
            'agent' => self::AGENT,
        ]);

        return $this->attempt('folder', 'Creating the environment.', fn () => $this->environments->create($data['name'], $data['image'], $data['folder'] ?? null, $this->agent($data)));
    }

    private function storeServer(Request $request): RedirectResponse
    {
        abort_if(Environment::query()->where('type', 'server')->exists(), 403, 'This server is already listed.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:50', Rule::unique(Environment::class)],
            'folder' => ['required', ...self::FOLDER],
            'agent' => self::AGENT,
        ]);

        return $this->attempt('folder', 'This server was added.', fn () => $this->environments->createServer($data['name'], $data['folder'], $this->agent($data)));
    }

    public function update(Request $request, Environment $environment): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:50', Rule::unique(Environment::class)->ignore($environment)],
            'folder' => ['required', ...self::FOLDER],
            'agent' => self::AGENT,
        ]);
        $agent = array_key_exists('agent', $data) ? $this->agent($data) : $environment->agent;

        return $this->attempt('folder', 'Environment saved.', fn () => $this->environments->update($environment, $data['name'], $data['folder'], $agent));
    }

    public function bulk(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', 'in:start,stop'],
            'ids' => ['required', 'array', 'max:100'],
            'ids.*' => ['integer'],
        ]);

        $environments = Environment::query()->where('type', 'docker')->findMany($data['ids']);

        if ($environments->isEmpty()) {
            throw ValidationException::withMessages(['action' => 'Choose at least one Docker environment.']);
        }

        return $data['action'] === 'start'
            ? $this->attempt('action', 'Environments started.', fn () => $this->environments->start($environments))
            : $this->attempt('action', 'Environments stopped.', fn () => $this->environments->stop($environments));
    }

    public function destroy(Request $request, Environment $environment, Features $features): RedirectResponse
    {
        $features->confirmDeletion($request, $environment->name);

        return $this->attempt('delete', 'Environment deleted.', fn () => $this->environments->delete($environment));
    }

    /** @param  array<string, mixed>  $data */
    private function agent(array $data): ?string
    {
        return ($data['agent'] ?? null) === 'claude' ? 'claude' : null;
    }

    private function attempt(string $field, string $message, Closure $action): RedirectResponse
    {
        try {
            $action();
        } catch (AgentException $exception) {
            throw ValidationException::withMessages([$field => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
