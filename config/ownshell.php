<?php

return [

    'agent' => [
        'url' => env('SERVER_AGENT_URL', 'http://host.docker.internal:3002'),
        'projects_folder' => env('SERVER_PROJECTS_ROOT', '/projects'),
    ],

    'auth' => [
        'min_seconds' => (float) env('OWNSHELL_LOGIN_MIN_SECONDS', 2),
        'cache_seconds' => 15,
    ],

    'terminal' => [
        'signing_secret' => env('TERMINAL_SIGNING_SECRET'),
    ],

];
