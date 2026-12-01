import { and, eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { cartItems, orders, orderItems } from "../../db/schema.js";
import { lockCart } from "../cart/cart.service.js";
import type { CheckoutInput } from "./order.types.js";
import { restoreItem, snapshot } from "./snapshot.js";
import { checkoutUrl } from "./checkout.js";

export function place(userId: string, input: CheckoutInput) {
  return db.transaction(async tx => {
    await lockCart(tx, userId);
    const [order] = await tx.insert(orders).values({ userId, amount: input.amount, address: input.address })
      .returning({ id: orders._id });
    if (input.items.length) {
      await tx.insert(orderItems).values(input.items.map((item, i) => snapshot(order.id, i, item)));
    }
    await tx.delete(cartItems).where(eq(cartItems.userId, userId));
    return checkoutUrl(input.items, order.id);
  });
}

export async function verify(userId: string, id: string, paid: boolean) {
  const ownedOrder = and(eq(orders._id, id), eq(orders.userId, userId));
  if (paid) await db.update(orders).set({ payment: true }).where(ownedOrder);
  else await db.delete(orders).where(ownedOrder);
}

export async function list(userId?: string) {
  const rows = await db.query.orders.findMany({
    where: userId === undefined ? undefined : eq(orders.userId, userId),
    orderBy: (o, { asc }) => [asc(o.date), asc(o._id)],
    with: { items: { orderBy: (i, { asc }) => [asc(i.position)] } },
  });
  return rows.map(order => ({ ...order, items: order.items.map(restoreItem) }));
}

export async function updateStatus(id: string, status: string) {
  await db.update(orders).set({ status }).where(eq(orders._id, id));
}
