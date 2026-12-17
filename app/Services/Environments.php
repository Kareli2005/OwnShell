<?php

namespace App\Services;

use App\Exceptions\AgentException;
use App\Models\Environment;
use Carbon\CarbonInterval;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class Environments
{
    public function __construct(private ServerAgent $agent) {}

    /** @return Collection<int, array<string, mixed>> */
    public function all(): Collection
    {
        $environments = Environment::query()->orderBy('id')->get();
        $error = null;
        $containers = [];

        try {
            $containers = $this->agent->call('containers.list') ?? [];
            $reachable = true;
        } catch (AgentException $exception) {
            $error = $exception->getMessage();
            $reachable = str_contains($error, 'docker') || str_contains($error, 'Docker');
        }

        $serverUptime = $reachable && $environments->contains(fn (Environment $environment) => ! $environment->isDocker())
            ? $this->serverUptime()
            : '';

        return $environments->map(function (Environment $environment) use ($containers, $error, $reachable, $serverUptime) {
            $status = match (true) {
                ! $environment->isDocker() && $reachable => ['state' => 'running', 'detail' => $serverUptime],
                $error !== null => ['state' => 'unreachable', 'detail' => $error],
                default => $containers[$environment->container] ?? ['state' => 'missing', 'detail' => 'The container does not exist. Start it to create it again.'],
            };

            return [...$environment->only('id', 'name', 'type', 'image', 'folder', 'agent'), ...$status];
        });
    }

    private function serverUptime(): string
    {
        try {
            $seconds = (int) ($this->agent->call('system.stats')['uptime'] ?? 0);
        } catch (AgentException) {
            return '';
        }

        return $seconds > 0 ? 'Up '.CarbonInterval::seconds($seconds)->cascade()->forHumans(['parts' => 1]) : '';
    }

    public function state(Environment $environment): string
    {
        return $this->all()->firstWhere('id', $environment->id)['state'];
    }

    public function create(string $name, string $image, ?string $folder, ?string $agent = null): Environment
    {
        $environment = new Environment([
            'name' => $name,
            'type' => 'docker',
            'image' => $image,
            'agent' => $agent,
            'container' => 'ownshell-env-'.Str::lower(Str::random(10)),
        ]);

        $environment->folder = $this->agent->call('folders.prepare', [
            'folder' => $folder,
            'fallback' => Str::slug($name) ?: Str::after($environment->container, 'ownshell-env-'),
        ]);

        $this->createContainer($environment);
        $environment->save();

        return $environment;
    }

    /** Bring back the environment for this server. */
    public function createServer(string $name, string $folder, ?string $agent = null): Environment
    {
        return Environment::query()->create([
            'name' => $name,
            'type' => 'server',
            'agent' => $agent,
            'folder' => $this->agent->call('folders.prepare', ['folder' => $folder]),
        ]);
    }

    /** Rename an environment or move it to another folder, which replaces its container. */
    public function update(Environment $environment, string $name, string $folder, ?string $agent): void
    {
        $environment->fill(['name' => $name, 'agent' => $agent, 'folder' => $this->agent->call('folders.prepare', ['folder' => $folder])]);

        if ($environment->isDocker() && $environment->isDirty('folder')) {
            $this->replaceContainer($environment);
        }

        $environment->save();
    }

    /** @param  Collection<int, Environment>  $environments */
    public function start(Collection $environments): void
    {
        $containers = $this->agent->call('containers.list') ?? [];

        [$broken, $existing] = $environments->partition(
            fn (Environment $environment) => in_array($containers[$environment->container]['state'] ?? 'missing', ['missing', 'failed'], true),
        );

        $broken->each(fn (Environment $environment) => $this->replaceContainer($environment));

        if ($existing->isNotEmpty()) {
            $this->agent->call('containers.start', ['names' => $existing->pluck('container')->all()]);
        }
    }

    /** @param  Collection<int, Environment>  $environments */
    public function stop(Collection $environments): void
    {
        $this->agent->call('containers.stop', ['names' => $environments->pluck('container')->all()]);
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

            $this->agent->call('projects.purge', ['folder' => $environment->folder, 'container' => $environment->container]);
        }

        $environment->isDocker()
            ? $this->agent->call('containers.remove', ['name' => $environment->container])
            : $this->agent->call('shells.close', ['folder' => $environment->folder]);
        $environment->delete();
    }

    private function replaceContainer(Environment $environment): void
    {
        $this->agent->call('containers.remove', ['name' => $environment->container]);
        $this->createContainer($environment);
    }

    private function createContainer(Environment $environment): void
    {
        $this->agent->call('containers.create', [
            'name' => $environment->container,
            'image' => $environment->image,
            'folder' => $environment->folder,
        ]);
    }
}
