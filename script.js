const DELIVERY_FEE = 49;
let foodItems = [];

const formatCurrency = (value) => `₹${Number(value).toFixed(2)}`;

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function showToast(message, type = "default") {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.style.background = type === "success" ? "#1faa59" : type === "error" ? "#d32f2f" : "#1f1f1f";
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

async function getCurrentUser() {
  try {
    return (await api("/api/auth/me")).user;
  } catch {
    return null;
  }
}

async function initAuthActionBtn() {
  const button = document.getElementById("authActionBtn");
  if (!button) return;
  const user = await getCurrentUser();
  if (user) {
    button.textContent = "Logout";
    button.href = "#";
    button.onclick = async (event) => {
      event.preventDefault();
      await api("/api/auth/logout", { method: "POST" });
      showToast("Logged out successfully", "success");
      setTimeout(() => window.location.href = "login.html", 600);
    };
  }
}

function initNav() {
  const menuToggle = document.getElementById("menuToggle");
  const nav = document.getElementById("navMenu");
  if (!menuToggle || !nav) return;
  menuToggle.addEventListener("click", () => nav.classList.toggle("open"));
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
      nav.classList.remove("open");
    });
  });
}

async function initMenu() {
  const grid = document.getElementById("foodGrid");
  const searchInput = document.getElementById("searchInput");
  const chipWrap = document.getElementById("categoryFilters");
  if (!grid) return;
  try {
    foodItems = (await api("/api/menu")).items;
  } catch (error) {
    grid.innerHTML = `<p class="empty">${error.message}</p>`;
    return;
  }

  let category = "All";
  let query = "";
  const render = () => {
    const filtered = foodItems.filter((item) => {
      const categoryMatch = category === "All" || item.category === category;
      const haystack = `${item.name} ${item.description}`.toLowerCase();
      return categoryMatch && haystack.includes(query);
    });
    grid.innerHTML = filtered.length ? filtered.map((item) => `
      <article class="food-card card">
        <div class="food-image-wrap"><img src="${item.image}" alt="${item.name}" /></div>
        <div class="food-card-content">
          <div class="food-meta"><h3 class="food-name">${item.name}</h3><span class="food-rating">Rating: ${item.rating}/5</span></div>
          <p class="food-desc">${item.description}</p>
          <p class="food-desc"><strong>${item.restaurant_name || "FoodieExpress"}</strong> • ${item.restaurant_hours || "Open daily"}</p>
          <div class="food-footer"><span class="food-price">${formatCurrency(item.price)}</span><button class="btn btn-primary" data-add="${item.id}">Add to Cart</button></div>
        </div>
      </article>
    `).join("") : '<p class="empty">No dishes found. Try a different keyword.</p>';
  };
  searchInput?.addEventListener("input", (event) => { query = event.target.value.toLowerCase().trim(); render(); });
  chipWrap?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-category]");
    if (!button) return;
    category = button.dataset.category;
    chipWrap.querySelectorAll("button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    render();
  });
  grid.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-add]");
    if (!button) return;
    await addToCart(button.dataset.add);
  });
  render();
}

async function renderOffersAndRestaurants() {
  const offersGrid = document.getElementById("offersGrid");
  const restaurantGrid = document.getElementById("restaurantGrid");
  try {
    const { offers } = await api("/api/offers");
    if (offersGrid) {
      offersGrid.innerHTML = offers.map((offer) => `
        <article class="offer-card card">
          <span class="offer-badge">${offer.discount}</span>
          <div><h3>${offer.title}</h3><p>${offer.description}</p></div>
          <button class="coupon-code" data-copy="${offer.code}" title="Copy offer code">${offer.code}</button>
        </article>
      `).join("");
      offersGrid.onclick = (event) => {
        const button = event.target.closest("[data-copy]");
        if (!button) return;
        navigator.clipboard?.writeText(button.dataset.copy);
        showToast(`Offer code ${button.dataset.copy} copied`, "success");
      };
    }
  } catch (error) {
    if (offersGrid) offersGrid.innerHTML = `<p class="empty">${error.message}</p>`;
  }
  try {
    const { restaurants } = await api("/api/restaurants");
    if (restaurantGrid) {
      restaurantGrid.innerHTML = restaurants.map((restaurant) => `
        <article class="restaurant-card card">
          <div class="restaurant-top"><h3>${restaurant.name}</h3><span class="food-rating">${restaurant.rating}/5</span></div>
          <p>${restaurant.cuisine}</p>
          <p><strong>Hours:</strong> ${restaurant.hours}</p>
          <p><strong>Location:</strong> ${restaurant.address}</p>
          <span class="open-status">Open now</span>
        </article>
      `).join("");
    }
  } catch (error) {
    if (restaurantGrid) restaurantGrid.innerHTML = `<p class="empty">${error.message}</p>`;
  }
}

