<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $name
 * @property string $type
 * @property string|null $image
 * @property string|null $container
 * @property string $folder
 * @property string|null $agent
 */
#[Fillable(['name', 'type', 'image', 'container', 'folder', 'agent'])]
class Environment extends Model
{
    public function isDocker(): bool
    {
        return $this->type === 'docker';
    }

    /** The project path as a shell in this environment sees it. */
    public function path(string $project): string
    {
        return ($this->isDocker() ? '/projects' : $this->folder).'/'.$project;
    }
}
