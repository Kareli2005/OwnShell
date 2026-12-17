<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ResetOwnerAccount extends Command
{
    protected $signature = 'ownshell:reset-account {--force : Do not ask for confirmation}';

    protected $description = 'Delete the account so that a new one can be registered';

    public function handle(): int
    {
        if (! $this->option('force') && ! $this->confirm('Delete the account? The next visitor can then register a new one.')) {
            return self::FAILURE;
        }

        User::query()->delete();
        DB::table('sessions')->delete();

        $this->warn('Open '.config('app.url').'/register now. Until you register, anyone who opens the site can.');

        return self::SUCCESS;
    }
}
