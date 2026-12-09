<?php

return [
    'roles' => ['admin' => 'admin', 'employee' => 'employee'],
    'tests' => ['inactive' => 'inactive', 'active' => 'active'],
    'attempts' => ['in_progress' => 'in_progress', 'submitted' => 'submitted'],
    'assessment_total_points' => 100,
    'max_choices_per_question' => (int) env('EPA_MAX_CHOICES_PER_QUESTION', 20),
    'max_questions_per_test' => min(100, max(1, (int) env('EPA_MAX_QUESTIONS_PER_TEST', 100))),
    'max_answer_length' => (int) env('EPA_MAX_ANSWER_LENGTH', 5000),
    'api_token_days' => (int) env('EPA_API_TOKEN_DAYS', 30),
    'auth_cookie_name' => 'epa_auth',
    'auth_cookie_path' => '/',
    'auth_cookie_secure' => env('EPA_COOKIE_SECURE', env('APP_ENV', 'production') === 'production'),
    'auth_cookie_same_site' => 'strict',
    'cookie_allowed_origins' => array_values(array_filter(array_map('trim', explode(',', env('EPA_COOKIE_ALLOWED_ORIGINS', env('FRONTEND_URL', 'http://localhost:3000')))))),
];
