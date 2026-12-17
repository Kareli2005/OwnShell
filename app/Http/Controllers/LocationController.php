<?php

namespace App\Http\Controllers;

use App\Services\AccessRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class LocationController extends Controller
{
    public const COORDINATES = [
        'latitude' => ['required', 'numeric', 'between:-90,90'],
        'longitude' => ['required', 'numeric', 'between:-180,180'],
    ];

    public function show(Request $request, AccessRules $rules): Response|RedirectResponse
    {
        return $rules->hasPassedLocation($request) ? to_route('dashboard') : Inertia::render('auth/location');
    }

    public function store(Request $request, AccessRules $rules): RedirectResponse
    {
        $data = $request->validate(self::COORDINATES);
        $location = $rules->location();

        if ($location && ! $rules->isNear($location, (float) $data['latitude'], (float) $data['longitude'])) {
            throw ValidationException::withMessages(['latitude' => 'You are outside the allowed area.']);
        }

        $rules->passLocation($request);

        return to_route('dashboard');
    }
}
