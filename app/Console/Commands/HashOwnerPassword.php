<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

use function Laravel\Prompts\password;

class HashOwnerPassword extends Command
{
    protected $signature = 'ownshell:hash-password';

    protected $description = 'Create the AUTH_PASSWORD_HASH value for the owner account';

    public function handle(): int
    {
        $value = password('Owner password', required: true);

        $this->line("AUTH_PASSWORD_HASH='".password_hash($value, PASSWORD_ARGON2ID)."'");

        return self::SUCCESS;
    }
}
