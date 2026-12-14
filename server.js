import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nestedFrontendDir = path.join(__dirname, "Food-Delivery-App-main");
const FRONTEND_DIR = fs.existsSync(nestedFrontendDir)
  ? nestedFrontendDir
  : __dirname;
const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "food-delivery.db");

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    member_since TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS menu_items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL,
    rating REAL NOT NULL,
    image TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    menu_item_id TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity > 0),
    UNIQUE(user_id, menu_item_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    address TEXT NOT NULL,
    payment TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    delivery_fee INTEGER NOT NULL,
    total INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'Placed',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    menu_item_id TEXT NOT NULL,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS restaurants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    cuisine TEXT NOT NULL,
    rating REAL NOT NULL,
    hours TEXT NOT NULL,
    address TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    menu_item_id TEXT,
    restaurant_id TEXT,
    user_id INTEGER NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS review_replies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    review_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    reply TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS offers (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    code TEXT NOT NULL,
    discount TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  );
`);

for (const column of [
  "ALTER TABLE menu_items ADD COLUMN restaurant_id TEXT",
  "ALTER TABLE menu_items ADD COLUMN restaurant_name TEXT",
  "ALTER TABLE menu_items ADD COLUMN restaurant_hours TEXT"
]) {
  try { db.exec(column); } catch { /* Column already exists. */ }
}

const seedItems = [
  ["f1", "Margherita Pizza", "Classic delight with fresh mozzarella and basil.", "Pizza", 249, 4.6, "https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80", "r1", "Napoli Kitchen", "11:00 AM - 11:30 PM"],
  ["f2", "Farmhouse Pizza", "Loaded with veggies, cheese, and special sauce.", "Pizza", 289, 4.7, "https://images.unsplash.com/photo-1593504049359-74330189a345?auto=format&fit=crop&w=800&q=80", "r1", "Napoli Kitchen", "11:00 AM - 11:30 PM"],
  ["f3", "Cheese Burger", "Juicy grilled patty with cheddar and lettuce.", "Burgers", 219, 4.5, "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80", "r2", "Burger Yard", "12:00 PM - 12:00 AM"],
  ["f4", "Crispy Chicken Burger", "Crunchy chicken fillet with spicy mayo.", "Burgers", 239, 4.4, "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80", "r2", "Burger Yard", "12:00 PM - 12:00 AM"],
  ["f5", "Paneer Butter Masala", "Creamy Indian curry with paneer cubes.", "Indian", 269, 4.8, "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80", "r3", "Masala Dhaba", "10:30 AM - 11:00 PM"],
  ["f6", "Chicken Biryani", "Slow-cooked fragrant rice with tender chicken.", "Indian", 299, 4.9, "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=800&q=80", "r3", "Masala Dhaba", "10:30 AM - 11:00 PM"],
  ["f7", "Hakka Noodles", "Stir-fried noodles with fresh vegetables.", "Chinese", 229, 4.3, "https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=800&q=80", "r4", "Wok & Roll", "11:30 AM - 10:30 PM"],
  ["f8", "Chicken Manchurian", "Crispy chicken tossed in spicy garlic sauce.", "Chinese", 279, 4.6, "https://images.unsplash.com/photo-1525755662778-989d0524087e?auto=format&fit=crop&w=800&q=80", "r4", "Wok & Roll", "11:30 AM - 10:30 PM"],
  ["f9", "Chicken Momos", "Steamed dumplings served with fiery chilli sauce.", "Chinese", 189, 4.5, "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=800&q=80", "r4", "Wok & Roll", "11:30 AM - 10:30 PM"],
  ["f10", "Strawberry Sundae", "Ice cream loaded with strawberry sauce.", "Desserts", 149, 4.6, "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80", "r5", "Sweet Spot", "10:00 AM - 11:00 PM"],
  ["f13", "Chocolate Brownie", "Warm fudgy brownie topped with chocolate sauce.", "Desserts", 179, 4.7, "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80", "r5", "Sweet Spot", "10:00 AM - 11:00 PM"],
  ["f11", "Mojito", "Refreshing mint lime cooler.", "Drinks", 99, 4.4, "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80", "r5", "Sweet Spot", "10:00 AM - 11:00 PM"],
  ["f12", "Cold Coffee", "Smooth and creamy chilled coffee.", "Drinks", 109, 4.5, "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80", "r5", "Sweet Spot", "10:00 AM - 11:00 PM"]
];

const seedCount = db.prepare("SELECT COUNT(*) AS count FROM menu_items").get().count;
const upsertItem = db.prepare(`
  INSERT INTO menu_items (id, name, description, category, price, rating, image, restaurant_id, restaurant_name, restaurant_hours)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description, category=excluded.category,
  price=excluded.price, rating=excluded.rating, image=excluded.image, restaurant_id=excluded.restaurant_id,
  restaurant_name=excluded.restaurant_name, restaurant_hours=excluded.restaurant_hours
`);
for (const item of seedItems) upsertItem.run(...item);

const restaurants = [
  ["r1", "Napoli Kitchen", "Pizza & Italian", 4.7, "11:00 AM - 11:30 PM", "MG Road"],
  ["r2", "Burger Yard", "Burgers & Fast Food", 4.5, "12:00 PM - 12:00 AM", "Indiranagar"],
  ["r3", "Masala Dhaba", "Indian & North Indian", 4.8, "10:30 AM - 11:00 PM", "Koramangala"],
  ["r4", "Wok & Roll", "Chinese & Asian", 4.6, "11:30 AM - 10:30 PM", "HSR Layout"],
  ["r5", "Sweet Spot", "Desserts & Beverages", 4.7, "10:00 AM - 11:00 PM", "Brigade Road"]
];
const upsertRestaurant = db.prepare("INSERT INTO restaurants (id, name, cuisine, rating, hours, address) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, cuisine=excluded.cuisine, rating=excluded.rating, hours=excluded.hours, address=excluded.address");
for (const restaurant of restaurants) upsertRestaurant.run(...restaurant);

const offers = [
  ["offer1", "New User Feast", "Get 20% off on your first order.", "FEAST20", "20% OFF"],
  ["offer2", "Free Delivery", "Free delivery on orders above ₹499.", "FREE499", "Free delivery"],
  ["offer3", "Midweek Special", "Save ₹100 on orders above ₹699.", "MID100", "₹100 OFF"]
];
const upsertOffer = db.prepare("INSERT INTO offers (id, title, description, code, discount) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET title=excluded.title, description=excluded.description, code=excluded.code, discount=excluded.discount");
for (const offer of offers) upsertOffer.run(...offer);

const app = express();
app.use(express.json());

function readCookie(req, name) {
  const cookie = req.headers.cookie || "";
  const pair = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return pair ? decodeURIComponent(pair.slice(name.length + 1)) : null;
}

function getUser(req) {
  const token = readCookie(req, "foodie_session");
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.id, u.name, u.email, u.member_since AS memberSince
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > datetime('now')
  `).get(token);
  return row || null;
}

