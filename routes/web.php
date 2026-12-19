<?php

use App\Http\Controllers\AgentController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DomainController;
use App\Http\Controllers\EnvironmentController;
use App\Http\Controllers\FileController;
use App\Http\Controllers\FolderController;
use App\Http\Controllers\GitController;
use App\Http\Controllers\IdeController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TerminalTokenController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard')->name('home');

Route::middleware('auth')->group(function () {
    Route::get('location', [LocationController::class, 'show'])->name('location.show');
    Route::post('location', [LocationController::class, 'store'])->middleware('throttle:10,1')->name('location.store');
});

Route::middleware(['auth', 'verified', 'two-factor'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::inertia('docs', 'docs')->name('docs');
    Route::middleware('admin')->group(function () {
        Route::get('environments', [EnvironmentController::class, 'index'])->name('environments.index');
        Route::post('environments', [EnvironmentController::class, 'store'])->name('environments.store');
        Route::put('environments/{environment}', [EnvironmentController::class, 'update'])->name('environments.update');
        Route::delete('environments/{environment}', [EnvironmentController::class, 'destroy'])->name('environments.destroy');
    });
    Route::get('api/folders', [FolderController::class, 'index'])->name('folders.index');
    Route::get('projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('projects/{environment}/{project}', [ProjectController::class, 'show'])->name('projects.show');
    Route::put('projects/{environment}/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::delete('projects/{environment}/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');
    Route::redirect('ide', '/projects');
    Route::get('ide/{environment}/{project}', IdeController::class)->name('ide');
    Route::controller(FileController::class)->prefix('api/ide/{environment}/{project}')->name('ide.files.')->group(function () {
        Route::get('files', 'index')->name('index');
        Route::get('all', 'all')->name('all');
        Route::post('upload', 'upload')->name('upload');
        Route::get('file', 'show')->name('show');
        Route::get('raw', 'raw')->name('raw');
        Route::put('file', 'update')->name('update');
        Route::post('file', 'store')->name('store');
        Route::patch('file', 'rename')->name('rename');
        Route::delete('file', 'destroy')->name('destroy');
    });
    Route::controller(GitController::class)->prefix('api/ide/{environment}/{project}/git')->name('ide.git.')->group(function () {
        Route::get('status', 'status')->name('status');
        Route::get('lines', 'lines')->name('lines');
        Route::get('branches', 'branches')->name('branches');
        Route::get('log', 'log')->name('log');
        Route::post('init', 'init')->name('init');
        Route::post('stage', 'stage')->name('stage');
        Route::post('unstage', 'unstage')->name('unstage');
        Route::post('commit', 'commit')->name('commit');
        Route::post('checkout', 'checkout')->name('checkout');
        Route::post('sync', 'sync')->middleware('throttle:20,1')->name('sync');
    });
    Route::controller(DomainController::class)->prefix('api/projects/{environment}/{project}/domains')->name('domains.')->group(function () {
        Route::get('/', 'index')->name('index');
        Route::put('/', 'update')->middleware('throttle:20,1')->name('update');
        Route::delete('/', 'destroy')->name('destroy');
    });
    Route::get('agent/{environment}/{project}', [AgentController::class, 'show'])->name('agent');
    Route::get('api/agent/{environment}/{project}/sessions', [AgentController::class, 'sessions'])->name('agent.sessions');
    Route::post('api/agent/{environment}/{project}/files', [AgentController::class, 'upload'])->name('agent.files.store');
    Route::get('api/agent/{environment}/{project}/files', [AgentController::class, 'image'])->name('agent.files.show');
    Route::get('api/agent/{environment}/{project}/files/raw', [AgentController::class, 'file'])->name('agent.files.raw');
    Route::post('api/agent/{environment}/{project}/token', [AgentController::class, 'token'])
        ->middleware('throttle:60,1')
        ->name('agent.token');
    Route::post('api/terminal/token', [TerminalTokenController::class, 'store'])
        ->middleware('throttle:30,1')
        ->name('terminal.token');
});

require __DIR__.'/settings.php';
