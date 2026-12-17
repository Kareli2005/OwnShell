<?php

namespace App\Console\Commands;

use App\Services\AccessRules;
use Illuminate\Console\Command;

class ResetAccessRules extends Command
{
    protected $signature = 'ownshell:reset-access';

    protected $description = 'Remove the IP and location rules';

    public function handle(AccessRules $rules): int
    {
        $rules->reset();

        $this->info('The IP and location rules were removed.');

        return self::SUCCESS;
    }
}
