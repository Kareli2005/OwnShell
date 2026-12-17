<?php

namespace App\Services;

use App\Exceptions\AgentException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

class ServerAgent
{
    public function __construct(private TerminalTokenService $tokens) {}

    /**
     * Ask the service on the server to do something.
     *
     * @param  array<string, mixed>  $params
     */
    public function call(string $method, array $params = []): mixed
    {
        try {
            $response = Http::withToken($this->tokens->request())
                ->connectTimeout(2)
                ->timeout(60)
                ->post(config('ownshell.agent.url').'/rpc', ['method' => $method, 'params' => $params]);
        } catch (ConnectionException) {
            throw new AgentException('The OwnShell service on the server is not running.');
        }

        if ($response->failed()) {
            throw new AgentException((string) ($response->json('message') ?? 'The OwnShell service failed.'));
        }

        return $response->json('result');
    }
}
