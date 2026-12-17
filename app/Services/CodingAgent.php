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
}
