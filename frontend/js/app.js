let restaurants = [];

const pageSections = new Map(
  [...document.querySelectorAll("main#spapp > section[data-load]")]
    .map((section) => [section.id.replace(/^page-/, ""), section])
);
const pageNames = [...pageSections.keys()];
const viewLoads = new Map();
const cart = new Map();
const favoriteRestaurantIds = new Set();
let selectedRestaurant = restaurants[0];
let selectedCategory = "All";
let searchTerm = "";
let authMode = "login";
let toastTimer;
let weatherStarted = false;
let activePage = null;
let navigationSequence = 0;

const cartCount = document.querySelector("#cart-count");
const toast = document.querySelector("#toast");

async function loadPageView(page) {
  const section = pageSections.get(page);
  if (!section) return false;
  if (section.dataset.loaded === "true") return true;
  if (viewLoads.has(page)) return viewLoads.get(page);

  section.setAttribute("aria-busy", "true");
  section.innerHTML = '<p class="page-loading" role="status">Loading this view…</p>';
  const request = fetch(new URL(section.dataset.load, new URL("views/", document.baseURI)), {
    headers: { Accept: "text/html" }
  }).then(async (response) => {
    if (!response.ok) throw new Error(`View request failed with status ${response.status}.`);
    const markup = await response.text();
    if (!markup.trim()) throw new Error("The requested view is empty.");
    section.innerHTML = markup;
    section.dataset.loaded = "true";
    return true;
  }).catch((error) => {
    console.error(`Could not load the ${page} view.`, error);
    section.innerHTML = `
      <div class="page-load-error" role="alert">
        <p>This page could not be loaded. Check your connection and try again.</p>
        <button class="primary-button" type="button" data-retry-view="${page}">Try again</button>
      </div>`;
    return false;
  }).finally(() => {
    section.setAttribute("aria-busy", "false");
    viewLoads.delete(page);
  });
  viewLoads.set(page, request);
  return request;
}

function showWeatherError() {
  const status = document.querySelector("#weather-status");
  const content = document.querySelector("#weather-content");
  const error = document.querySelector("#weather-error");
  if (!status || !content || !error) return;
  status.textContent = "";
  content.classList.add("hidden");
  error.classList.remove("hidden");
}

async function loadWeather() {
  const status = document.querySelector("#weather-status");
  const content = document.querySelector("#weather-content");
  const error = document.querySelector("#weather-error");
  const retry = document.querySelector("#weather-retry");
  if (!status || !content || !error || !retry) return;

  status.textContent = "Checking the latest conditions…";
  content.classList.add("hidden");
  error.classList.add("hidden");
  retry.disabled = true;

  try {
    const weather = await window.EasyBitesWeatherService.getSarajevoWeather();
    document.querySelector("#weather-condition").textContent = weather.current.condition;
    document.querySelector("#weather-temperature").textContent = `${weather.current.temperature_c}°C`;
    document.querySelector("#weather-feels-like").textContent = `${weather.current.feels_like_c}°C`;
    document.querySelector("#weather-rain").textContent = `${weather.current.precipitation_mm} mm`;
    document.querySelector("#weather-wind").textContent = `${weather.current.wind_speed_kmh} km/h`;
    document.querySelector("#weather-dining-tip").textContent = weather.dining_tip;
    status.textContent = `Current conditions in ${weather.location.name}.`;
    content.classList.remove("hidden");
  } catch {
    showWeatherError();
  } finally {
    retry.disabled = false;
  }
}

function formatPrice(price) {
  return `KM ${price.toFixed(2)}`;
}

