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
    private const FOLDER = ['required', 'string', 'max:4096', 'starts_with:/'];

    private const AGENT = ['nullable', 'in:none,claude'];

    public function __construct(private Environments $environments, private Projects $projects) {}

    public function index(): Response
    {
        return Inertia::render('environments', [
            'environments' => fn () => $this->environments->all()->map(fn (Environment $environment) => [
                ...$environment->only('id', 'name', 'folder', 'agent'),
                'projects' => $this->projects->names($environment),
                'sharesFolder' => $this->environments->sharesFolder($environment),
            ]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:50', Rule::unique(Environment::class)],
            'folder' => self::FOLDER,
            'agent' => self::AGENT,
        ]);

        return $this->attempt('folder', 'Environment created.', fn () => $this->environments->create($data['name'], $data['folder'], $this->agent($data)));
    }

    public function update(Request $request, Environment $environment): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:50', Rule::unique(Environment::class)->ignore($environment)],
            'folder' => self::FOLDER,
            'agent' => self::AGENT,
        ]);
        $agent = array_key_exists('agent', $data) ? $this->agent($data) : $environment->agent;

        return $this->attempt('folder', 'Environment saved.', fn () => $this->environments->update($environment, $data['name'], $data['folder'], $agent));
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
