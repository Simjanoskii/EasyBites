<?php

declare(strict_types=1);

require_once __DIR__ . '/BaseDAO.php';

final class OrderItemDAO extends BaseDAO
{
    public function __construct(PDO $pdo)
    {
        parent::__construct($pdo, 'order_items', 'id', [
            'order_id',
            'menu_item_id',
            'quantity',
            'unit_price',
        ]);
    }

    public function findAllForUser(int $userId): array
    {
        $statement = $this->pdo->prepare(
            'SELECT oi.* FROM order_items oi
             INNER JOIN orders o ON o.id = oi.order_id
             WHERE o.user_id = :user_id
             ORDER BY oi.id ASC'
        );
        $statement->execute(['user_id' => $userId]);
        return $statement->fetchAll();
    }

    public function findByIdForUser(int $id, int $userId): ?array
    {
        $statement = $this->pdo->prepare(
            'SELECT oi.* FROM order_items oi
             INNER JOIN orders o ON o.id = oi.order_id
             WHERE oi.id = :item_id AND o.user_id = :user_id
             LIMIT 1'
        );
        $statement->execute(['item_id' => $id, 'user_id' => $userId]);
        $record = $statement->fetch();
        return $record === false ? null : $record;
    }

    public function sumForOrder(int $orderId): float
    {
        $statement = $this->pdo->prepare(
            'SELECT COALESCE(SUM(quantity * unit_price), 0)
             FROM order_items
             WHERE order_id = :order_id'
        );
        $statement->execute(['order_id' => $orderId]);
        return (float) $statement->fetchColumn();
    }
}
