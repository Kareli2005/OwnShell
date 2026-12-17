<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class ResetOwnerAccount extends Command
{
    protected $signature = 'ownshell:reset-account';

    protected $description = 'Set the owner account back to the default username and password';

    public function handle(): int
    {
        $user = User::query()->orderBy('id')->first();

        if (! $user) {
            $this->error('There is no account. Run php artisan migrate:fresh.');

            return self::FAILURE;
        }

        $user->forceFill(['username' => User::DEFAULT_USERNAME, 'password' => User::DEFAULT_PASSWORD])->save();

        $this->info('Log in with '.User::DEFAULT_USERNAME.' / '.User::DEFAULT_PASSWORD.' and change the password.');

        return self::SUCCESS;
    }
}
