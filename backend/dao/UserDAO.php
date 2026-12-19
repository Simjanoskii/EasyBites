<?php

declare(strict_types=1);

require_once __DIR__ . '/BaseDAO.php';

final class UserDAO extends BaseDAO
{
    public function __construct(PDO $pdo)
    {
        parent::__construct($pdo, 'users', 'id', [
            'full_name',
            'email',
            'password_hash',
            'role',
        ]);
    }

    public function findByEmail(string $email): ?array
    {
        $statement = $this->pdo->prepare(
            'SELECT * FROM users WHERE email = :email LIMIT 1'
        );
        $statement->execute(['email' => strtolower(trim($email))]);
        $record = $statement->fetch();

        return $record === false ? null : $record;
    }
}
