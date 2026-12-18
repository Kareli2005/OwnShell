<?php

namespace App\Services;

use App\Exceptions\AgentException;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;

class ServerAgent
{
    public function __construct(private TerminalTokenService $tokens) {}

    /**
     * Ask the service on the server to do something, as the signed-in user.
     *
     * @param  array<string, mixed>  $params
     */
    public function call(string $method, array $params = []): mixed
    {
        $user = Auth::user();

        try {
            $response = Http::withToken($this->tokens->request($user instanceof User ? $user->username : null))
                ->connectTimeout(2)
                ->timeout(60)
                ->post(config('ownshell.agent.url').'/rpc', ['method' => $method, 'params' => $params]);
        } catch (ConnectionException) {
            throw new AgentException('The OwnShell service on the server is not running.');
        }

        if ($response->status() === 409 && Auth::check()) {
            Auth::guard('web')->logout();
            session()->invalidate();
        }

        if ($response->failed()) {
            throw new AgentException((string) ($response->json('message') ?? 'The OwnShell service failed.'));
        }

        return $response->json('result');
    }
}
