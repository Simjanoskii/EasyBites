<?php

declare(strict_types=1);

require_once __DIR__ . '/EntityService.php';
require_once __DIR__ . '/InputValidator.php';

final class OrderItemService extends EntityService
{
    private OrderDAO $orders;
    private MenuItemDAO $menuItems;

    public function __construct(OrderItemDAO $dao, OrderDAO $orders, MenuItemDAO $menuItems)
    {
        parent::__construct($dao);
        $this->orders = $orders;
        $this->menuItems = $menuItems;
    }

    public function create(array $data): int
    {
        $this->assertAllowedFieldsForCreate($data);
        $id = parent::create($data);
        $this->refreshOrderTotal((int) $data['order_id']);
        return $id;
    }

    public function update(int $id, array $data): void
    {
        parent::update($id, $data);
        $existing = $this->getDao()->findById($id);
        if ($existing !== null) {
            $this->refreshOrderTotal((int) $existing['order_id']);
        }
    }

    public function delete(int $id): void
    {
        $existing = $this->getDao()->findById($id);
        parent::delete($id);
        if ($existing !== null) {
            $this->refreshOrderTotal((int) $existing['order_id']);
        }
    }

    private function assertAllowedFieldsForCreate(array $data): void
    {
        InputValidator::assertAllowedFields($data, ['order_id', 'menu_item_id', 'quantity']);
    }

    private function refreshOrderTotal(int $orderId): void
    {
        $dao = $this->getDao();
        if (!$dao instanceof OrderItemDAO) {
            throw new RuntimeException('Invalid order item DAO.');
        }
        $total = number_format($dao->sumForOrder($orderId), 2, '.', '');
        $this->orders->update($orderId, ['total' => $total]);
    }

    public function findAllForUser(int $userId): array
    {
        $dao = $this->getDao();
        if (!$dao instanceof OrderItemDAO) {
            throw new RuntimeException('Invalid order item DAO.');
        }
        return array_map([$this, 'present'], $dao->findAllForUser($userId));
    }

    public function findByIdForUser(int $id, int $userId): array
    {
        $dao = $this->getDao();
        if (!$dao instanceof OrderItemDAO) {
            throw new RuntimeException('Invalid order item DAO.');
        }
        $record = $dao->findByIdForUser($id, $userId);
        if ($record === null) {
            throw new AuthorizationException('You do not have permission to access this order item.');
        }
        return $this->present($record);
    }

    public function assertCustomerOwnsOrder(int $orderId, int $userId): void
    {
        $order = $this->orders->findById($orderId);
        if ($order === null) {
            throw new OutOfBoundsException('The requested record was not found.');
        }
        if ((int) $order['user_id'] !== $userId) {
            throw new AuthorizationException('You do not have permission to modify this order.');
        }
    }

    public function assertCustomerOwnsItem(int $itemId, int $userId): void
    {
        $this->findByIdForUser($itemId, $userId);
    }

    protected function validate(array $data, bool $creating): array
    {
        InputValidator::assertAllowedFields($data, $creating
            ? ['order_id', 'menu_item_id', 'quantity']
            : ['menu_item_id', 'quantity']);
        if ($creating) {
            foreach (['order_id', 'menu_item_id', 'quantity'] as $required) {
                if (!array_key_exists($required, $data)) {
                    throw new InvalidArgumentException(sprintf('%s is required.', $required));
                }
            }
        }
        if ($data === []) {
            throw new InvalidArgumentException('At least one field is required.');
        }

        $record = [];
        foreach (['order_id' => $this->orders, 'menu_item_id' => $this->menuItems] as $field => $dao) {
            if (array_key_exists($field, $data)) {
                $id = InputValidator::integer($data[$field], $field);
                InputValidator::assertRecordExists($dao, $id, $field);
                $record[$field] = $id;
            }
        }
        if (array_key_exists('quantity', $data)) {
            $record['quantity'] = InputValidator::integer($data['quantity'], 'quantity', 1, 32767);
        }
        if ($creating) {
            $menuItem = $this->menuItems->findById((int) $record['menu_item_id']);
            if ($menuItem === null) {
                throw new OutOfBoundsException('The requested menu item was not found.');
            }
            $record['unit_price'] = InputValidator::money($menuItem['price'], 'unit_price');
        }

        return $record;
    }
}
