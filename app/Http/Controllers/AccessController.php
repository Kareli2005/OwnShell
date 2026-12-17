<?php

namespace App\Http\Controllers;

use App\Services\AccessRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class AccessController extends Controller
{
    public function __construct(private AccessRules $rules) {}

    public function updateIps(Request $request): RedirectResponse
    {
        $text = $request->validate(['ips' => ['nullable', 'string', 'max:5000']])['ips'] ?? '';
        $ips = array_values(array_unique(preg_split('/[\s,]+/', $text, -1, PREG_SPLIT_NO_EMPTY) ?: []));

        foreach ($ips as $ip) {
            if (! $this->isRange($ip)) {
                throw ValidationException::withMessages(['ips' => "{$ip} is not an IP address or range."]);
            }
        }

        if (! $this->rules->allowsIp($request->ip(), $ips)) {
            throw ValidationException::withMessages(['ips' => "Add your own address ({$request->ip()}), or you would lock yourself out."]);
        }

        $this->rules->saveIps($ips);

        return $this->saved();
    }

    public function updateLocation(Request $request): RedirectResponse
    {
        if (! $request->validate(['enabled' => ['required', 'boolean']])['enabled']) {
            $this->rules->saveLocation(null);

            return $this->saved();
        }

        $data = $request->validate([
            ...LocationController::COORDINATES,
            'radius' => ['required', 'integer', 'between:100,1000000'],
            'current.latitude' => LocationController::COORDINATES['latitude'],
            'current.longitude' => LocationController::COORDINATES['longitude'],
        ]);
        $location = [
            'latitude' => (float) $data['latitude'],
            'longitude' => (float) $data['longitude'],
            'radius' => (int) $data['radius'],
        ];

        if (! $this->rules->isNear($location, (float) $data['current']['latitude'], (float) $data['current']['longitude'])) {
            throw ValidationException::withMessages(['latitude' => 'You are outside this area now, so you would lock yourself out.']);
        }

        $this->rules->saveLocation($location);
        $this->rules->passLocation($request);

        return $this->saved();
    }

    private function isRange(string $value): bool
    {
        [$ip, $bits] = [...explode('/', $value, 2), null];
        $max = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) ? 32 : 128;

        return filter_var($ip, FILTER_VALIDATE_IP) !== false
            && ($bits === null || (ctype_digit($bits) && (int) $bits >= 1 && (int) $bits <= $max));
    }

    private function saved(): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Access rules saved.']);

        return back();
    }
}
