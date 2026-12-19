<?php

return [
    'jwt' => [
        'secret' => 'replace_with_a_random_32_character_minimum_secret',
        'ttl_seconds' => 3600,
    ],
    'database' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'database' => 'easybites',
        'username' => 'easybites_app',
        'password' => 'replace_with_a_strong_local_password',
        'charset' => 'utf8mb4',
    ],
];
