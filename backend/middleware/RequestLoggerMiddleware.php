<?php

declare(strict_types=1);

final class RequestLoggerMiddleware
{
    public function __construct(private ApiLogger $logger)
    {
    }

    public function start(): void
    {
        Flight::set('request_started_at', microtime(true));
    }

    public function finish(): void
    {
        $authUser = Flight::get('auth_user');
        $request = Flight::request();
        $method = (string) ($request->method ?? 'UNKNOWN');
        $route = (string) ($request->url ?? 'unknown');
        $status = Flight::response()->status();
        $startedAt = (float) (Flight::get('request_started_at') ?: microtime(true));

        $this->logger->info('API request', [
            'time' => gmdate(DATE_ATOM),
            'method' => $method,
            'route' => $route,
            'status' => $status,
            'user' => is_array($authUser) ? (int) ($authUser['id'] ?? 0) : null,
            'role' => is_array($authUser) ? (string) ($authUser['role'] ?? '') : null,
            'duration_ms' => (int) round((microtime(true) - $startedAt) * 1000),
        ]);
    }
}
