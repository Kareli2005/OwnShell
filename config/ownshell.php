<?php

return [

    'owner' => [
        'username' => env('AUTH_USERNAME'),
        'password_hash' => env('AUTH_PASSWORD_HASH'),
    ],

    'projects_root' => env('PROJECTS_ROOT'),

    'allow_symlinks' => (bool) env('ALLOWED_SYMLINKS', false),

];
