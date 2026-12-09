<?php

return [
    'paths' => ['api/*'], 'allowed_methods' => ['*'], 'allowed_origins' => array_values(array_filter(array_map('trim', explode(',', env('EPA_COOKIE_ALLOWED_ORIGINS', env('FRONTEND_URL', 'http://localhost:3000')))))),
    'allowed_origins_patterns' => [], 'allowed_headers' => ['Content-Type', 'X-Requested-With', 'Accept'], 'exposed_headers' => [], 'max_age' => 600, 'supports_credentials' => true,
];
