<?php

return [

    'owner' => [
        'username' => env('AUTH_USERNAME'),
        'password_hash' => env('AUTH_PASSWORD_HASH'),
    ],

    'default_projects_root' => base_path('src/projects'),

    'browse_root' => env('PROJECTS_ROOT'),

    'terminal' => [
        'signing_secret' => env('TERMINAL_SIGNING_SECRET'),
    ],

    'allow_symlinks' => (bool) env('ALLOWED_SYMLINKS', false),

];
