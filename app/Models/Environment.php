<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $name
 * @property string $folder
 * @property string|null $agent
 */
#[Fillable(['name', 'folder', 'agent'])]
class Environment extends Model
{
    /** The folder of a project on the server. */
    public function path(string $project): string
    {
        return $this->folder.'/'.$project;
    }
}
