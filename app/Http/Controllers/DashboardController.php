<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\ServerAgent;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(private ServerAgent $agent) {}

    public function __invoke(): Response
    {
        return Inertia::render('dashboard', [
            'system' => fn () => $this->system(),
            'projects' => Inertia::defer(fn () => $this->projects()),
        ]);
    }

    /** @return array{stats: mixed, error: ?string} */
    private function system(): array
    {
        try {
            return ['stats' => $this->agent->call('system.stats'), 'error' => null];
        } catch (AgentException $exception) {
            return ['stats' => null, 'error' => $exception->getMessage()];
        }
    }

    /** @return list<array{name: string, environment: string, bytes: int}> */
    private function projects(): array
    {
        $names = Environment::query()->orderBy('id')->pluck('name', 'folder');

        try {
            $usage = $this->agent->call('projects.usage', ['folders' => $names->keys()->all()]) ?? [];
        } catch (AgentException) {
            return [];
        }

        return collect($usage)
            ->map(fn (array $project) => ['name' => $project['name'], 'environment' => $names[$project['folder']], 'bytes' => $project['bytes']])
            ->sortByDesc('bytes')
            ->values()
            ->all();
    }
}
