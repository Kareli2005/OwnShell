<?php

namespace App\Services;

use App\Exceptions\AgentException;
use App\Models\Environment;

class CodingAgent
{
    public function __construct(private ServerAgent $server) {}

    /** Whether the environment has an agent configured that is also installed there. */
    public function ready(Environment $environment): bool
    {
        if ($environment->agent === null) {
            return false;
        }

        try {
            return (bool) ($this->server->call('agent.status', ['container' => $environment->container])['installed'] ?? false);
        } catch (AgentException) {
            return false;
        }
    }

    /** @return array<int, array{id: string, title: string, modified: int}> */
    public function sessions(Environment $environment, string $project): array
    {
        return $this->server->call('agent.sessions', ['cwd' => $environment->path($project), 'container' => $environment->container]) ?? [];
    }

    /** Save a file for a conversation and return the name it got. */
    public function upload(Environment $environment, string $project, string $chat, string $name, string $data): string
    {
        return $this->server->call('agent.upload', [
            'container' => $environment->container,
            'cwd' => $environment->path($project),
            'chat' => $chat,
            'name' => $name,
            'data' => $data,
        ]);
    }

    /** @return array{type: string, data: string} */
    public function image(Environment $environment, string $project, string $chat, string $name): array
    {
        return $this->server->call('agent.image', ['container' => $environment->container, 'cwd' => $environment->path($project), 'chat' => $chat, 'name' => $name]);
    }

    /** @return array{data: string} */
    public function file(Environment $environment, string $project, string $chat, string $name): array
    {
        return $this->server->call('agent.file', ['container' => $environment->container, 'cwd' => $environment->path($project), 'chat' => $chat, 'name' => $name]);
    }
}
