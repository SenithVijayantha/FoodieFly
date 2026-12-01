import type { orderItems } from "../../db/schema.js";
import type { OrderItem } from "./order.types.js";

export function snapshot(orderId: string, position: number, item: OrderItem) {
  const { name, price, quantity, ...attributes } = item;
  return { orderId, position, name, price: String(Number(price)), quantity: String(Number(quantity)),
    priceText: typeof price === "string" ? price : null,
    quantityText: typeof quantity === "string" ? quantity : null, attributes };
}

export function restoreItem(item: typeof orderItems.$inferSelect): OrderItem {
  return { ...item.attributes, name: item.name, price: item.priceText ?? Number(item.price),
    quantity: item.quantityText ?? Number(item.quantity) };
}
