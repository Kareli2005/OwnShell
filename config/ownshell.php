<?php

return [

    'agent' => [
        'url' => env('SERVER_AGENT_URL', 'http://host.docker.internal:3002'),
        'projects_folder' => env('SERVER_PROJECTS_ROOT', '/projects'),
    ],

    'terminal' => [
        'signing_secret' => env('TERMINAL_SIGNING_SECRET'),
    ],

];