function requireUser(req, res) {
  const user = getUser(req);
  if (!user) {
    res.status(401).json({ error: "Please login to continue" });
    return null;
  }
  return user;
}

function setSession(res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+7 days'))").run(token, userId);
  res.setHeader("Set-Cookie", `foodie_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: "connected", timestamp: new Date().toISOString() });
});

app.get("/api/menu", (_req, res) => {
  const items = db.prepare("SELECT * FROM menu_items ORDER BY category, name").all();
  res.json({ items });
});

app.post("/api/auth/signup", (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (name.length < 2) return res.status(400).json({ error: "Enter your full name" });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: "Enter a valid email" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
    return res.status(409).json({ error: "Email already registered" });
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  const memberSince = new Date().toLocaleDateString();
  const result = db.prepare(
    "INSERT INTO users (name, email, password_salt, password_hash, member_since) VALUES (?, ?, ?, ?, ?)"
  ).run(name, email, salt, hash, memberSince);
  setSession(res, Number(result.lastInsertRowid));
  res.status(201).json({ user: { id: Number(result.lastInsertRowid), name, email, memberSince } });
});

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || hashPassword(password, user.password_salt) !== user.password_hash) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  setSession(res, user.id);
  res.json({ user: { id: user.id, name: user.name, email: user.email, memberSince: user.member_since } });
});

app.post("/api/auth/logout", (req, res) => {
  const token = readCookie(req, "foodie_session");
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  res.setHeader("Set-Cookie", "foodie_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0");
  res.json({ success: true });
});

app.get("/api/auth/me", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Not logged in" });
  res.json({ user });
});

app.get("/api/cart", (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const items = db.prepare(`
    SELECT m.id, m.name, m.description, m.category, m.price, m.rating, m.image, c.quantity
    FROM cart_items c JOIN menu_items m ON m.id = c.menu_item_id
    WHERE c.user_id = ? ORDER BY m.name
  `).all(user.id);
  res.json({ items });
});

app.put("/api/cart/:itemId", (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const menuItem = db.prepare("SELECT id FROM menu_items WHERE id = ?").get(req.params.itemId);
  if (!menuItem) return res.status(404).json({ error: "Menu item not found" });
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(quantity) || quantity < 0) return res.status(400).json({ error: "Invalid quantity" });
  if (quantity === 0) {
    db.prepare("DELETE FROM cart_items WHERE user_id = ? AND menu_item_id = ?").run(user.id, req.params.itemId);
  } else {
    db.prepare(`
      INSERT INTO cart_items (user_id, menu_item_id, quantity) VALUES (?, ?, ?)
      ON CONFLICT(user_id, menu_item_id) DO UPDATE SET quantity = excluded.quantity
    `).run(user.id, req.params.itemId, quantity);
  }
  res.json({ success: true });
});

app.delete("/api/cart/:itemId", (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  db.prepare("DELETE FROM cart_items WHERE user_id = ? AND menu_item_id = ?").run(user.id, req.params.itemId);
  res.json({ success: true });
});

app.get("/api/orders", (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const orders = db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC").all(user.id);
  const itemsStatement = db.prepare("SELECT menu_item_id AS id, name, price, quantity FROM order_items WHERE order_id = ?");
  res.json({ orders: orders.map((order) => ({ ...order, items: itemsStatement.all(order.id) })) });
});

app.post("/api/orders", (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const address = String(req.body.address || "").trim();
  const payment = String(req.body.payment || "COD");
  if (address.length < 10) return res.status(400).json({ error: "Please enter a complete address" });
  if (!["COD", "UPI", "Card"].includes(payment)) return res.status(400).json({ error: "Invalid payment method" });

  const cart = db.prepare(`
    SELECT m.id, m.name, m.price, c.quantity
    FROM cart_items c JOIN menu_items m ON m.id = c.menu_item_id
    WHERE c.user_id = ?
  `).all(user.id);
  if (!cart.length) return res.status(400).json({ error: "Your cart is empty" });
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = 49;
  const total = subtotal + deliveryFee;
  const orderId = `ORD-${Date.now()}`;
  const createdAt = new Date().toISOString();

  try {
    db.exec("BEGIN");
    db.prepare(`
      INSERT INTO orders (id, user_id, address, payment, subtotal, delivery_fee, total, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(orderId, user.id, address, payment, subtotal, deliveryFee, total, createdAt);
    const insertItem = db.prepare(
      "INSERT INTO order_items (order_id, menu_item_id, name, price, quantity) VALUES (?, ?, ?, ?, ?)"
    );
    for (const item of cart) insertItem.run(orderId, item.id, item.name, item.price, item.quantity);
    db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(user.id);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  res.status(201).json({ order: { id: orderId, items: cart, address, payment, total, createdAt, status: "Placed" } });
});

app.get("/api/restaurants", (_req, res) => {
  res.json({ restaurants: db.prepare("SELECT * FROM restaurants ORDER BY rating DESC").all() });
});

app.get("/api/offers", (_req, res) => {
  res.json({ offers: db.prepare("SELECT * FROM offers WHERE active = 1").all() });
});

app.get("/api/reviews", (req, res) => {
  const itemId = req.query.itemId ? String(req.query.itemId) : null;
  const where = itemId ? "WHERE r.menu_item_id = ?" : "";
  const params = itemId ? [itemId] : [];
  const reviews = db.prepare(`
    SELECT r.id, r.menu_item_id AS menuItemId, r.restaurant_id AS restaurantId,
           r.rating, r.comment, r.created_at AS createdAt, u.name AS author
    FROM reviews r JOIN users u ON u.id = r.user_id
    ${where} ORDER BY r.created_at DESC
  `).all(...params);
  const replyStatement = db.prepare(`
    SELECT rr.id, rr.reply, rr.created_at AS createdAt, u.name AS author
    FROM review_replies rr JOIN users u ON u.id = rr.user_id
    WHERE rr.review_id = ? ORDER BY rr.created_at ASC
  `);
  res.json({ reviews: reviews.map((review) => ({ ...review, replies: replyStatement.all(review.id) })) });
});

app.post("/api/reviews", (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || "").trim();
  const menuItemId = req.body.menuItemId ? String(req.body.menuItemId) : null;
  const restaurantId = req.body.restaurantId ? String(req.body.restaurantId) : null;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "Rating must be between 1 and 5" });
  if (comment.length < 3) return res.status(400).json({ error: "Please write a short review" });
  const result = db.prepare(
    "INSERT INTO reviews (menu_item_id, restaurant_id, user_id, rating, comment) VALUES (?, ?, ?, ?, ?)"
  ).run(menuItemId, restaurantId, user.id, rating, comment);
  res.status(201).json({ review: { id: Number(result.lastInsertRowid), rating, comment, author: user.name, replies: [] } });
});