async function renderReviews() {
  const list = document.getElementById("reviewsList");
  if (!list) return;
  try {
    const { reviews } = await api("/api/reviews");
    list.innerHTML = reviews.length ? reviews.map((review) => `
      <article class="review-card card">
        <div class="review-top"><strong>${review.author}</strong><span>${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</span></div>
        <p>${review.comment}</p>
        <div class="reply-list">${review.replies.map((reply) => `<div class="reply"><strong>${reply.author}</strong><p>${reply.reply}</p></div>`).join("")}</div>
        <form class="reply-form" data-review="${review.id}">
          <input type="text" placeholder="Write a reply..." aria-label="Reply" required />
          <button type="submit" class="btn btn-outline">Reply</button>
        </form>
      </article>
    `).join("") : '<p class="empty">No reviews yet. Be the first to review!</p>';
  } catch (error) {
    list.innerHTML = `<p class="empty">${error.message}</p>`;
  }
}

function initReviews() {
  const form = document.getElementById("reviewForm");
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const rating = document.getElementById("reviewRating").value;
    const comment = document.getElementById("reviewComment").value.trim();
    try {
      await api("/api/reviews", { method: "POST", body: JSON.stringify({ rating: Number(rating), comment }) });
      form.reset();
      await renderReviews();
      showToast("Review posted", "success");
    } catch (error) { showToast(error.message, "error"); }
  });
  document.getElementById("reviewsList")?.addEventListener("submit", async (event) => {
    const replyForm = event.target.closest(".reply-form");
    if (!replyForm) return;
    event.preventDefault();
    const input = replyForm.querySelector("input");
    try {
      await api(`/api/reviews/${replyForm.dataset.review}/replies`, { method: "POST", body: JSON.stringify({ reply: input.value.trim() }) });
      await renderReviews();
      showToast("Reply posted", "success");
    } catch (error) { showToast(error.message, "error"); }
  });
}

