<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')->updateOrInsert(['username' => User::DEFAULT_USERNAME], [
            'name' => User::DEFAULT_USERNAME,
            'email' => User::DEFAULT_USERNAME.'@ownshell.local',
            'email_verified_at' => now(),
            'password' => Hash::make(User::DEFAULT_PASSWORD),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        DB::table('users')->where('username', User::DEFAULT_USERNAME)->delete();
    }
};
