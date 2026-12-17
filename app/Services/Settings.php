<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class Settings
{
    public function get(string $key): ?string
    {
        return DB::table('settings')->where('key', $key)->value('value');
    }

    public function put(string $key, string $value): void
    {
        DB::table('settings')->updateOrInsert(['key' => $key], ['value' => $value]);
    }

    public function forget(string ...$keys): void
    {
        DB::table('settings')->whereIn('key', $keys)->delete();
    }
}
