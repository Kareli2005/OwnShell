<?php

namespace App\Http\Controllers;

use App\Exceptions\PathNotAllowed;
use App\Services\ProjectsFolder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ProjectsFolderController extends Controller
{
    public function update(Request $request, ProjectsFolder $folder): RedirectResponse
    {
        $path = $request->validate(['path' => ['required', 'string', 'max:4096']])['path'];

        try {
            $folder->select($path);
        } catch (PathNotAllowed $exception) {
            throw ValidationException::withMessages(['path' => $exception->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Projects folder saved.']);

        return back();
    }
}
