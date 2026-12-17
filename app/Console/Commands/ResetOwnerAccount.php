<?php

namespace App\Console\Commands;

use App\Services\OwnerAccount;
use Illuminate\Console\Command;

class ResetOwnerAccount extends Command
{
    protected $signature = 'ownshell:reset-account';

    protected $description = 'Return the owner username and password to the values in .env';

    public function handle(OwnerAccount $account): int
    {
        $account->reset();

        $this->info('The owner account now uses AUTH_USERNAME and AUTH_PASSWORD_HASH.');

        return self::SUCCESS;
    }
}
