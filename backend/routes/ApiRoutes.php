<?php

declare(strict_types=1);

final class ApiRoutes
{
    public static function registerCrud(
        string $path,
        EntityService $service,
        ApiLogger $logger,
        ?AuthMiddleware $auth = null,
        ?RoleMiddleware $roles = null,
        ?array $readRoles = null,
        array $writeRoles = ['admin']
    ): void
    {
        Flight::route('GET /api/v1/' . $path, static function () use ($path, $service, $logger, $auth, $roles, $readRoles): void {
            if ($readRoles !== null && $auth !== null) {
                $auth->requireAuthentication();
            }
            if ($readRoles !== null && $roles !== null) {
                $roles->requireRoles($readRoles)();
            }
            ApiResponse::run(static function () use ($path, $service): void {
                $authUser = Flight::get('auth_user');
                $isCustomer = is_array($authUser) && ($authUser['role'] ?? null) === 'customer';
                if ($isCustomer && $path === 'orders' && method_exists($service, 'findAllForUser')) {
                    $data = $service->findAllForUser((int) $authUser['id']);
                } elseif ($isCustomer && $path === 'order-items' && method_exists($service, 'findAllForUser')) {
                    $data = $service->findAllForUser((int) $authUser['id']);
                } else {
                    $data = $service->findAll();
                }
                Flight::json(['data' => $data], 200);
            }, $logger);
        });

        Flight::route('GET /api/v1/' . $path . '/@id:[0-9]+', static function ($id) use ($path, $service, $logger, $auth, $roles, $readRoles): void {
            if ($readRoles !== null && $auth !== null) {
                $auth->requireAuthentication();
            }
            if ($readRoles !== null && $roles !== null) {
                $roles->requireRoles($readRoles)();
            }
            ApiResponse::run(static function () use ($path, $service, $id): void {
                $recordId = ApiRequest::positiveId($id);
                $authUser = Flight::get('auth_user');
                $isCustomer = is_array($authUser) && ($authUser['role'] ?? null) === 'customer';
                if ($isCustomer && in_array($path, ['orders', 'order-items'], true) && method_exists($service, 'findByIdForUser')) {
                    $data = $service->findByIdForUser($recordId, (int) $authUser['id']);
                } else {
                    $data = $service->findById($recordId);
                }
                Flight::json(['data' => $data], 200);
            }, $logger);
        });

        Flight::route('POST /api/v1/' . $path, static function () use ($path, $service, $logger, $auth, $roles, $writeRoles): void {
            if (isset($auth)) {
                $auth->requireAuthentication();
            }
            if (isset($roles)) {
                $roles->requireRoles($writeRoles)();
            }
            ApiResponse::run(static function () use ($path, $service): void {
                $data = ApiRequest::jsonObject();
                $authUser = Flight::get('auth_user');
                $isCustomer = is_array($authUser) && ($authUser['role'] ?? null) === 'customer';
                if ($isCustomer && $path === 'orders') {
                    $data['user_id'] = (int) $authUser['id'];
                }
                if ($isCustomer && $path === 'reviews') {
                    $data['user_id'] = (int) $authUser['id'];
                }
                if ($isCustomer && $path === 'order-items' && method_exists($service, 'assertCustomerOwnsOrder')) {
                    $orderId = (int) ($data['order_id'] ?? 0);
                    $service->assertCustomerOwnsOrder($orderId, (int) $authUser['id']);
                }
                $id = $service->create($data);
                Flight::response()->header('Location', '/api/v1/' . $path . '/' . $id);
                Flight::json(['data' => ['id' => $id]], 201);
            }, $logger);
        });

        Flight::route('PUT /api/v1/' . $path . '/@id:[0-9]+', static function ($id) use ($path, $service, $logger, $auth, $roles, $writeRoles): void {
            if (isset($auth)) {
                $auth->requireAuthentication();
            }
            if (isset($roles)) {
                $roles->requireRoles($writeRoles)();
            }
            ApiResponse::run(static function () use ($path, $service, $id): void {
                $recordId = ApiRequest::positiveId($id);
                $data = ApiRequest::jsonObject();
                $authUser = Flight::get('auth_user');
                $isCustomer = is_array($authUser) && ($authUser['role'] ?? null) === 'customer';
                if ($isCustomer && $path === 'orders') {
                    $service->assertCustomerOwnsOrder($recordId, (int) $authUser['id']);
                    $allowed = array_intersect_key($data, array_flip(['delivery_address']));
                    if ($allowed !== $data) {
                        throw new AuthorizationException('Customers may only update their delivery address.');
                    }
                    $data = $allowed;
                } elseif ($isCustomer && $path === 'order-items') {
                    $service->assertCustomerOwnsItem($recordId, (int) $authUser['id']);
                    $allowed = array_intersect_key($data, array_flip(['quantity']));
                    if ($allowed !== $data) {
                        throw new AuthorizationException('Customers may only update order item quantity.');
                    }
                    $data = $allowed;
                } elseif ($isCustomer && $path === 'reviews') {
                    $existing = $service->findById($recordId);
                    if ((int) $existing['user_id'] !== (int) $authUser['id']) {
                        throw new AuthorizationException('Customers may only update their own reviews.');
                    }
                    $allowed = array_intersect_key($data, array_flip(['rating', 'comment']));
                    if ($allowed !== $data) {
                        throw new AuthorizationException('Customers may only update review rating or comment.');
                    }
                    $data = $allowed;
                }
                $service->update($recordId, $data);
                Flight::json(['data' => $service->findById($recordId)], 200);
            }, $logger);
        });

        Flight::route('DELETE /api/v1/' . $path . '/@id:[0-9]+', static function ($id) use ($path, $service, $logger, $auth, $roles, $writeRoles): void {
            if (isset($auth)) {
                $auth->requireAuthentication();
            }
            if (isset($roles)) {
                $roles->requireRoles($writeRoles)();
            }
            ApiResponse::run(static function () use ($path, $service, $id): void {
                $recordId = ApiRequest::positiveId($id);
                $authUser = Flight::get('auth_user');
                $isCustomer = is_array($authUser) && ($authUser['role'] ?? null) === 'customer';
                if ($isCustomer && $path === 'orders') {
                    $service->assertCustomerOwnsOrder($recordId, (int) $authUser['id']);
                } elseif ($isCustomer && $path === 'order-items') {
                    $service->assertCustomerOwnsItem($recordId, (int) $authUser['id']);
                } elseif ($isCustomer && $path === 'reviews') {
                    $existing = $service->findById($recordId);
                    if ((int) $existing['user_id'] !== (int) $authUser['id']) {
                        throw new AuthorizationException('Customers may only delete their own reviews.');
                    }
                }
                $service->delete($recordId);
                Flight::json(['message' => 'Record deleted.'], 200);
            }, $logger);
        });
    }
}