async function loadRestaurants() {
  try {
    const records = await window.EasyBitesEntityServices.restaurants.findAll();
    restaurants = records.map((record, index) => ({
      id: record.id,
      name: record.name,
      cuisine: record.description || "Neighbourhood favourite",
      category: "Local",
      rating: "New",
      time: "25–40 min",
      fee: "KM 2.00",
      badge: "LOCAL PICK",
      emoji: ["🥙", "🍕", "🥗", "🍔", "🍰", "🍢"][index % 6],
      art: ["terracotta", "yellow", "sage", "rose", "violet", "blue"][index % 6],
      menu: []
    })).filter((restaurant) => restaurant.id);
  } catch (error) {
    restaurants = [];
    showToast(error.message);
  }
  renderRestaurants();
}

async function loadRestaurantMenu(restaurantId) {
  const records = await window.EasyBitesEntityServices["menu-items"].findAll();
  return records
    .filter((item) => Number(item.restaurant_id) === Number(restaurantId) && Number(item.is_available) === 1)
    .map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description || "",
      price: Number(item.price)
    }));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2300);
}

function renderRestaurants() {
  const restaurantGrid = document.querySelector("#restaurant-grid");
  if (!restaurantGrid) return;

  const visibleRestaurants = restaurants.filter((restaurant) => {
    const matchesCategory = selectedCategory === "All" || restaurant.category === selectedCategory;
    const searchable = `${restaurant.name} ${restaurant.cuisine} ${restaurant.menu.map((item) => item.name).join(" ")}`.toLowerCase();
    return matchesCategory && searchable.includes(searchTerm);
  });

  restaurantGrid.innerHTML = visibleRestaurants.map((restaurant) => {
    const isFavorite = favoriteRestaurantIds.has(restaurant.id);
    return `
      <article class="restaurant-card">
        <a class="restaurant-card-link" href="#restaurant" data-restaurant="${Number(restaurant.id)}" aria-label="View ${escapeHtml(restaurant.name)} menu">
          <div class="restaurant-image image-${restaurant.art}">
            <span class="restaurant-badge">${restaurant.badge}</span>
            <span class="food-emoji" aria-hidden="true">${restaurant.emoji}</span>
          </div>
          <div class="restaurant-info">
            <div class="restaurant-title-line"><h3>${escapeHtml(restaurant.name)}</h3><span class="rating"><span>★</span>${escapeHtml(restaurant.rating)}</span></div>
            <p class="restaurant-cuisine">${escapeHtml(restaurant.cuisine)}</p>
            <div class="restaurant-meta"><span>${restaurant.time}</span><span>${restaurant.fee} delivery</span></div>
          </div>
        </a>
        <button class="favorite-button${isFavorite ? " is-favorite" : ""}" type="button" data-favorite="${Number(restaurant.id)}" aria-label="${isFavorite ? "Remove" : "Save"} ${escapeHtml(restaurant.name)} ${isFavorite ? "from" : "to"} favourites" aria-pressed="${isFavorite}">${isFavorite ? "♥" : "♡"}</button>
      </article>`;
  }).join("");
  document.querySelector("#empty-restaurants").classList.toggle("hidden", visibleRestaurants.length > 0);
}

function updateCartCount() {
  const count = [...cart.values()].reduce((total, item) => total + item.quantity, 0);
  cartCount.textContent = String(count);
}

function addToCart(restaurant, menuItem) {
  const key = `${Number(restaurant.id)}:${Number(menuItem.id)}`;
  const existing = cart.get(key);
  cart.set(key, { ...menuItem, restaurant, quantity: (existing?.quantity ?? 0) + 1 });
  updateCartCount();
  showToast(`${menuItem.name} added to your basket`);
}

