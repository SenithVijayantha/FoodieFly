import "dotenv/config";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { sql } from "drizzle-orm";
import { db, disconnectDatabase } from "../dist/config/database.js";
import { users, foods, cartItems, orders, orderItems } from "../dist/db/schema.js";
import { checkout } from "../dist/modules/orders/order.validation.js";
import { snapshot } from "../dist/modules/orders/snapshot.js";

const directory = process.argv[2];
function fail(message) { throw new Error(message); }
function id(value) {
  const key = value?.$oid ?? value;
  if (typeof key !== "string" || !/^[a-f0-9]{24}$/.test(key)) fail("invalid ObjectId");
  return key;
}
function string(value) {
  if (typeof value !== "string" || !value) fail("missing string field");
  return value;
}
function number(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) fail("invalid numeric field");
  return value;
}
async function read(name, convert) {
  const documents = JSON.parse(await readFile(join(directory, name + ".json"), "utf8"));
  if (!Array.isArray(documents)) fail(name + ".json must contain an array");
  const seen = new Set();
  const rows = documents.map((doc, i) => {
    try {
      const _id = id(doc._id);
      if (seen.has(_id)) fail("duplicate ID");
      seen.add(_id);
      const __v = doc.__v ?? 0;
      if (!Number.isInteger(__v)) fail("invalid version");
      return convert(doc, { _id, __v });
    } catch (error) { fail(name + " record " + (i + 1) + ": " + error.message); }
  });
  console.log("Read", rows.length, name);
  return rows;
}

async function run() {
  if (!directory || !process.env.DATABASE_URL) fail("Supply an export directory and DATABASE_URL");
  const carts = [], items = [];
  const accounts = await read("users", (u, base) => {
    const entries = u.cartData ?? {};
    if (typeof entries !== "object" || Array.isArray(entries)) fail("invalid cart");
    for (const [key, quantity] of Object.entries(entries)) {
      if (!Number.isSafeInteger(quantity) || quantity <= 0) fail("invalid cart quantity");
      carts.push({ userId: base._id, foodId: id(key), quantity });
    }
    return { ...base, name: string(u.name), email: string(u.email), password: string(u.password) };
  });
  const menu = await read("foods", (f, base) => ({
    ...base, name: string(f.name), description: string(f.description), price: number(f.price),
    image: string(f.image), category: string(f.category),
    createdAt: new Date(parseInt(base._id.slice(0, 8), 16) * 1000),
  }));
  const history = await read("orders", (o, base) => {
    const input = checkout(o);
    for (const [i, item] of input.items.entries()) {
      if (item._id?.$oid) item._id = id(item._id);
      items.push(snapshot(base._id, i, item));
    }
    const date = new Date(string(o.date?.$date ?? o.date));
    if (!Number.isFinite(date.getTime()) || typeof o.payment !== "boolean") fail("invalid date or payment");
    return { ...base, userId: id(o.userId), date, status: string(o.status), payment: o.payment,
      amount: input.amount, address: input.address };
  });
  const userIds = new Set(accounts.map(user => user._id));
  const foodIds = new Set(menu.map(food => food._id));
  const emails = new Set();
  for (const user of accounts) {
    if (emails.has(user.email)) fail("Duplicate email on user " + user._id);
    emails.add(user.email);
  }
  for (const cart of carts) {
    if (!foodIds.has(cart.foodId)) fail("Missing food " + cart.foodId + " in cart for " + cart.userId);
  }
  for (const order of history) {
    if (!userIds.has(order.userId)) fail("Missing customer on order " + order._id);
  }
  const tables = [
    ["users", users, accounts, ["_id"]], ["foods", foods, menu, ["_id"]],
    ["orders", orders, history, ["_id"]], ["cart_items", cartItems, carts, ["userId", "foodId"]],
    ["order_items", orderItems, items, ["orderId", "position"]],
  ];
  await db.transaction(async tx => {
    // An offline cutover must observe a single stable target, including on retries.
    await tx.execute(sql`LOCK TABLE users, foods, orders, cart_items, order_items IN EXCLUSIVE MODE`);
    for (const [name, table, rows, keys] of tables) {
      for (let offset = 0; offset < rows.length; offset += 250) {
        await tx.insert(table).values(rows.slice(offset, offset + 250)).onConflictDoNothing();
      }
      const actual = await tx.select().from(table);
      const key = row => JSON.stringify(keys.map(k => row[k]));
      const expected = new Map(rows.map(row => [key(row), row]));
      if (actual.length !== rows.length) fail(name + " record count mismatch");
      for (const row of actual) {
        // PostgreSQL may normalize the string representation of numeric columns.
        if (table === orderItems) {
          row.price = String(Number(row.price));
          row.quantity = String(Number(row.quantity));
        }
        if (!isDeepStrictEqual(expected.get(key(row)), row)) fail(name + " conflicting row " + key(row));
      }
      console.log("Verified", actual.length, name);
    }
  });
  console.log("Import committed");
}

try { await run(); }
catch (error) {
  // Driver messages can include source records and password hashes.
  console.error("Import failed:", error.cause?.code ?? (error.query ? "database error" : error.message));
  process.exitCode = 1;
} finally { await disconnectDatabase(); }
