<?php

declare(strict_types=1);

final class JwtService
{
    private string $secret;
    private int $ttlSeconds;

    public function __construct(?string $secret = null, int $ttlSeconds = 3600)
    {
        $this->secret = $secret ?: $this->readSecret();
        $this->ttlSeconds = $ttlSeconds;
    }

    public function issue(array $claims): string
    {
        $now = time();
        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $payload = array_merge($claims, [
            'iat' => $now,
            'exp' => $now + $this->ttlSeconds,
        ]);

        $encodedHeader = $this->base64UrlEncode(json_encode($header, JSON_UNESCAPED_SLASHES));
        $encodedPayload = $this->base64UrlEncode(json_encode($payload, JSON_UNESCAPED_SLASHES));
        $signature = hash_hmac('sha256', $encodedHeader . '.' . $encodedPayload, $this->secret, true);

        return $encodedHeader . '.' . $encodedPayload . '.' . $this->base64UrlEncode($signature);
    }

    public function verify(string $token): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new RuntimeException('Invalid token.');
        }

        [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;
        $signature = $this->base64UrlDecode($encodedSignature);
        $expected = hash_hmac('sha256', $encodedHeader . '.' . $encodedPayload, $this->secret, true);
        if (!hash_equals($expected, $signature)) {
            throw new RuntimeException('Invalid token.');
        }

        $header = json_decode($this->base64UrlDecode($encodedHeader), true);
        $payload = json_decode($this->base64UrlDecode($encodedPayload), true);
        if (!is_array($header) || ($header['alg'] ?? null) !== 'HS256' || !is_array($payload)) {
            throw new RuntimeException('Invalid token.');
        }
        if (!isset($payload['exp']) || (int) $payload['exp'] < time()) {
            throw new RuntimeException('Token expired.');
        }
        if (!isset($payload['sub'], $payload['role'])) {
            throw new RuntimeException('Invalid token claims.');
        }

        return $payload;
    }

    private function readSecret(): string
    {
        $environmentSecret = getenv('EASYBITES_JWT_SECRET');
        if (is_string($environmentSecret) && strlen($environmentSecret) >= 32) {
            return $environmentSecret;
        }
        $path = __DIR__ . '/../config/config.php';
        if (is_file($path)) {
            $config = require $path;
            $secret = $config['jwt']['secret'] ?? null;
            if (is_string($secret) && strlen($secret) >= 32) {
                return $secret;
            }
        }

        throw new RuntimeException('A JWT signing secret is not configured.');
    }

    private function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private function base64UrlDecode(string $value): string
    {
        $padding = strlen($value) % 4;
        if ($padding > 0) {
            $value .= str_repeat('=', 4 - $padding);
        }

        return base64_decode(strtr($value, '-_', '+/'), true) ?: '';
    }
}
