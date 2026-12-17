<?php

use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ProjectsFolderController;
use App\Http\Controllers\TerminalTokenController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
    Route::get('projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('projects-folder', [ProjectsFolderController::class, 'edit'])->name('projects.folder.edit');
    Route::put('projects-folder', [ProjectsFolderController::class, 'update'])->name('projects.folder.update');
    Route::post('api/terminal/token', [TerminalTokenController::class, 'store'])
        ->middleware('throttle:30,1')
        ->name('terminal.token');
});

require __DIR__.'/settings.php';
