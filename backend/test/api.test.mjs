import assert from "node:assert/strict";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import Stripe from "stripe";
const adminUrl = process.env.TEST_DATABASE_URL;
const databaseName = "foodiefly_test_" + randomUUID().replaceAll("-", "");
if (adminUrl) {
  const url = new URL(adminUrl);
  url.pathname = "/" + databaseName;
  process.env.DATABASE_URL = url.href;
}
const { app } = await import("../dist/app.js");
const { db, pool, connectDatabase } = await import("../dist/config/database.js");

async function client(t) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, options) => fetch(base + path, options);
}

test("status, protected routes, validation and API errors", async t => {
  const request = await client(t);
  assert.equal(await (await request("/api/status")).text(), "Server is listening");
  for (const [method, path] of [
    ["GET", "user/auth/status"], ["GET", "cart/get"], ["POST", "cart/add"],
    ["POST", "cart/remove"], ["POST", "order/place"], ["POST", "order/verify"],
    ["POST", "order/myorders"],
  ]) {
    const response = await request("/api/" + path, { method });
    assert.equal(response.status, 401, path);
    assert.deepEqual(await response.json(), { success: false, message: "Not Authorized" });
  }
  for (const [path, options, status, message] of [
    ["/absent", {}, 404, "Not found"],
    ["/api/user/auth/status", { headers: { cookie: "token=invalid" } }, 401, "Invalid or expired token"],
    ["/api/food/add", { method: "POST" }, 400, "Please provide all required fields"],
    ["/api/order/update-status", { method: "POST" }, 400, "Invalid order id"],
    ["/api/user/signin", { method: "POST", headers: { "content-type": "application/json" }, body: "{" }, 400, "Invalid request"],
  ]) {
    const response = await request(path, options);
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { success: false, message });
  }
});

