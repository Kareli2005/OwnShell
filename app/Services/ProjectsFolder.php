<?php

namespace App\Services;

use App\Exceptions\PathNotAllowed;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class ProjectsFolder
{
    private const KEY = 'projects_folder';

    /** The folder the owner saved, or null before the first choice. */
    public function selected(): ?string
    {
        return DB::table('settings')->where('key', self::KEY)->value('value');
    }

    public function default(): string
    {
        $path = (string) config('ownshell.default_projects_root');

        File::ensureDirectoryExists($path);

        return (string) realpath($path);
    }

    public function current(): string
    {
        return $this->selected() ?? $this->default();
    }

    public function select(string $path): void
    {
        DB::table('settings')->updateOrInsert(['key' => self::KEY], ['value' => $this->allowed($path)]);
    }

    /** @return list<string> */
    public function bases(): array
    {
        $mounted = realpath((string) config('ownshell.browse_root')) ?: null;
        $bases = array_filter([$this->default(), $mounted], fn (?string $base) => $base !== null && $base !== '/');

        return array_values(array_unique($bases));
    }

    /** Resolve a folder, refusing anything outside the folders that can be browsed. */
    public function allowed(string $path): string
    {
        $real = str_contains($path, "\0") ? false : realpath($path);

        if ($real !== false && is_dir($real)) {
            foreach ($this->bases() as $base) {
                if ($real === $base || str_starts_with($real, $base.'/')) {
                    return $real;
                }
            }
        }

        throw new PathNotAllowed('This folder can not be used.');
    }
}