function renderRestaurantDetail() {
  const detail = document.querySelector("#restaurant-detail");
  if (!detail || !selectedRestaurant) return;
  detail.innerHTML = `
    <div class="restaurant-detail-heading">
      <div class="restaurant-detail-art image-${selectedRestaurant.art}">${selectedRestaurant.emoji}</div>
      <div><span class="section-kicker">${escapeHtml(selectedRestaurant.badge)}</span><h1 id="restaurant-detail-title" tabindex="-1">${escapeHtml(selectedRestaurant.name)}</h1><p>${escapeHtml(selectedRestaurant.cuisine)}</p><div class="detail-meta"><span>★ ${escapeHtml(selectedRestaurant.rating)}</span><span>${escapeHtml(selectedRestaurant.time)}</span><span>${escapeHtml(selectedRestaurant.fee)} delivery</span></div></div>
    </div>
    <p class="demo-note">Menu items are loaded from the EasyBites API.</p>
    <h2 class="menu-title">A little something for you</h2>
    <div class="menu-list">${selectedRestaurant.menu.map((item, index) => `
      <article class="menu-item"><div class="menu-item-copy"><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.description)}</p></div><span class="menu-item-price">${formatPrice(item.price)}</span><button class="add-button" type="button" data-add-item="${index}" aria-label="Add ${escapeHtml(item.name)} to basket">+</button></article>`).join("")}</div>`;
}

async function openRestaurant(restaurantId) {
  selectedRestaurant = restaurants.find((restaurant) => restaurant.id === Number(restaurantId));
  if (!selectedRestaurant) return;
  try {
    selectedRestaurant.menu = await loadRestaurantMenu(selectedRestaurant.id);
  } catch (error) {
    selectedRestaurant.menu = [];
    showToast(error.message);
  }
  await navigate("restaurant", true);
  document.querySelector("#restaurant-detail-title")?.focus({ preventScroll: true });
}

function renderCart() {
  const content = document.querySelector("#cart-content");
  if (!content) return;
  const items = [...cart.entries()];
  if (items.length === 0) {
    content.innerHTML = `<div class="cart-empty"><span>🧺</span><h2>Your basket's looking a little empty</h2><p>Let's find something delicious around the corner.</p><button class="primary-button" type="button" data-page-link="home">Explore restaurants</button></div>`;
    return;
  }
  const total = items.reduce((sum, [, item]) => sum + item.price * item.quantity, 0);
  content.innerHTML = `
    <div class="cart-list">${items.map(([key, item]) => `
      <div class="cart-row"><div class="cart-row-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.restaurant.name)} · ${formatPrice(item.price)} each</small></div>
      <div class="quantity-control"><button type="button" data-quantity="-1" data-key="${escapeHtml(key)}" aria-label="Remove one ${escapeHtml(item.name)}">−</button><span>${item.quantity}</span><button type="button" data-quantity="1" data-key="${escapeHtml(key)}" aria-label="Add one ${escapeHtml(item.name)}">+</button></div>
      <strong>${formatPrice(item.price * item.quantity)}</strong></div>`).join("")}</div>
    <div class="cart-summary"><span>Subtotal</span><span>${formatPrice(total)}</span></div>
    <button class="primary-button checkout-button" type="button" id="checkout-button">Continue to checkout <span>→</span></button>
    <p class="demo-note">Checkout creates an API-backed order and order items.</p>`;
}

