<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('environments', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('type');
            $table->string('image')->nullable();
            $table->string('container')->nullable()->unique();
            $table->text('folder');
            $table->timestamps();
        });

        $saved = DB::table('settings')->where('key', 'terminal_server_root')->value('value');

        DB::table('environments')->insert([
            'name' => 'This server',
            'type' => 'server',
            'folder' => $saved ?? config('ownshell.agent.projects_folder') ?? base_path('src/projects'),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('settings')->whereIn('key', ['projects_folder', 'terminal_mode', 'terminal_server_root'])->delete();
    }

    public function down(): void
    {
        Schema::dropIfExists('environments');
    }
};
