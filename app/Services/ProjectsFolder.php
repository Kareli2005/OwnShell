<?php

namespace App\Services;

use App\Exceptions\PathNotAllowed;
use Illuminate\Support\Facades\File;

class ProjectsFolder
{
    private const KEY = 'projects_folder';

    public function __construct(private Settings $settings) {}

    /** The folder the owner saved, or null before the first choice. */
    public function selected(): ?string
    {
        return $this->settings->get(self::KEY);
    }

    public function default(): string
    {
        return (string) config('ownshell.default_projects_root');
    }

    public function current(): string
    {
        return $this->selected() ?? $this->default();
    }

    public function useDefault(): void
    {
        File::ensureDirectoryExists($this->default());

        $this->settings->put(self::KEY, (string) realpath($this->default()));
    }

    public function useCustom(string $path): void
    {
        $real = str_starts_with($path, '/') && ! str_contains($path, "\0") ? realpath($path) : false;

        if ($real === false || $real === '/' || ! is_dir($real)) {
            throw new PathNotAllowed('Enter the full path of an existing folder that OwnShell can see.');
        }

        $this->settings->put(self::KEY, $real);
    }
}
