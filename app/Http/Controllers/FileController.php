<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Models\Environment;
use App\Services\Features;
use App\Services\ServerAgent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FileController extends Controller
{
    private const PATH = ['required', 'string', 'max:4096'];

    public function __construct(private ServerAgent $agent) {}

    public function index(Request $request, Environment $environment, string $project): JsonResponse
    {
        $data = $request->validate(['path' => ['nullable', 'string', 'max:4096']]);

        return $this->call('files.list', $environment, $project, ['path' => $data['path'] ?? '']);
    }

    public function all(Environment $environment, string $project): JsonResponse
    {
        return $this->call('files.all', $environment, $project, []);
    }

    public function upload(Request $request, Environment $environment, string $project): JsonResponse
    {
        $data = $request->validate(['path' => self::PATH, 'data' => ['present', 'nullable', 'string', 'max:7000000']]);

        return $this->call('files.upload', $environment, $project, [...$data, 'data' => $data['data'] ?? '']);
    }

    public function show(Request $request, Environment $environment, string $project): JsonResponse
    {
        return $this->call('files.read', $environment, $project, $request->validate(['path' => self::PATH]));
    }

    public function update(Request $request, Environment $environment, string $project): JsonResponse
    {
        $data = $request->validate([
            'path' => self::PATH,
            'content' => ['present', 'nullable', 'string'],
            'version' => ['nullable', 'string'],
        ]);

        return $this->call('files.write', $environment, $project, [...$data, 'content' => $data['content'] ?? '']);
    }

    public function store(Request $request, Environment $environment, string $project): JsonResponse
    {
        $data = $request->validate(['path' => self::PATH, 'directory' => ['required', 'boolean']]);

        return $this->call('files.create', $environment, $project, [...$data, 'directory' => (bool) $data['directory']]);
    }

    public function rename(Request $request, Environment $environment, string $project): JsonResponse
    {
        return $this->call('files.rename', $environment, $project, $request->validate(['path' => self::PATH, 'to' => self::PATH]));
    }

    public function destroy(Request $request, Environment $environment, string $project, Features $features): JsonResponse
    {
        $data = $request->validate(['path' => self::PATH]);
        $features->confirmDeletion($request, basename($data['path']));

        return $this->call('files.delete', $environment, $project, $data);
    }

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