app.post("/api/reviews/:reviewId/replies", (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const reviewId = Number(req.params.reviewId);
  const reply = String(req.body.reply || "").trim();
  if (!db.prepare("SELECT id FROM reviews WHERE id = ?").get(reviewId)) return res.status(404).json({ error: "Review not found" });
  if (reply.length < 2) return res.status(400).json({ error: "Please write a reply" });
  db.prepare("INSERT INTO review_replies (review_id, user_id, reply) VALUES (?, ?, ?)").run(reviewId, user.id, reply);
  res.status(201).json({ success: true });
});

app.get("/db-view", (_req, res) => {
  const tables = ["users", "menu_items", "cart_items", "orders", "order_items", "sessions", "restaurants", "reviews", "review_replies", "offers"];
  const sections = tables.map((table) => {
    const safeTable = table.replace(/[^a-z_]/g, "");
    const rows = db.prepare(`SELECT * FROM ${safeTable} LIMIT 100`).all();
    const columns = rows.length ? Object.keys(rows[0]) : db.prepare(`PRAGMA table_info(${safeTable})`).all().map((col) => col.name);
    const head = columns.map((col) => `<th>${escapeHtml(col)}</th>`).join("");
    const body = rows.map((row) => `<tr>${columns.map((col) => `<td>${escapeHtml(String(row[col] ?? ""))}</td>`).join("")}</tr>`).join("");
    return `<section><h2>${escapeHtml(table)}</h2><div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body || '<tr><td colspan="' + columns.length + '">No rows</td></tr>'}</tbody></table></div></section>`;
  }).join("");
  res.send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>FoodieExpress Database</title><style>body{font-family:Arial,sans-serif;margin:24px;background:#fff8f3;color:#222}h1{color:#ff5a1f}section{background:#fff;border-radius:12px;padding:16px;margin:18px 0;box-shadow:0 4px 20px #0001}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #ddd;padding:8px;text-align:left;white-space:nowrap}th{background:#ffe9dc}</style></head><body><h1>FoodieExpress Database Viewer</h1><p>SQLite file: <code>data/food-delivery.db</code></p>${sections}</body></html>`);
});

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}

app.use(express.static(FRONTEND_DIR));
app.get("/", (_req, res) => res.sendFile(path.join(FRONTEND_DIR, "index.html")));

const PORT = Number(process.env.PORT) || 8000;
app.listen(PORT, () => {
  console.log(`FoodieExpress running at http://localhost:${PORT}`);
  console.log(`Database viewer: http://localhost:${PORT}/db-view`);
});
