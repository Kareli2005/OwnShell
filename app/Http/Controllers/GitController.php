<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\CallsServerAgent;
use App\Models\Environment;
use App\Services\ServerAgent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GitController extends Controller
{
    use CallsServerAgent;

    private const PATHS = ['paths' => ['nullable', 'array', 'max:2000'], 'paths.*' => ['string', 'max:4096']];

    public function __construct(private ServerAgent $agent) {}

    public function status(Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.status', $environment, $project, []);
    }

    public function lines(Request $request, Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.lines', $environment, $project, $request->validate(['path' => ['required', 'string', 'max:4096']]));
    }

    public function branches(Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.branches', $environment, $project, []);
    }

    public function log(Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.log', $environment, $project, []);
    }

    public function init(Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.init', $environment, $project, []);
    }

    public function stage(Request $request, Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.stage', $environment, $project, ['paths' => $request->validate(self::PATHS)['paths'] ?? []]);
    }

    public function unstage(Request $request, Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.unstage', $environment, $project, ['paths' => $request->validate(self::PATHS)['paths'] ?? []]);
    }

    public function commit(Request $request, Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.commit', $environment, $project, $request->validate(['message' => ['required', 'string', 'max:10000']]));
    }

    public function checkout(Request $request, Environment $environment, string $project): JsonResponse
    {
        $data = $request->validate(['branch' => ['required', 'string', 'max:255'], 'create' => ['nullable', 'boolean']]);

        return $this->call('git.checkout', $environment, $project, [...$data, 'create' => (bool) ($data['create'] ?? false)]);
    }

    public function sync(Request $request, Environment $environment, string $project): JsonResponse
    {
        return $this->call('git.sync', $environment, $project, $request->validate(['direction' => ['required', 'in:push,pull']]));
    }
}
