<?php

declare(strict_types=1);

final class ApiApplication
{
    public static function register(PDO $pdo, ?WeatherService $weather = null, ?ApiLogger $logger = null): void
    {
        $logger = $logger ?? new ApiLogger();
        $jwt = new JwtService();
        $auth = new AuthMiddleware($jwt, $logger);
        $roles = new RoleMiddleware($logger);
        $requestLogger = new RequestLoggerMiddleware($logger);
        Flight::before('start', static function () use ($requestLogger): void {
            $requestLogger->start();
        });
        Flight::after('start', static function () use ($requestLogger): void {
            $requestLogger->finish();
        });
        Flight::map('error', static function (Throwable $exception) use ($logger): void {
            ApiErrorHandler::handle($exception, $logger);
        });
        Flight::map('notFound', static function (): void {
            ApiErrorHandler::notFound();
        });
        Flight::map('methodNotFound', static function ($route): void {
            $methods = is_object($route) && isset($route->methods) && is_array($route->methods)
                ? $route->methods
                : [];
            Flight::response()->header('Allow', implode(', ', $methods));
            Flight::json(['error' => 'The requested method is not allowed.'], 405);
        });

        $users = new UserDAO($pdo);
        $restaurants = new RestaurantDAO($pdo);
        $menuItems = new MenuItemDAO($pdo);
        $orders = new OrderDAO($pdo);
        $orderItems = new OrderItemDAO($pdo);
        $reviews = new ReviewDAO($pdo);

        AuthRoutes::register(new AuthService($users, $jwt), $logger, $jwt);
        UserRoutes::register(new UserService($users), $logger, $auth, $roles);
        RestaurantRoutes::register(new RestaurantService($restaurants), $logger, $auth, $roles);
        MenuItemRoutes::register(new MenuItemService($menuItems, $restaurants), $logger, $auth, $roles);
        OrderRoutes::register(new OrderService($orders, $users, $restaurants), $logger, $auth, $roles);
        OrderItemRoutes::register(new OrderItemService($orderItems, $orders, $menuItems), $logger, $auth, $roles);
        ReviewRoutes::register(new ReviewService($reviews, $users, $restaurants, $orders), $logger, $auth, $roles);
        WeatherRoutes::register($weather ?? new WeatherService(null, $logger), $logger);
        DocumentationRoutes::register($logger);
    }
}
