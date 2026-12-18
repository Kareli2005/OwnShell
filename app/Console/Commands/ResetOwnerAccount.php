<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ResetOwnerAccount extends Command
{
    protected $signature = 'ownshell:reset-account {--force : Do not ask for confirmation}';

    protected $description = 'Delete all accounts so that the next admin of the server to sign in sets up OwnShell again';

    public function handle(): int
    {
        if (! $this->option('force') && ! $this->confirm('Delete all accounts? The next sudo user of the server to sign in becomes the admin.')) {
            return self::FAILURE;
        }

        User::query()->delete();
        DB::table('sessions')->delete();

        $this->info('Sign in at '.config('app.url').' with an account of the server that is in the sudo group.');

        return self::SUCCESS;
    }
}
