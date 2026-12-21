(() => {
  async function placeOrder({ userId, restaurantId, items, deliveryAddress }) {
    let orderId = null;
    try {
      const order = await window.EasyBitesEntityServices.orders.create({
        user_id: userId,
        restaurant_id: restaurantId,
        status: "pending",
        delivery_address: deliveryAddress
      });
      orderId = order.id;

      for (const item of items) {
        await window.EasyBitesEntityServices["order-items"].create({
          order_id: orderId,
          menu_item_id: item.id,
          quantity: item.quantity
        });
      }

      return order;
    } catch (error) {
      if (orderId !== null) {
        try {
          await window.EasyBitesEntityServices.orders.remove(orderId);
        } catch (cleanupError) {
          const reason = typeof error?.message === "string" ? error.message : "The order request failed.";
          const cleanupReason = typeof cleanupError?.message === "string"
            ? cleanupError.message
            : "The incomplete order could not be removed.";
          throw new Error(`${reason} The incomplete order could not be removed: ${cleanupReason}`);
        }
      }
      throw error;
    }
  }

  window.EasyBitesCheckoutService = { placeOrder };
})();
