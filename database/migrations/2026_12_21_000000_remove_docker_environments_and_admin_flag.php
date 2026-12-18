<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('environments')->where('type', 'docker')->delete();

        Schema::table('environments', function (Blueprint $table) {
            $table->dropUnique(['container']);
        });

        Schema::table('environments', function (Blueprint $table) {
            $table->dropColumn(['type', 'image', 'container']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('is_admin');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_admin')->default(false);
        });

        Schema::table('environments', function (Blueprint $table) {
            $table->string('type')->default('server');
            $table->string('image')->nullable();
            $table->string('container')->nullable()->unique();
        });
    }
};
