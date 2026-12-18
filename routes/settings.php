<?php

use App\Http\Controllers\AccessController;
use App\Http\Controllers\NetworkController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\UserController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('settings', [SettingsController::class, 'show'])->name('settings');
    Route::redirect('settings/security', '/settings#authentication')->middleware(RequirePassword::class)->name('settings.security');
    Route::patch('settings/account', [SettingsController::class, 'updateAccount'])->middleware('throttle:6,1')->name('settings.account');

    Route::middleware(['admin', 'two-factor'])->group(function () {
        Route::get('api/settings/network', [NetworkController::class, 'show'])->name('network.show');
        Route::put('settings/access/ips', [AccessController::class, 'updateIps'])->name('access.ips');
        Route::put('settings/access/location', [AccessController::class, 'updateLocation'])->name('access.location');
        Route::put('settings/features/{feature}', [SettingsController::class, 'updateFeature'])->name('settings.features');
        Route::get('api/settings/users', [UserController::class, 'index'])->name('users.index');
        Route::put('settings/users/{username}', [UserController::class, 'update'])->name('users.update');
        Route::put('api/settings/network', [NetworkController::class, 'update'])->middleware('throttle:6,1')->name('network.update');
    });
});
