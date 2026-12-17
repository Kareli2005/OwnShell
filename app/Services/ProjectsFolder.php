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
        $this->settings->put(self::KEY, $this->allowed($path));
    }

    /**
     * The sub folders of a path, falling back to the current folder.
     *
     * @return array{path: string, parent: ?string, folders: list<string>, bases: list<string>}
     */
    public function browse(string $path): array
    {
        try {
            $path = $this->allowed($path ?: $this->current());
        } catch (PathNotAllowed) {
            $path = $this->default();
        }

        try {
            $parent = $this->allowed(dirname($path));
        } catch (PathNotAllowed) {
            $parent = null;
        }

        $folders = array_values(array_filter(File::directories($path), fn (string $directory) => ! is_link($directory)));
        natcasesort($folders);

        return ['path' => $path, 'parent' => $parent, 'folders' => array_values($folders), 'bases' => $this->bases()];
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
