<?php

namespace App\Http\Controllers;

use App\Exceptions\AgentException;
use App\Http\Controllers\Concerns\CallsServerAgent;
use App\Models\Environment;
use App\Services\Features;
use App\Services\ServerAgent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

class FileController extends Controller
{
    use CallsServerAgent;

    private const PREVIEW = [
        'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'gif' => 'image/gif',
        'webp' => 'image/webp', 'avif' => 'image/avif', 'bmp' => 'image/bmp', 'ico' => 'image/x-icon',
        'svg' => 'image/svg+xml', 'mp4' => 'video/mp4', 'webm' => 'video/webm', 'mp3' => 'audio/mpeg',
        'wav' => 'audio/wav', 'ogg' => 'audio/ogg', 'pdf' => 'application/pdf',
    ];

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

    public function raw(Request $request, Environment $environment, string $project): Response
    {
        $data = $request->validate(['path' => self::PATH, 'download' => ['nullable', 'boolean']]);

        try {
            $file = $this->agent->call('files.raw', ['folder' => $environment->folder, 'project' => $project, 'path' => $data['path']]);
        } catch (AgentException $exception) {
            abort(404, $exception->getMessage());
        }

        $name = basename($data['path']);
        $type = self::PREVIEW[strtolower(pathinfo($name, PATHINFO_EXTENSION))] ?? null;
        $inline = $type !== null && ! $request->boolean('download');

        return response((string) base64_decode($file['data']), 200, [
            'Content-Type' => $type ?? 'application/octet-stream',
            'Content-Disposition' => ($inline ? 'inline' : 'attachment').'; filename="'.addcslashes(Str::ascii($name), '"\\').'"',
            'Content-Security-Policy' => 'sandbox',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-cache',
        ]);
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
}
