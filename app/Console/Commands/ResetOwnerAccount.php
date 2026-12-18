<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\SetupCode;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ResetOwnerAccount extends Command
{
    protected $signature = 'ownshell:reset-account {--force : Do not ask for confirmation}';

    protected $description = 'Delete all accounts so that the next admin of the server to sign in sets up OwnShell again';

    public function handle(SetupCode $setup): int
    {
        if (! $this->option('force') && ! $this->confirm('Delete all accounts? The next sudo user who signs in with a new setup code becomes the admin.')) {
            return self::FAILURE;
        }

        User::query()->delete();
        DB::table('sessions')->delete();

        $this->components->info('Setup code: '.$setup->create());
        $this->line('Sign in at '.config('app.url').' with an account of this server that is in the sudo group and enter this code.');

        return self::SUCCESS;
    }
}
