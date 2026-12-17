<?php

namespace App\Http\Controllers;

use App\Exceptions\PathNotAllowed;
use App\Services\ProjectsFolder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProjectsFolderController extends Controller
{
    public function edit(Request $request, ProjectsFolder $folder): Response
    {
        try {
            $path = $folder->allowed($request->string('path')->value() ?: $folder->current());
        } catch (PathNotAllowed) {
            $path = $folder->default();
        }

        $parent = dirname($path);

        try {
            $parent = $folder->allowed($parent);
        } catch (PathNotAllowed) {
            $parent = null;
        }

        return Inertia::render('projects-folder', [
            'path' => $path,
            'parent' => $parent,
            'folders' => collect(File::directories($path))
                ->reject(fn (string $directory) => is_link($directory))
                ->sort(SORT_NATURAL | SORT_FLAG_CASE)
                ->values(),
            'bases' => $folder->bases(),
        ]);
    }

    public function update(Request $request, ProjectsFolder $folder): RedirectResponse
    {
        $path = $request->validate(['path' => ['required', 'string', 'max:4096']])['path'];

        try {
            $folder->select($path);
        } catch (PathNotAllowed $exception) {
            throw ValidationException::withMessages(['path' => $exception->getMessage()]);
        }

        return to_route('projects.index');
    }
}
