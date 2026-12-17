<?php

return [

    'default_projects_root' => '/projects',

    'terminal' => [
        'signing_secret' => env('TERMINAL_SIGNING_SECRET'),
    ],

    'allow_symlinks' => (bool) env('ALLOWED_SYMLINKS', false),

];