test("user, food, cart and order contracts with PostgreSQL", { skip: !adminUrl }, async t => {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query("CREATE DATABASE " + databaseName);
  t.after(async () => {
    try {
      if (!pool.ended) await pool.end();
      await admin.query("DROP DATABASE " + databaseName);
    } finally { await admin.end(); }
  });
  await connectDatabase();
  await migrate(db, { migrationsFolder: "./drizzle" });
  await t.test("legacy exports preserve IDs and snapshot fields and rerun safely", async t => {
    const directory = await mkdtemp(join(tmpdir(), "foodiefly-export-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const uid = "507f1f77bcf86cd799439011";
    const fid = "507f1f77bcf86cd799439012";
    const oid = "507f1f77bcf86cd799439013";
    const write = (collection, rows) => writeFile(join(directory, collection + ".json"), JSON.stringify(rows));
    const user = { _id: { $oid: uid }, name: "Test", email: "legacy@example.com", password: "archived-hash",
      cartData: { [fid]: 3 } };
    await write("users", [user]);
    await write("foods", [{ _id: { $oid: fid }, name: "Dish", image: "dish.png", category: "Main",
      description: "Test", price: 5 }]);
    const item = { _id: fid, name: "Old dish", price: "4.50", quantity: "2", extra: true };
    await write("orders", [{ _id: { $oid: oid }, userId: uid, items: [item], address: { city: "Colombo" },
      date: { $date: "2020-01-01T00:00:00Z" }, amount: 11, payment: true, status: "Delivered" }]);
    const runImport = () => promisify(execFile)(process.execPath, ["scripts/import-mongo.mjs", directory]);
    await runImport();
    await runImport();
    const { list } = await import("../dist/modules/orders/order.service.js");
    const [saved] = await list(uid);
    assert.equal(saved._id, oid);
    assert.deepEqual(saved.items, [item]);
    assert.equal((await pool.query("SELECT password_hash FROM users WHERE id=$1", [uid])).rows[0].password_hash, user.password);
    await write("users", [{ ...user, name: "Conflict" }]);
    await assert.rejects(runImport(), error => error.stderr.includes("conflicting row"));
    assert.equal((await pool.query("SELECT name FROM users WHERE id=$1", [uid])).rows[0].name, user.name);
    // This database was created exclusively for this test. Clear the fixture for the HTTP flows.
    await pool.query("TRUNCATE order_items, orders, cart_items, foods, users");
  });
  process.env.JWT_SECRET = randomUUID();
  process.env.STRIPE_SECRET_KEY = "sk_test_local";
  process.env.FRONTEND_URL = "http://localhost:5173";
  const request = await client(t);
  let cookie = "";
  async function api(method, path, body, status = 200) {
    const response = await request("/api/" + path, {
      method, headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body),
    });
    assert.equal(response.status, status, path);
    return response;
  }

  const credentials = { email: "test@example.com", password: "test-password" };
  const registration = { ...credentials, name: "Test" };
  const user = (await (await api("POST", "user/signup", registration, 201)).json()).data;
  assert.ok(user._id && !("password" in user));
  assert.deepEqual(user.cartData, {});
  await api("POST", "user/signup", registration, 409);
  await api("POST", "user/signin", { ...credentials, password: "wrong" }, 400);
  const login = await api("POST", "user/signin", credentials);
  assert.match(login.headers.get("set-cookie"), /HttpOnly/);
  cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await (await api("GET", "user/auth/status")).json()).success, true);

  const form = new FormData();
  for (const [key, value] of Object.entries({ name: "Rice", description: "Test", price: "4.5", category: "Sides" })) {
    form.append(key, value);
  }
  form.append("image", new Blob(["test image"]), randomUUID() + ".png");
  assert.equal((await request("/api/food/add", { method: "POST", body: form })).status, 201);
  const [food] = (await (await api("GET", "food/list")).json()).data;
  assert.equal(food.price, 4.5);
  assert.equal(await (await request("/images/" + food.image)).text(), "test image");
  const item = { itemId: food._id };
  await api("POST", "cart/add", {}, 400);
  await api("POST", "cart/add", item, 201);
  await api("POST", "cart/add", item, 201);
  await api("POST", "cart/remove", item);
  assert.deepEqual((await (await api("GET", "cart/get")).json()).data, { [item.itemId]: 1 });

  await Promise.all(Array.from({ length: 8 }, () => api("POST", "cart/add", item, 201)));
  assert.deepEqual((await (await api("GET", "cart/get")).json()).data, { [item.itemId]: 9 });
  await api("POST", "cart/add", { itemId: randomUUID() }, 404);

  const sessions = Object.getPrototypeOf(new Stripe("sk_test_local").checkout.sessions);
  const createSession = t.mock.method(sessions, "create", async () => ({ url: "https://example.test/checkout" }));
  const order = { items: [{ ...food, quantity: 1 }], amount: 6.5, address: { city: "Colombo" } };
  await api("POST", "order/place", { ...order, items: [{}] }, 400);
  await api("POST", "order/place", { ...order, items: [{ ...food, price: 1.005, quantity: 1 }] }, 400);
  createSession.mock.mockImplementationOnce(async () => { throw new Error("Stripe unavailable"); });
  await api("POST", "order/place", order, 500);
  assert.deepEqual((await (await api("POST", "order/myorders")).json()).data, []);
  assert.deepEqual((await (await api("GET", "cart/get")).json()).data, { [item.itemId]: 9 });
  const placed = await api("POST", "order/place", order);
  assert.deepEqual(await placed.json(), { success: true, session_url: "https://example.test/checkout" });
  const [saved] = (await (await api("POST", "order/myorders")).json()).data;
  assert.deepEqual(saved.items, order.items);
  assert.equal(saved.status, "processing");
  assert.equal(saved.payment, false);
  const orderId = saved._id;
  const [session] = createSession.mock.calls[1].arguments;
  assert.deepEqual(session.line_items.map(i => [i.price_data.product_data.name, i.price_data.unit_amount, i.quantity]),
    [["Rice", 450, 1], ["Delivery Charges", 200, 1]]);
  assert.equal(session.success_url, `http://localhost:5173/verify?success=true&orderId=${orderId}`);
  assert.equal(session.cancel_url, `http://localhost:5173/verify?success=false&orderId=${orderId}`);
  assert.deepEqual((await (await api("GET", "cart/get")).json()).data, {});
  const ownerCookie = cookie;
  const other = await api("POST", "user/signup", { ...registration, email: "other@example.com" }, 201);
  cookie = other.headers.get("set-cookie").split(";")[0];
  assert.deepEqual((await (await api("POST", "order/myorders")).json()).data, []);
  await api("POST", "order/verify", { orderId, success: "false" });
  cookie = ownerCookie;
  assert.equal((await (await api("POST", "order/myorders")).json()).data.length, 1);
  await api("POST", "order/update-status", { orderId, status: "Shipped" });
  await api("POST", "order/verify", { orderId, success: "true" });
  const [paid] = (await (await api("GET", "order/list")).json()).data;
  assert.equal(paid.payment, true);
  assert.equal(paid.status, "Shipped");
  assert.deepEqual(await (await api("POST", "order/verify", { orderId, success: "false" })).json(),
    { success: false, message: "Not paid" });
  assert.deepEqual((await (await api("GET", "order/list")).json()).data, []);

  const encoded = new URLSearchParams({
    "items[0][name]": "Rice", "items[0][price]": "4.5", "items[0][quantity]": "1",
    amount: "6.5", "address[city]": "Colombo",
  });
  assert.equal((await request("/api/order/place", { method: "POST", headers: { cookie }, body: encoded })).status, 200);
  const [formOrder] = (await (await api("POST", "order/myorders")).json()).data;
  assert.deepEqual(formOrder.items, [{ name: "Rice", price: "4.5", quantity: "1" }]);
  assert.equal(formOrder.amount, 6.5);

  await api("DELETE", "food/remove", { id: food._id });
  await api("DELETE", "food/remove", { id: food._id }, 404);
  const logout = await api("POST", "user/signout");
  assert.match(logout.headers.get("set-cookie"), /Expires=Thu, 01 Jan 1970/);

  // Existing admin and verification clients consume these legacy error envelopes.
  await pool.end();
  t.mock.method(console, "error", () => {});
  assert.deepEqual(await (await api("GET", "order/list")).json(), { success: false, message: "Error while fetching order list" });
  assert.deepEqual(await (await api("POST", "order/verify", { orderId, success: "true" })).json(),
    { success: false, message: "Error in verifyOrder controller" });
});
