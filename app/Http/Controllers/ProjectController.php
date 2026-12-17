<?php

namespace App\Http\Controllers;

use App\Exceptions\PathNotAllowed;
use App\Services\ProjectService;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    public function index(ProjectService $projects): Response
    {
        try {
            return Inertia::render('projects', ['projects' => $projects->all(), 'error' => null]);
        } catch (PathNotAllowed $exception) {
            return Inertia::render('projects', ['projects' => [], 'error' => $exception->getMessage()]);
        }
    }
}
