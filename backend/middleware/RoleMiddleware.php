<?php

declare(strict_types=1);

final class RoleMiddleware
{
    public function __construct(private ApiLogger $logger)
    {
    }

    public function requireRoles(array $allowedRoles): callable
    {
        return function () use ($allowedRoles): void {
            $authUser = Flight::get('auth_user');
            $role = is_array($authUser) ? (string) ($authUser['role'] ?? '') : '';
            if (!in_array($role, $allowedRoles, true)) {
                $this->logger->error('Rejected request due to insufficient role', [
                    'status' => 403,
                    'role' => $role ?: 'none',
                ]);
                Flight::response()->header('Content-Type', 'application/json; charset=utf-8');
                Flight::halt(403, json_encode(['error' => 'You do not have permission to perform this action.'], JSON_UNESCAPED_SLASHES));
            }
        };
    }
}
