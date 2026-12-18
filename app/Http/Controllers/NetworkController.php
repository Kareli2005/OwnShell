<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Rules\ServerPassword;
use App\Services\ServerAgent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class NetworkController extends Controller
{
    public function __construct(private ServerAgent $agent) {}

    public function show(): JsonResponse
    {
        try {
            return response()->json(['result' => $this->agent->call('network.status')]);
        } catch (AgentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }
    }

    /** Turning off the address by port is only allowed from a domain that already works. */
    public function update(Request $request): JsonResponse
    {
        $request->merge(['domain' => Str::lower((string) $request->input('domain'))]);

        $data = $request->validate([
            'current_password' => ['required', 'string', new ServerPassword],
            'domain' => ['present', 'nullable', 'string', 'max:253', 'regex:/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$/'],
            'direct' => ['required', 'boolean'],
            'port' => ['required', 'integer', 'between:1,65535'],
            'httpPort' => ['required', 'integer', 'between:1,65535', 'different:port'],
            'httpsPort' => ['required', 'integer', 'between:1,65535', 'different:port', 'different:httpPort'],
            'tls' => ['required', Rule::in(['self', 'custom', 'letsencrypt'])],
            'email' => ['nullable', 'required_if:tls,letsencrypt', 'email'],
            'certificate' => ['nullable', 'string', 'max:20000'],
            'key' => ['nullable', 'string', 'max:20000'],
        ]);

        $data['domain'] ??= '';
        $data['email'] ??= '';

        if (! $data['direct'] && $request->getHost() !== $data['domain']) {
            throw ValidationException::withMessages([
                'direct' => 'Open OwnShell on the domain first, then turn this off.',
            ]);
        }

        unset($data['current_password']);

        try {
            $this->agent->call('network.apply', $data);
        } catch (AgentException $exception) {
            throw ValidationException::withMessages(['network' => $exception->getMessage()]);
        }

        return response()->json(['result' => true]);
    }
}
