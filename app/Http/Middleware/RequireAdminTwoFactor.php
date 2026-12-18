<?php

namespace App\Http\Middleware;

use App\Services\Accounts;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class RequireAdminTwoFactor
{
    public function __construct(private Accounts $accounts) {}

    /** Admins reach nothing but their settings until they have turned on two-factor login. */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || $user->hasEnabledTwoFactorAuthentication() || ! $this->accounts->isAdmin($user)) {
            return $next($request);
        }

        abort_if($request->expectsJson() && ! $request->header('X-Inertia'), 403, 'Turn on two-factor login in the settings first.');

        Inertia::flash('toast', ['type' => 'error', 'message' => 'Admins need two-factor login. Turn it on to continue.']);

        return to_route('settings');
    }
}