async function addToCart(itemId) {
  try {
    const cart = await api("/api/cart");
    const existing = cart.items.find((item) => item.id === itemId);
    await api(`/api/cart/${encodeURIComponent(itemId)}`, {
      method: "PUT",
      body: JSON.stringify({ quantity: (existing?.quantity || 0) + 1 })
    });
    await renderCart();
    const item = foodItems.find((food) => food.id === itemId);
    showToast(`${item?.name || "Item"} added to cart`, "success");
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function renderCart() {
  const cartWrap = document.getElementById("cartItems");
  const subtotalEl = document.getElementById("subtotalValue");
  const totalEl = document.getElementById("totalValue");
  const deliveryEl = document.getElementById("deliveryFeeValue");
  if (!cartWrap) return;
  let cart = [];
  try { cart = (await api("/api/cart")).items; } catch { /* Empty for guests. */ }
  if (!cart.length) {
    cartWrap.innerHTML = '<p class="empty">Your cart is empty. Add delicious food from the menu.</p>';
  } else {
    cartWrap.innerHTML = cart.map((item) => `
      <article class="cart-item card">
        <img src="${item.image}" alt="${item.name}" />
        <div><h4>${item.name}</h4><p>${formatCurrency(item.price)} each</p><div class="quantity-controls">
          <button class="qty-btn" data-dec="${item.id}">-</button><strong>${item.quantity}</strong><button class="qty-btn" data-inc="${item.id}">+</button>
        </div></div>
        <div><p><strong>${formatCurrency(item.price * item.quantity)}</strong></p><button class="remove-btn" data-remove="${item.id}">Remove</button></div>
      </article>
    `).join("");
  }
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (subtotalEl) subtotalEl.textContent = formatCurrency(subtotal);
  if (deliveryEl) deliveryEl.textContent = cart.length ? formatCurrency(DELIVERY_FEE) : formatCurrency(0);
  if (totalEl) totalEl.textContent = formatCurrency(cart.length ? subtotal + DELIVERY_FEE : 0);
  renderCheckoutSummary(cart);
  cartWrap.onclick = async (event) => {
    const dec = event.target.closest("[data-dec]");
    const inc = event.target.closest("[data-inc]");
    const remove = event.target.closest("[data-remove]");
    if (remove) await api(`/api/cart/${encodeURIComponent(remove.dataset.remove)}`, { method: "DELETE" });
    else if (dec || inc) {
      const id = dec?.dataset.dec || inc?.dataset.inc;
      const item = cart.find((entry) => entry.id === id);
      if (item) await api(`/api/cart/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ quantity: item.quantity + (dec ? -1 : 1) }) });
    }
    await renderCart();
  };
}

function renderCheckoutSummary(cart = []) {
  const summary = document.getElementById("checkoutSummary");
  if (!summary) return;
  if (!cart.length) { summary.innerHTML = "<p>No items in cart.</p>"; return; }
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  summary.innerHTML = `<p><strong>Items:</strong> ${cart.reduce((sum, item) => sum + item.quantity, 0)}</p><p><strong>Subtotal:</strong> ${formatCurrency(subtotal)}</p><p><strong>Delivery:</strong> ${formatCurrency(DELIVERY_FEE)}</p><p><strong>Total:</strong> ${formatCurrency(subtotal + DELIVERY_FEE)}</p>`;
}

function initCheckout() {
  const checkoutBtn = document.getElementById("checkoutBtn");
  const modal = document.getElementById("checkoutModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const closeBackdrop = document.getElementById("closeModalBackdrop");
  const form = document.getElementById("checkoutForm");
  if (!checkoutBtn || !modal || !form) return;
  const closeModal = () => { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); };
  closeModalBtn?.addEventListener("click", closeModal);
  closeBackdrop?.addEventListener("click", closeModal);
  checkoutBtn.addEventListener("click", async () => {
    try {
      const cart = (await api("/api/cart")).items;
      if (!cart.length) { showToast("Your cart is empty", "error"); return; }
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      renderCheckoutSummary(cart);
    } catch (error) { showToast(error.message, "error"); }
  });
  form.onsubmit = async (event) => {
    event.preventDefault();
    const address = document.getElementById("addressInput").value.trim();
    const payment = form.querySelector("input[name='payment']:checked")?.value || "COD";
    try {
      await api("/api/orders", { method: "POST", body: JSON.stringify({ address, payment }) });
      form.reset();
      closeModal();
      await renderCart();
      await renderOrders();
      showToast("Order placed successfully!", "success");
    } catch (error) { showToast(error.message, "error"); }
  };
}

async function renderOrders() {
  const ordersList = document.getElementById("ordersList");
  if (!ordersList) return;
  let orders = [];
  try { orders = (await api("/api/orders")).orders; } catch { orders = []; }
  if (!orders.length) { ordersList.innerHTML = '<p class="empty">No orders yet. Place your first order now.</p>'; return; }
  ordersList.innerHTML = orders.map((order) => `
    <article class="order-item card"><div class="order-top"><h4>${order.id}</h4><strong>${formatCurrency(order.total)}</strong></div>
    <p class="order-meta">${new Date(order.created_at).toLocaleString()} | ${order.payment}</p><p class="order-meta">${order.items.length} item(s) | ${order.status}</p></article>
  `).join("");
}

async function renderProfile() {
  const profileCard = document.getElementById("profileCard");
  if (!profileCard) return;
  const user = await getCurrentUser();
  if (!user) {
    profileCard.innerHTML = '<p class="empty">You are not logged in.</p><a class="btn btn-primary" href="login.html" style="margin-top:0.8rem;">Login Now</a>';
    return;
  }
  profileCard.innerHTML = `<div class="profile-row"><span>Name</span><strong>${user.name}</strong></div><div class="profile-row"><span>Email</span><strong>${user.email}</strong></div><div class="profile-row"><span>Member Since</span><strong>${user.memberSince}</strong></div><div class="profile-row"><span>Status</span><strong style="color:#1faa59;">Active</strong></div>`;
}

function initSignupPage() {
  const form = document.getElementById("signupForm");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;
    const confirm = document.getElementById("signupConfirmPassword").value;
    const errors = {
      signupNameError: name.length < 2 ? "Enter your full name" : "",
      signupEmailError: !/^\S+@\S+\.\S+$/.test(email) ? "Enter a valid email" : "",
      signupPasswordError: password.length < 6 ? "Minimum 6 characters required" : "",
      signupConfirmPasswordError: confirm !== password ? "Passwords do not match" : ""
    };
    Object.entries(errors).forEach(([id, text]) => { const el = document.getElementById(id); if (el) el.textContent = text; });
    if (Object.values(errors).some(Boolean)) return;
    try {
      await api("/api/auth/signup", { method: "POST", body: JSON.stringify({ name, email, password }) });
      showToast("Signup successful! Redirecting...", "success");
      setTimeout(() => window.location.href = "index.html", 900);
    } catch (error) { showToast(error.message, "error"); }
  });
}

function initLoginPage() {
  const form = document.getElementById("loginForm");
  if (!form) return;
  document.getElementById("forgotPasswordLink")?.addEventListener("click", (event) => { event.preventDefault(); showToast("Please contact support@foodieexpress.com", "error"); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const emailError = !/^\S+@\S+\.\S+$/.test(email) ? "Enter a valid email" : "";
    const passError = password.length < 6 ? "Password must be at least 6 characters" : "";
    document.getElementById("loginEmailError").textContent = emailError;
    document.getElementById("loginPasswordError").textContent = passError;
    if (emailError || passError) return;
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      showToast("Login successful", "success");
      setTimeout(() => window.location.href = "index.html", 700);
    } catch (error) { showToast(error.message, "error"); }
  });
}

async function initAppPage() {
  await initAuthActionBtn();
  initNav();
  await initMenu();
  await renderCart();
  initCheckout();
  await renderOrders();
  await renderProfile();
  await renderOffersAndRestaurants();
  await renderReviews();
  initReviews();
}

document.addEventListener("DOMContentLoaded", () => {
  initSignupPage();
  initLoginPage();
  initAppPage();
});
