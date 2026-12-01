import { relations, sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

// Text keys also accept original ObjectIds from an imported catalog.
const publicId = () => text("id").primaryKey().default(sql`gen_random_uuid()::text`);
const version = () => integer("version").notNull().default(0);
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  _id: publicId(), name: text().notNull(), email: text().notNull().unique(),
  password: text("password_hash").notNull(), __v: version(),
});

export const foods = pgTable("foods", {
  _id: publicId(), name: text().notNull(), description: text().notNull(),
  price: numeric({ mode: "number" }).notNull(), image: text().notNull(),
  category: text().notNull(), __v: version(), createdAt: created(),
});

export const cartItems = pgTable("cart_items", {
  userId: text("user_id").notNull().references(() => users._id, { onDelete: "cascade" }),
  foodId: text("food_id").notNull().references(() => foods._id, { onDelete: "cascade" }),
  quantity: integer().notNull(),
}, t => [primaryKey({ columns: [t.userId, t.foodId] }), index().on(t.foodId),
  check("positive_cart_quantity", sql`${t.quantity} > 0`)]);

export const orders = pgTable("orders", {
  _id: publicId(),
  userId: text("user_id").notNull().references(() => users._id, { onDelete: "restrict" }),
  amount: numeric({ mode: "number" }).notNull(), address: jsonb().$type<Record<string, string>>().notNull(),
  status: text().notNull().default("processing"), payment: boolean().notNull().default(false),
  date: timestamp({ withTimezone: true }).notNull().defaultNow(), __v: version(),
}, t => [index().on(t.userId, t.date)]);

export const orderItems = pgTable("order_items", {
  orderId: text("order_id").notNull().references(() => orders._id, { onDelete: "cascade" }),
  position: integer().notNull(), name: text().notNull(), price: numeric().notNull(),
  quantity: numeric().notNull(),
  // Form-encoded orders preserve the caller's exact strings in the response.
  priceText: text("price_text"), quantityText: text("quantity_text"),
  attributes: jsonb().$type<Record<string, unknown>>().notNull(),
}, t => [primaryKey({ columns: [t.orderId, t.position] }),
  check("positive_item_quantity", sql`${t.quantity} > 0 AND trunc(${t.quantity}) = ${t.quantity}`)]);

export const orderRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems), user: one(users, { fields: [orders.userId], references: [users._id] }),
}));
export const itemRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders._id] }),
}));
