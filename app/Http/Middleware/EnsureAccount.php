<?php

namespace App\Http\Middleware;

use App\Services\Accounts;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccount
{
    public function __construct(private Accounts $accounts) {}

    /** End the session of someone whose account on the server is gone or is not the same one any more. */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $this->accounts->valid($user)) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            abort_if($request->expectsJson() && ! $request->header('X-Inertia'), 401, 'Your account is no longer available on the server.');

            return to_route('login');
        }

        return $next($request);
    }
}
