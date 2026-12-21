const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/services/checkout-service.js"), "utf8");

function createService(entities) {
  const window = { EasyBitesEntityServices: entities };
  vm.runInNewContext(source, { window });
  return window.EasyBitesCheckoutService;
}

test("places an order with API-derived prices and no client unit price", async () => {
  const calls = [];
  const service = createService({
    orders: {
      create: async (data) => {
        calls.push(["order", data]);
        return { id: 41 };
      },
      remove: async (id) => calls.push(["remove", id])
    },
    "order-items": {
      create: async (data) => calls.push(["item", data])
    }
  });

  await service.placeOrder({
    userId: 7,
    restaurantId: 3,
    deliveryAddress: "Sarajevo",
    items: [{ id: 12, price: 99, quantity: 2 }]
  });

  assert.equal(JSON.stringify(calls), JSON.stringify([
    ["order", {
      user_id: 7,
      restaurant_id: 3,
      status: "pending",
      delivery_address: "Sarajevo"
    }],
    ["item", {
      order_id: 41,
      menu_item_id: 12,
      quantity: 2
    }]
  ]));
});

test("removes a partially created order when an order item fails", async () => {
  const calls = [];
  const service = createService({
    orders: {
      create: async () => ({ id: 41 }),
      remove: async (id) => calls.push(["remove", id])
    },
    "order-items": {
      create: async () => {
        throw new Error("Item creation failed.");
      }
    }
  });

  await assert.rejects(service.placeOrder({
    userId: 7,
    restaurantId: 3,
    deliveryAddress: "Sarajevo",
    items: [{ id: 12, price: 99, quantity: 2 }]
  }), /Item creation failed/);
  assert.deepEqual(calls, [["remove", 41]]);
});

test("reports cleanup failure instead of hiding a partial order", async () => {
  const service = createService({
    orders: {
      create: async () => ({ id: 41 }),
      remove: async () => {
        throw new Error("Delete failed.");
      }
    },
    "order-items": {
      create: async () => {
        throw new Error("Item creation failed.");
      }
    }
  });

  await assert.rejects(service.placeOrder({
    userId: 7,
    restaurantId: 3,
    deliveryAddress: "Sarajevo",
    items: [{ id: 12, price: 99, quantity: 2 }]
  }), /Item creation failed.*incomplete order could not be removed: Delete failed/);
});
