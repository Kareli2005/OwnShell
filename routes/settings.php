<?php

use App\Http\Controllers\ProjectsFolderController;
use App\Http\Controllers\SettingsController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('settings', [SettingsController::class, 'show'])->name('settings');
    Route::put('settings/projects-folder', [ProjectsFolderController::class, 'update'])->name('settings.folder');
    Route::put('settings/terminal', [SettingsController::class, 'updateTerminal'])->name('settings.terminal');
    Route::put('settings/features/{feature}', [SettingsController::class, 'updateFeature'])->name('settings.features');

    Route::middleware('throttle:6,1')->group(function () {
        Route::patch('settings/account', [SettingsController::class, 'updateAccount'])->name('settings.account');
        Route::put('settings/password', [SettingsController::class, 'updatePassword'])->name('settings.password');
    });
});
