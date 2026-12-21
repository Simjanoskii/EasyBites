(() => {
  const api = window.EasyBitesApiClient;
  const entities = ["users", "restaurants", "menu-items", "orders", "order-items", "reviews"];

  function makeService(path) {
    return {
      findAll: () => api.request(path),
      findById: (id) => api.request(`${path}/${id}`),
      create: (data) => api.request(path, { method: "POST", body: JSON.stringify(data) }),
      update: (id, data) => api.request(`${path}/${id}`, { method: "PUT", body: JSON.stringify(data) }),
      remove: (id) => api.request(`${path}/${id}`, { method: "DELETE" })
    };
  }

  window.EasyBitesEntityServices = Object.fromEntries(
    entities.map((entity) => [entity, makeService(entity)])
  );
})();
