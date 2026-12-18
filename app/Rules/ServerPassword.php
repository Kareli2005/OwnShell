<?php

namespace App\Rules;

use App\Models\User;
use App\Services\SystemAuthenticator;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Auth;

class ServerPassword implements ValidationRule
{
    /** Check the value against the password of the signed-in user's account on the server. */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $user = Auth::user();

        if (! $user instanceof User || ! is_string($value) || ! app(SystemAuthenticator::class)->confirm($user, $value)) {
            $fail('The password is incorrect.');
        }
    }
}
