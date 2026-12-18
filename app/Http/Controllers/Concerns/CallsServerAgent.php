<?php

namespace App\Http\Controllers\Concerns;

use App\Exceptions\AgentException;
use App\Models\Environment;
use Illuminate\Http\JsonResponse;

trait CallsServerAgent
{
    /** @param  array<string, mixed>  $params */
    private function call(string $method, Environment $environment, string $project, array $params): JsonResponse
    {
        try {
            $result = $this->agent->call($method, ['folder' => $environment->folder, 'project' => $project, ...$params]);
        } catch (AgentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        return response()->json(['result' => $result]);
    }
}
