<?php

namespace App\Http\Middleware;

use App\Services\Accounts;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdmin
{
    public function __construct(private Accounts $accounts) {}

    /** Let only accounts through that are in the admin group of the server right now. */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        abort_unless($user && $this->accounts->isAdmin($user), 403, 'Only an admin can do this.');

        return $next($request);
    }
}
