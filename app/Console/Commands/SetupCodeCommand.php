<?php

namespace App\Console\Commands;

use App\Services\SetupCode;
use Illuminate\Console\Command;

class SetupCodeCommand extends Command
{
    protected $signature = 'ownshell:setup-code {--if-needed : Only when nobody has signed in yet}';

    protected $description = 'Make the one-time code that the first admin of the server needs to sign in';

    public function handle(SetupCode $setup): int
    {
        if ($this->option('if-needed') && ! $setup->needed()) {
            return self::SUCCESS;
        }

        $this->components->info('Setup code: '.$setup->create());
        $this->line('Sign in with an account of this server that is in the sudo group and enter this code. It works once.');

        return self::SUCCESS;
    }
}
