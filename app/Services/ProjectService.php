<?php

namespace App\Services;

use App\Exceptions\PathNotAllowed;
use Illuminate\Support\Facades\File;

class ProjectService
{
    public function __construct(private PathGuard $guard) {}

    /**
     * List the project folders directly inside the projects root.
     *
     * @return list<array{name: string, isRepository: bool, modifiedAt: int}>
     */
    public function all(): array
    {
        $projects = [];

        foreach (File::directories($this->guard->root()) as $directory) {
            $name = basename($directory);

            try {
                $path = $this->guard->resolve($name);
            } catch (PathNotAllowed) {
                continue;
            }

            $projects[] = [
                'name' => $name,
                'isRepository' => file_exists($path.'/.git'),
                'modifiedAt' => (int) filemtime($path),
            ];
        }

        usort($projects, fn (array $a, array $b) => strnatcasecmp($a['name'], $b['name']));

        return $projects;
    }
}
