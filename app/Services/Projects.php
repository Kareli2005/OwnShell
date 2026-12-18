<?php

namespace App\Services;

use App\Exceptions\AgentException;
use App\Models\Environment;
use Illuminate\Support\Arr;

class Projects
{
    public const NAME_PATTERN = '/^[A-Za-z0-9][A-Za-z0-9._-]*$/';

    public function __construct(private ServerAgent $agent) {}

    /** @return list<array<string, mixed>> */
    public function grouped(): array
    {
        return Environment::query()->orderBy('id')->get()->map(function (Environment $environment) {
            $group = [...$environment->only('id', 'name', 'folder'), 'projects' => [], 'error' => null];

            try {
                $group['projects'] = $this->in($environment);
            } catch (AgentException $exception) {
                $group['error'] = $exception->getMessage();
            }

            return $group;
        })->all();
    }

    /** @return list<array{id: int, name: string, projects: list<string>}> */
    public function switcher(): array
    {
        return Environment::query()->orderBy('id')->get()
            ->map(fn (Environment $environment) => [
                'id' => $environment->id,
                'name' => $environment->name,
                'projects' => $this->names($environment),
            ])
            ->filter(fn (array $group) => $group['projects'] !== [])
            ->values()
            ->all();
    }

    /** @return list<string> Empty when the folder can not be read. */
    public function names(Environment $environment): array
    {
        try {
            return Arr::pluck($this->in($environment), 'name');
        } catch (AgentException) {
            return [];
        }
    }

    public function exists(Environment $environment, string $name): bool
    {
        return in_array($name, Arr::pluck($this->in($environment), 'name'), true);
    }

    public function create(Environment $environment, string $name): void
    {
        $this->agent->call('projects.create', ['folder' => $environment->folder, 'name' => $name]);
    }

    /** Rename a project folder. Its open terminals close. */
    public function rename(Environment $environment, string $name, string $to): void
    {
        $this->agent->call('projects.rename', [
            'folder' => $environment->folder,
            'name' => $name,
            'to' => $to,
            'container' => $environment->container,
        ]);
    }

    /** Permanently erase a project folder. */
    public function delete(Environment $environment, string $name): void
    {
        $path = $environment->path($name);

        if (Environment::query()->pluck('folder')->contains(fn (string $folder) => $folder === $path || str_starts_with($folder, $path.'/'))) {
            throw new AgentException('This folder holds the projects of an environment. Change that environment first.');
        }

        $this->agent->call('projects.delete', [
            'folder' => $environment->folder,
            'name' => $name,
            'container' => $environment->container,
        ]);
    }

    /** @return list<array{name: string, isRepository: bool, modifiedAt: int}> */
    private function in(Environment $environment): array
    {
        return $this->agent->call('projects.list', ['folder' => $environment->folder]) ?? [];
    }
}
