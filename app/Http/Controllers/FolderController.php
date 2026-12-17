<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Services\ServerAgent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FolderController extends Controller
{
    /** List the folders inside a folder on the server, starting at the home folder. */
    public function index(Request $request, ServerAgent $agent): JsonResponse
    {
        $path = $request->validate(['path' => ['nullable', 'string', 'max:4096', 'starts_with:/']])['path'] ?? null;

        try {
            return response()->json($agent->call('folders.list', ['path' => $path]));
        } catch (AgentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }
    }
}
