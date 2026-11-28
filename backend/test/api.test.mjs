import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import mongoose from "mongoose";
import Stripe from "stripe";
import { app } from "../dist/app.js";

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

test("user, food, cart and order contracts with MongoDB", { skip: !process.env.TEST_MONGO_URI }, async t => {
  const dbName = "foodiefly_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(process.env.TEST_MONGO_URI, { dbName, serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    try { await mongoose.connection.dropDatabase(); } finally { await mongoose.disconnect(); }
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

  const sessions = Object.getPrototypeOf(new Stripe("sk_test_local").checkout.sessions);
  const createSession = t.mock.method(sessions, "create", async () => ({ url: "https://example.test/checkout" }));
  const order = { items: [{ ...food, quantity: 1 }], amount: 6.5, address: { city: "Colombo" } };
  await api("POST", "order/place", { ...order, items: [{}] }, 400);
  const placed = await api("POST", "order/place", order);
  assert.deepEqual(await placed.json(), { success: true, session_url: "https://example.test/checkout" });
  const [saved] = (await (await api("POST", "order/myorders")).json()).data;
  assert.deepEqual(saved.items, order.items);
  assert.equal(saved.status, "processing");
  assert.equal(saved.payment, false);
  const orderId = saved._id;
  const [session] = createSession.mock.calls[0].arguments;
  assert.deepEqual(session.line_items.map(i => [i.price_data.product_data.name, i.price_data.unit_amount, i.quantity]),
    [["Rice", 450, 1], ["Delivery Charges", 200, 1]]);
  assert.equal(session.success_url, `http://localhost:5173/verify?success=true&orderId=${orderId}`);
  assert.equal(session.cancel_url, `http://localhost:5173/verify?success=false&orderId=${orderId}`);
  assert.deepEqual((await (await api("GET", "cart/get")).json()).data, {});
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
  t.mock.method(mongoose.model("order"), "find", () => { throw new Error("private database detail"); });
  t.mock.method(mongoose.model("order"), "findByIdAndUpdate", () => { throw new Error("private database detail"); });
  t.mock.method(console, "error", () => {});
  assert.deepEqual(await (await api("GET", "order/list")).json(), { success: false, message: "Error while fetching order list" });
  assert.deepEqual(await (await api("POST", "order/verify", { orderId, success: "true" })).json(),
    { success: false, message: "Error in verifyOrder controller" });
});