async function navigate(requestedPage, pushHistory = false) {
  const page = pageSections.has(requestedPage) ? requestedPage : "error_404";
  const user = window.EasyBitesAuthService?.getCurrentUser();
  if (page === "orders" && !user) {
    showToast("Sign in to view your orders.");
    navigate("auth", true);
    return;
  }
  if (page === "admin" && (!user || user.role !== "admin")) {
    showToast(user ? "Administrator permission is required." : "Sign in as an administrator.");
    navigate(user ? "profile" : "auth", true);
    return;
  }
  const sequence = ++navigationSequence;
  if (page !== requestedPage) {
    window.history.replaceState({ page }, "", `#${page}`);
  } else if (pushHistory && window.location.hash !== `#${page}`) {
    window.history.pushState({ page }, "", `#${page}`);
  }

  await loadPageView(page);
  if (sequence !== navigationSequence) return;

  document.querySelectorAll(".page").forEach((section) => section.classList.remove("active"));
  const activeSection = pageSections.get(page);
  activeSection.classList.add("active");
  activePage = page;

  document.querySelectorAll(".nav-link").forEach((link) => {
    const selected = link.dataset.page === page;
    link.classList.toggle("active", selected);
    if (selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.querySelector("#main-nav").classList.remove("is-open");
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  document.querySelector("#menu-toggle").setAttribute("aria-label", "Open navigation");
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  window.scrollTo({ top: 0, behavior });

  if (page === "home") {
    if (restaurants.length === 0) {
      loadRestaurants();
    } else {
      renderRestaurants();
    }
    if (!weatherStarted) {
      weatherStarted = true;
      loadWeather();
    }
  } else if (page === "restaurant") {
    renderRestaurantDetail();
  } else if (page === "cart") {
    renderCart();
  } else if (page === "auth") {
    setAuthMode(authMode);
  } else if (page === "profile") {
    renderProfile();
  } else if (page === "orders") {
    loadUserOrders();
  } else if (page === "admin") {
    loadAdminData();
  }
}

function setAuthMode(mode) {
  authMode = mode;
  const title = document.querySelector("#auth-title");
  const form = document.querySelector("#auth-form");
  if (!title || !form) return;

  document.querySelectorAll("[data-auth-mode]").forEach((button) => button.classList.toggle("selected", button.dataset.authMode === mode));
  title.textContent = mode === "login" ? "Welcome back." : "Come on in.";
  document.querySelector(".auth-intro").textContent = mode === "login"
    ? "Sign in to get a little closer to your local favourites."
    : "Create an account and keep your neighbourhood favourites close.";
  form.querySelector("button").innerHTML = mode === "login" ? 'Sign in <span>→</span>' : 'Create account <span>→</span>';
  document.querySelector("#auth-password").autocomplete = mode === "login" ? "current-password" : "new-password";
  const nameField = document.querySelector(".register-name-field");
  const nameInput = document.querySelector("#auth-name");
  nameField.classList.toggle("hidden", mode !== "register");
  nameInput.required = mode === "register";
}

function renderProfile() {
  const card = document.querySelector(".profile-card");
  const user = window.EasyBitesAuthService.getCurrentUser();
  if (!card) return;
  if (user) {
    card.innerHTML = `
      <div class="profile-avatar">${(user.full_name || "E").charAt(0).toUpperCase()}</div>
      <div><h2>Welcome, ${escapeHtml(user.full_name)}.</h2><p>${escapeHtml(user.email)} · ${escapeHtml(user.role)}</p></div>
      <button class="primary-button" type="button" id="logout-button">Sign out</button>`;
  } else {
    card.innerHTML = `
      <div class="profile-avatar">M</div>
      <div><h2>Welcome, neighbour!</h2><p>Sign in to save your details and find your favourites.</p></div>
      <button class="primary-button" type="button" data-page-link="auth">Sign in</button>`;
  }
  const rolePreview = document.querySelector(".role-preview");
  if (rolePreview) rolePreview.classList.toggle("hidden", !user || user.role !== "admin");
}

async function loadUserOrders() {
  const content = document.querySelector("#orders-title")?.parentElement;
  if (!content) return;
  const user = window.EasyBitesAuthService.getCurrentUser();
  if (!user) return;
  try {
    const orders = await window.EasyBitesEntityServices.orders.findAll();
    const ownOrders = orders.filter((order) => Number(order.user_id) === Number(user.id));
    content.querySelectorAll(".order-card, .delivery-progress").forEach((node) => node.remove());
    content.insertAdjacentHTML("beforeend", ownOrders.map((order) => `
      <div class="order-card"><div class="order-details"><span class="order-status"><i></i>${escapeHtml(order.status)}</span><h2>Order #${order.id}</h2><p>Restaurant ${order.restaurant_id}</p><small>${escapeHtml(order.delivery_address)}</small></div><strong class="order-total">${formatPrice(Number(order.total))}</strong></div>
    `).join("") || '<p class="demo-note">You have no API-backed orders yet.</p>');
  } catch (error) {
    showToast(error.message);
  }
}

async function loadAdminData() {
  const user = window.EasyBitesAuthService.getCurrentUser();
  if (!user || user.role !== "admin") {
    showToast("Administrator permission is required.");
    return;
  }
  try {
    const [restaurantsData, menuItemsData, usersData, ordersData, orderItemsData, reviewsData] = await Promise.all([
      window.EasyBitesEntityServices.restaurants.findAll(),
      window.EasyBitesEntityServices["menu-items"].findAll(),
      window.EasyBitesEntityServices.users.findAll(),
      window.EasyBitesEntityServices.orders.findAll(),
      window.EasyBitesEntityServices["order-items"].findAll(),
      window.EasyBitesEntityServices.reviews.findAll()
    ]);
    const banner = document.querySelector(".admin-demo-banner");
    if (banner) banner.innerHTML = '<span>✓</span><p><strong>API-backed workspace.</strong> Restaurant, user, order, and review data is loaded from the REST API.</p>';
    const stats = document.querySelectorAll(".admin-stat strong");
    if (stats[0]) stats[0].textContent = String(restaurantsData.length);
    if (stats[1]) stats[1].textContent = String(ordersData.length);
    if (stats[2]) stats[2].textContent = String(usersData.filter((user) => user.role === "customer").length);
    if (stats[3]) stats[3].textContent = String(reviewsData.length);
    const activity = document.querySelector(".admin-panel .activity-row")?.parentElement;
    if (activity) activity.innerHTML = ordersData.slice(0, 5).map((order) => `
      <div class="activity-row"><span class="activity-icon">🛍️</span><span><strong>#EB-${order.id}</strong><small>User ${order.user_id} · Restaurant ${order.restaurant_id}</small></span><b>${escapeHtml(order.status)}</b></div>`).join("") || '<div class="activity-row"><span>No API-backed orders yet.</span></div>';

    const restaurantRows = document.querySelector("#admin-panel-restaurants tbody");
    if (restaurantRows) restaurantRows.innerHTML = restaurantsData.map((item) => `
      <tr><td><strong>${escapeHtml(item.name)}</strong></td><td>${escapeHtml(item.description || "")}</td><td>${escapeHtml(item.address)}</td><td><span class="table-status ${Number(item.is_active) ? "active-status" : "paused-status"}">${Number(item.is_active) ? "Active" : "Paused"}</span></td><td><button class="table-action" data-admin-action="edit" data-entity="restaurant" data-id="${item.id}">Edit</button><button class="table-action danger-action" data-admin-action="delete" data-entity="restaurant" data-id="${item.id}">Delete</button></td></tr>`).join("");
    const menuRows = document.querySelector("#admin-panel-menu-items tbody");
    if (menuRows) menuRows.innerHTML = menuItemsData.map((item) => `
      <tr><td><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.description || "")}</small></td><td>Restaurant ${item.restaurant_id}</td><td>${formatPrice(Number(item.price))}</td><td><span class="table-status ${Number(item.is_available) ? "active-status" : "paused-status"}">${Number(item.is_available) ? "Available" : "Unavailable"}</span></td><td><button class="table-action" data-admin-action="edit" data-entity="menu item" data-id="${item.id}">Edit</button><button class="table-action danger-action" data-admin-action="delete" data-entity="menu item" data-id="${item.id}">Delete</button></td></tr>`).join("");
    const orderRows = document.querySelector("#admin-panel-orders tbody");
    if (orderRows) orderRows.innerHTML = ordersData.map((order) => {
      const lineCount = orderItemsData.filter((item) => Number(item.order_id) === Number(order.id)).length;
      return `<tr><td><strong>#EB-${order.id}</strong></td><td>User ${order.user_id}</td><td>Restaurant ${order.restaurant_id}</td><td>${formatPrice(Number(order.total))}</td><td><span class="table-status">${escapeHtml(order.status)}</span></td><td><button class="table-action" data-admin-action="edit" data-entity="order" data-id="${order.id}">Update (${lineCount} items)</button><button class="table-action danger-action" data-admin-action="delete" data-entity="order" data-id="${order.id}">Delete</button></td></tr>`;
    }).join("");
    const orderItemRows = document.querySelector("#admin-panel-order-items tbody");
    if (orderItemRows) orderItemRows.innerHTML = orderItemsData.map((item) => `
      <tr><td>Order ${item.order_id}</td><td>Menu item ${item.menu_item_id}</td><td>${item.quantity}</td><td>${formatPrice(Number(item.unit_price))}</td><td><button class="table-action" data-admin-action="edit" data-entity="order item" data-id="${item.id}">Edit</button><button class="table-action danger-action" data-admin-action="delete" data-entity="order item" data-id="${item.id}">Delete</button></td></tr>`).join("") || '<tr><td colspan="5">No API-backed order items yet.</td></tr>';
    const userRows = document.querySelector("#admin-panel-users tbody");
    if (userRows) userRows.innerHTML = usersData.map((user) => `
      <tr><td><strong>${escapeHtml(user.full_name)}</strong></td><td>${escapeHtml(user.email)}</td><td><span class="table-status ${user.role === "admin" ? "admin-role" : "customer-role"}">${escapeHtml(user.role)}</span></td><td></td><td><button class="table-action" data-admin-action="edit" data-entity="user" data-id="${user.id}">Edit</button><button class="table-action danger-action" data-admin-action="delete" data-entity="user" data-id="${user.id}">Delete</button></td></tr>`).join("");
    const reviewList = document.querySelector(".review-list");
    if (reviewList) reviewList.innerHTML = reviewsData.map((review) => `
      <article class="review-item"><div class="review-topline"><strong>User ${review.user_id} <span>${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</span></strong><small>Restaurant ${review.restaurant_id}</small></div><p>${escapeHtml(review.comment || "")}</p><div><button class="table-action" data-admin-action="edit" data-entity="review" data-id="${review.id}">Edit</button><button class="table-action danger-action" data-admin-action="delete" data-entity="review" data-id="${review.id}">Remove</button></div></article>`).join("");
  } catch (error) {
    showToast(error.message);
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

async function manageAdminEntity(action, entity, id) {
  const serviceKey = entity === "menu item" ? "menu-items"
    : entity === "order item" ? "order-items"
    : `${entity}s`;
  const service = window.EasyBitesEntityServices[serviceKey];
  if (!service) {
    showToast("This entity is not available through the API service.");
    return;
  }
  try {
    if (action === "delete") {
      if (!window.confirm(`Delete ${entity} ${id}?`)) return;
      await service.remove(Number(id));
      showToast(`${entity} deleted through the API.`);
    } else {
      const promptText = action === "add"
        ? `Enter JSON fields to create ${entity}`
        : `Enter JSON fields to update ${entity} ${id}`;
      const entered = window.prompt(promptText, "{}");
      if (!entered) return;
      const data = JSON.parse(entered);
      if (action === "add") await service.create(data);
      else await service.update(Number(id), data);
      showToast(`${entity} ${action === "add" ? "created" : "updated"} through the API.`);
    }
    await loadAdminData();
  } catch (error) {
    showToast(error instanceof SyntaxError ? "Enter valid JSON fields." : error.message);
  }
}

async function checkout() {
  const user = window.EasyBitesAuthService.getCurrentUser();
  if (!user) {
    navigate("auth", true);
    showToast("Sign in before placing an order.");
    return;
  }
  const items = [...cart.values()];
  if (items.length === 0) {
    showToast("Your basket is empty.");
    return;
  }
  const restaurantId = items[0].restaurant.id;
  if (items.some((item) => item.restaurant.id !== restaurantId)) {
    showToast("Please order from one restaurant at a time.");
    return;
  }
  try {
    await window.EasyBitesCheckoutService.placeOrder({
      userId: user.id,
      restaurantId,
      items,
      deliveryAddress: "Sarajevo"
    });
    cart.clear();
    updateCartCount();
    renderCart();
    showToast("Order placed through the EasyBites API.");
  } catch (error) {
    showToast(error.message);
  }
}

function selectAdminView(view, moveFocus = false) {
  const tabs = [...document.querySelectorAll(".admin-tabs [role='tab']")];
  tabs.forEach((tab) => {
    const selected = tab.getAttribute("data-admin-view") === view;
    tab.classList.toggle("selected", selected);
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && moveFocus) tab.focus();
  });
  document.querySelectorAll("[data-admin-panel]").forEach((panel) => {
    panel.classList.toggle("active", panel.getAttribute("data-admin-panel") === view);
  });
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const retryView = target.closest("[data-retry-view]");
  if (retryView) {
    const page = retryView.getAttribute("data-retry-view");
    if (page) navigate(page);
    return;
  }

  const pageLink = target.closest("[data-page-link]");
  if (pageLink) {
    event.preventDefault();
    navigate(pageLink.getAttribute("data-page-link"), true);
    return;
  }

  const navLink = target.closest("[data-page]");
  if (navLink) {
    event.preventDefault();
    navigate(navLink.getAttribute("data-page"), true);
    return;
  }

  const restaurantLink = target.closest("a[data-restaurant]");
  if (restaurantLink) {
    event.preventDefault();
    openRestaurant(restaurantLink.getAttribute("data-restaurant"));
    return;
  }

  const hashLink = target.closest('a[href^="#"]');
  if (hashLink) {
    event.preventDefault();
    navigate(hashLink.getAttribute("href").slice(1), true);
    return;
  }

  const adminView = target.closest("[data-admin-view]");
  if (adminView) {
    selectAdminView(adminView.getAttribute("data-admin-view"));
    return;
  }

  const adminAction = target.closest("[data-admin-action]");
  if (adminAction) {
    const action = adminAction.getAttribute("data-admin-action");
    const entity = adminAction.getAttribute("data-entity");
    const id = adminAction.dataset.id;
    manageAdminEntity(action, entity, id);
    return;
  }

  const category = target.closest("[data-category]");
  if (category) {
    selectedCategory = category.dataset.category ?? "All";
    document.querySelectorAll(".category-chip").forEach((button) => button.classList.toggle("selected", button === category));
    renderRestaurants();
    return;
  }

  const favorite = target.closest("[data-favorite]");
  if (favorite) {
    const restaurantId = Number(favorite.getAttribute("data-favorite"));
    const isFavorite = !favoriteRestaurantIds.has(restaurantId);
    if (isFavorite) favoriteRestaurantIds.add(restaurantId);
    else favoriteRestaurantIds.delete(restaurantId);
    const restaurant = restaurants.find((item) => item.id === restaurantId);
    favorite.classList.toggle("is-favorite", isFavorite);
    favorite.setAttribute("aria-pressed", String(isFavorite));
    if (restaurant) {
      favorite.setAttribute("aria-label", `${isFavorite ? "Remove" : "Save"} ${restaurant.name} ${isFavorite ? "from" : "to"} favourites`);
    }
    favorite.textContent = isFavorite ? "♥" : "♡";
    showToast(isFavorite ? "Saved to your favourites" : "Removed from your favourites");
    return;
  }

  const addButton = target.closest("[data-add-item]");
  if (addButton) {
    const item = selectedRestaurant.menu[Number(addButton.getAttribute("data-add-item"))];
    if (item) addToCart(selectedRestaurant, item);
    return;
  }

  const quantityButton = target.closest("[data-quantity]");
  if (quantityButton) {
    const key = quantityButton.getAttribute("data-key");
    const item = key ? cart.get(key) : null;
    if (key && item) {
      item.quantity += Number(quantityButton.getAttribute("data-quantity"));
      if (item.quantity <= 0) cart.delete(key);
      updateCartCount();
      renderCart();
    }
    return;
  }

  if (target.closest("#checkout-button")) {
    checkout();
    return;
  }

  if (target.closest("#clear-category, #show-all")) {
    selectedCategory = "All";
    searchTerm = "";
    document.querySelector("#restaurant-search").value = "";
    document.querySelectorAll(".category-chip").forEach((chip) => chip.classList.toggle("selected", chip.dataset.category === "All"));
    renderRestaurants();
    return;
  }

  if (target.closest("#menu-toggle")) {
    const button = document.querySelector("#menu-toggle");
    const isOpen = document.querySelector("#main-nav").classList.toggle("is-open");
    button.setAttribute("aria-expanded", String(isOpen));
    button.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
    return;
  }

  if (target.closest(".location-button")) {
    showToast("Delivery is currently set to Sarajevo");
    return;
  }

  const authModeButton = target.closest("[data-auth-mode]");
  if (authModeButton) {
    setAuthMode(authModeButton.dataset.authMode);
    return;
  }

  if (target.closest("#weather-retry")) loadWeather();
  if (target.closest("#logout-button")) {
    window.EasyBitesAuthService.logout();
    renderProfile();
    showToast("Signed out.");
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;

  if (form.id === "search-form") {
    event.preventDefault();
    searchTerm = document.querySelector("#restaurant-search").value.trim().toLowerCase();
    selectedCategory = "All";
    document.querySelectorAll(".category-chip").forEach((chip) => chip.classList.toggle("selected", chip.dataset.category === "All"));
    renderRestaurants();
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    document.querySelector("#restaurant-title")?.scrollIntoView({ behavior, block: "center" });
    return;
  }

  if (form.id === "auth-form") {
    event.preventDefault();
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    const fullName = document.querySelector("#auth-name").value.trim();
    const submit = form.querySelector("button[type='submit']");
    submit.disabled = true;
    (async () => {
      try {
        if (authMode === "register") {
          await window.EasyBitesAuthService.register(fullName, email, password);
          showToast("Account created. You can now sign in.");
          setAuthMode("login");
          document.querySelector("#auth-email").value = email;
          document.querySelector("#auth-password").value = "";
        } else {
          const user = await window.EasyBitesAuthService.login(email, password);
          showToast(`Welcome back, ${user.full_name}.`);
          navigate("profile", true);
        }
      } catch (error) {
        showToast(error.message);
      } finally {
        submit.disabled = false;
      }
    })();
  }
});

document.addEventListener("keydown", (event) => {
  if (!(event.target instanceof Element)) return;
  const currentTab = event.target.closest(".admin-tabs [role='tab']");
  if (!currentTab) return;

  const tabs = [...document.querySelectorAll(".admin-tabs [role='tab']")];
  const currentIndex = tabs.indexOf(currentTab);
  let nextIndex;

  switch (event.key) {
    case "ArrowRight":
      nextIndex = (currentIndex + 1) % tabs.length;
      break;
    case "ArrowLeft":
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      break;
    case "Home":
      nextIndex = 0;
      break;
    case "End":
      nextIndex = tabs.length - 1;
      break;
    default:
      return;
  }

  event.preventDefault();
  selectAdminView(tabs[nextIndex].getAttribute("data-admin-view"), true);
});

function navigateToCurrentHash() {
  const page = window.location.hash.slice(1) || "home";
  if (page !== activePage) navigate(page);
}

window.addEventListener("popstate", navigateToCurrentHash);
window.addEventListener("hashchange", navigateToCurrentHash);

window.addEventListener("easybites:unauthorized", () => {
  showToast("Your session has expired. Please sign in again.");
  navigate("auth", true);
});

const initialPage = window.location.hash.slice(1) || "home";
if (!window.location.hash) window.history.replaceState({ page: initialPage }, "", `#${initialPage}`);
navigate(initialPage);
