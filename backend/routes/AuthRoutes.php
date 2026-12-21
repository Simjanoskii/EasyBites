<?php

declare(strict_types=1);

use OpenApi\Attributes as OA;

#[OA\Post(
    path: '/api/v1/auth/register',
    tags: ['Authentication'],
    summary: 'Register a customer account',
    security: [],
    requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/AuthRegister')),
    responses: [
        new OA\Response(response: 201, description: 'Registered user.'),
        new OA\Response(response: 400, description: 'Invalid registration data.'),
        new OA\Response(ref: '#/components/responses/Unauthorized', response: '401'),
    ]
)]
#[OA\Post(
    path: '/api/v1/auth/login',
    tags: ['Authentication'],
    summary: 'Login and receive a JWT',
    security: [],
    requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/AuthCredentials')),
    responses: [
        new OA\Response(response: 200, description: 'JWT and user profile.', content: new OA\JsonContent(ref: '#/components/schemas/AuthLoginEnvelope')),
        new OA\Response(ref: '#/components/responses/Unauthorized', response: '401'),
    ]
)]
final class AuthRoutes
{
    public static function register(AuthService $service, ApiLogger $logger, JwtService $jwt): void
    {
        Flight::route('POST /api/v1/auth/register', static function () use ($service, $logger): void {
            ApiResponse::run(static function () use ($service): void {
                $user = $service->register(ApiRequest::jsonObject());
                Flight::json(['data' => $user], 201);
            }, $logger);
            if (Flight::response()->status() === 201) {
                $logger->info('Successful customer registration');
            }
        });

        Flight::route('POST /api/v1/auth/login', static function () use ($service, $logger): void {
            ApiResponse::run(static function () use ($service): void {
                $data = $service->login(ApiRequest::jsonObject());
                Flight::json(['data' => $data], 200);
            }, $logger);
            if (Flight::response()->status() === 200) {
                $logger->info('Successful login');
            }
        });
    }
}
