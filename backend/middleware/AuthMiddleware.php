<?php

declare(strict_types=1);

final class AuthMiddleware
{
    public function __construct(private JwtService $jwt, private ApiLogger $logger)
    {
    }

    public function requireAuthentication(): void
    {
        $header = Flight::request()->getHeader('Authorization');
        if (!preg_match('/\ABearer\s+([^\s]+)\z/i', (string) $header, $matches)) {
            $this->reject('Missing authentication token.');
        }

        try {
            $claims = $this->jwt->verify($matches[1]);
        } catch (RuntimeException $exception) {
            $this->reject($exception->getMessage() === 'Token expired.' ? 'Token expired.' : 'Invalid authentication token.');
        }

        Flight::set('auth_user', [
            'id' => (int) $claims['sub'],
            'role' => (string) $claims['role'],
        ]);
    }

    private function reject(string $message): never
    {
        $this->logger->error('Rejected request without valid authentication', [
            'status' => 401,
            'message' => $message,
        ]);
        Flight::response()->header('Content-Type', 'application/json; charset=utf-8');
        Flight::halt(401, json_encode(['error' => $message], JSON_UNESCAPED_SLASHES));
    }
}
