<?php

return [

    'default_projects_root' => '/projects',

    'terminal' => [
        'signing_secret' => env('TERMINAL_SIGNING_SECRET'),
        'server_host' => 'host.docker.internal',
        'server_port' => 3002,
        'server_projects_root' => env('SERVER_PROJECTS_ROOT'),
    ],

    'allow_symlinks' => (bool) env('ALLOWED_SYMLINKS', false),

];
