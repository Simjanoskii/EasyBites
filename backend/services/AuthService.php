<?php

declare(strict_types=1);

final class AuthService
{
    public function __construct(private UserDAO $dao, private JwtService $jwt)
    {
    }

    public function register(array $data): array
    {
        InputValidator::assertAllowedFields($data, ['full_name', 'email', 'password']);
        $fullName = InputValidator::text($data['full_name'] ?? null, 'full_name', 120);
        $email = InputValidator::text($data['email'] ?? null, 'email', 254);
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('email must be a valid email address.');
        }
        $password = $data['password'] ?? null;
        if (!is_string($password) || strlen($password) < 8 || strlen($password) > 128) {
            throw new InvalidArgumentException('password must be between 8 and 128 characters.');
        }
        if ($this->dao->findByEmail($email) !== null) {
            throw new InvalidArgumentException('An account with this email already exists.');
        }

        $id = $this->dao->create([
            'full_name' => $fullName,
            'email' => strtolower($email),
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'role' => 'customer',
        ]);
        $record = $this->dao->findById($id);

        return $this->present($record);
    }

    public function login(array $data): array
    {
        InputValidator::assertAllowedFields($data, ['email', 'password']);
        $email = InputValidator::text($data['email'] ?? null, 'email', 254);
        $password = $data['password'] ?? null;
        if (!is_string($password)) {
            throw new InvalidArgumentException('password is required.');
        }

        $record = $this->dao->findByEmail($email);
        if ($record === null || !password_verify($password, (string) $record['password_hash'])) {
            throw new AuthenticationException('Invalid email or password.');
        }

        $user = $this->present($record);
        $token = $this->jwt->issue([
            'sub' => (string) $record['id'],
            'role' => (string) $record['role'],
            'email' => (string) $record['email'],
        ]);

        return ['token' => $token, 'user' => $user];
    }

    private function present(array $record): array
    {
        unset($record['password_hash']);
        return $record;
    }
}
