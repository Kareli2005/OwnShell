<?php

namespace App\Http\Controllers;

use App\Exceptions\PathNotAllowed;
use App\Services\Features;
use App\Services\PathGuard;
use App\Services\ProjectService;
use App\Services\ProjectsFolder;
use App\Services\TerminalTarget;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    public function index(ProjectService $projects, ProjectsFolder $folder): Response|RedirectResponse
    {
        if ($folder->selected() === null) {
            return redirect(route('settings').'#projects');
        }

        try {
            return Inertia::render('projects', ['projects' => $projects->all(), 'folder' => $folder->current(), 'error' => null]);
        } catch (PathNotAllowed $exception) {
            return Inertia::render('projects', ['projects' => [], 'folder' => $folder->current(), 'error' => $exception->getMessage()]);
        }
    }

    public function show(string $project, PathGuard $guard, Features $features, TerminalTarget $terminal): Response
    {
        try {
            $path = $guard->resolve($project);
        } catch (PathNotAllowed) {
            abort(404);
        }

        abort_unless(is_dir($path), 404);

        return Inertia::render('project', [
            'name' => $project,
            'path' => $terminal->directory($path),
            'terminalEnabled' => $features->enabled('terminal'),
        ]);
    }

    public function store(Request $request, PathGuard $guard): RedirectResponse
    {
        $name = $request->validate([
            'name' => ['required', 'string', 'max:100', 'regex:/^[A-Za-z0-9][A-Za-z0-9._-]*$/'],
        ])['name'];

        try {
            $path = $guard->root().'/'.$name;
        } catch (PathNotAllowed $exception) {
            throw ValidationException::withMessages(['name' => $exception->getMessage()]);
        }

        if (file_exists($path) || ! @mkdir($path)) {
            throw ValidationException::withMessages(['name' => 'This folder exists or can not be created.']);
        }

        return to_route('projects.index');
    }
}
