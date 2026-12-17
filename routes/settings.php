<?php

use App\Http\Controllers\AccessController;
use App\Http\Controllers\NetworkController;
use App\Http\Controllers\SettingsController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('settings', [SettingsController::class, 'show'])->name('settings');
    Route::redirect('settings/security', '/settings#authentication')->middleware(RequirePassword::class)->name('settings.security');
    Route::get('api/settings/network', [NetworkController::class, 'show'])->name('network.show');
    Route::put('settings/access/ips', [AccessController::class, 'updateIps'])->name('access.ips');
    Route::put('settings/access/location', [AccessController::class, 'updateLocation'])->name('access.location');
    Route::put('settings/features/{feature}', [SettingsController::class, 'updateFeature'])->name('settings.features');

    Route::middleware('throttle:6,1')->group(function () {
        Route::put('api/settings/network', [NetworkController::class, 'update'])->name('network.update');
        Route::patch('settings/account', [SettingsController::class, 'updateAccount'])->name('settings.account');
        Route::put('settings/password', [SettingsController::class, 'updatePassword'])->name('settings.password');
    });
});
