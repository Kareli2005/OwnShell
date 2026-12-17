<?php

namespace App\Http\Middleware;

use App\Services\AccessRules;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceAccessRules
{
    public function __construct(private AccessRules $rules) {}

    public function handle(Request $request, Closure $next): Response
    {
        abort_unless($this->rules->allowsIp($request->ip()), 403, 'Your IP address is not allowed.');

        if (! $request->user() || $request->routeIs('location.*', 'logout') || $this->rules->hasPassedLocation($request)) {
            return $next($request);
        }

        abort_if($request->expectsJson() && ! $request->header('X-Inertia'), 403, 'Confirm your location first.');

        return to_route('location.show');
    }
}
