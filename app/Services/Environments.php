<?php

namespace App\Services;

use App\Exceptions\AgentException;
use App\Models\Environment;
use Illuminate\Support\Collection;

class Environments
{
    public function __construct(private ServerAgent $agent) {}

    /** @return Collection<int, Environment> */
    public function all(): Collection
    {
        return Environment::query()->orderBy('id')->get();
    }

    public function create(string $name, string $folder, ?string $agent = null): Environment
    {
        return Environment::query()->create([
            'name' => $name,
            'agent' => $agent,
            'folder' => $this->agent->call('folders.prepare', ['folder' => $folder]),
        ]);
    }

    /** Rename an environment or move it to another folder. Project files stay where they are. */
    public function update(Environment $environment, string $name, string $folder, ?string $agent): void
    {
        $environment->fill(['name' => $name, 'agent' => $agent, 'folder' => $this->agent->call('folders.prepare', ['folder' => $folder])]);
        $environment->save();
    }

    /** Whether another environment uses the same projects folder. */
    public function sharesFolder(Environment $environment): bool
    {
        return Environment::query()->whereKeyNot($environment->getKey())->where('folder', $environment->folder)->exists();
    }

    /** Permanently delete an environment with its projects, unless their folder is shared. */
    public function delete(Environment $environment): void
    {
        if (! $this->sharesFolder($environment)) {
            if (Environment::query()->pluck('folder')->contains(fn (string $folder) => str_starts_with($folder, $environment->folder.'/'))) {
                throw new AgentException('Another environment keeps its projects inside this folder. Change that one first.');
            }

            $this->agent->call('projects.purge', ['folder' => $environment->folder]);
        }

        $this->agent->call('shells.close', ['folder' => $environment->folder]);
        $environment->delete();
    }
}
