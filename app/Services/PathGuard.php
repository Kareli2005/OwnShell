<?php

namespace App\Services;

use App\Exceptions\PathNotAllowed;

class PathGuard
{
    /** Resolve a path relative to the projects root, refusing anything outside it. */
    public function resolve(string $relative): string
    {
        $root = $this->root();

        if (str_contains($relative, "\0")) {
            throw new PathNotAllowed('Invalid path.');
        }

        $candidate = $root.'/'.ltrim($relative, '/');
        $real = realpath($candidate);

        if ($real === false || ! $this->isInside($real, $root)) {
            throw new PathNotAllowed('Path is outside the projects root or does not exist.');
        }

        if (! config('ownshell.allow_symlinks') && $real !== rtrim($candidate, '/')) {
            throw new PathNotAllowed('Symbolic links and relative segments are not allowed.');
        }

        return $real;
    }

    public function root(): string
    {
        $configured = (string) config('ownshell.projects_root');
        $root = $configured === '' ? false : realpath($configured);

        if ($root === false || ! is_dir($root) || $root === '/') {
            throw new PathNotAllowed('PROJECTS_ROOT is not set to a usable directory.');
        }

        return $root;
    }

    private function isInside(string $path, string $root): bool
    {
        return $path === $root || str_starts_with($path, $root.'/');
    }
}
