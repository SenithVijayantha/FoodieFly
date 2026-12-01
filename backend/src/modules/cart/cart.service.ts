import { and, eq, sql } from "drizzle-orm";
import { AppError } from "../../common/app-error.js";
import { db } from "../../config/database.js";
import { cartItems, users } from "../../db/schema.js";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Serialize writes to one cart, including a checkout of an empty cart.
export async function lockCart(tx: Transaction, userId: string) {
  const [user] = await tx.select({ id: users._id }).from(users).where(eq(users._id, userId)).for("update");
  if (!user) throw new AppError(404, "User not found");
}

export async function getCart(userId: string) {
  const rows = await db.select({ id: cartItems.foodId, quantity: cartItems.quantity }).from(cartItems)
    .where(eq(cartItems.userId, userId));
  return Object.fromEntries(rows.map(row => [row.id, row.quantity]));
}

export async function addItem(userId: string, itemId: string) {
  await db.transaction(async tx => {
    await lockCart(tx, userId);
    await tx.insert(cartItems).values({ userId, foodId: itemId, quantity: 1 }).onConflictDoUpdate({
      target: [cartItems.userId, cartItems.foodId], set: { quantity: sql`${cartItems.quantity} + 1` },
    });
  });
}

export async function removeItem(userId: string, itemId: string) {
  await db.transaction(async tx => {
    await lockCart(tx, userId);
    const key = and(eq(cartItems.userId, userId), eq(cartItems.foodId, itemId));
    const [item] = await tx.select({ quantity: cartItems.quantity }).from(cartItems).where(key).for("update");
    if (!item) throw new AppError(400, "Item not in cart");
    if (item.quantity === 1) await tx.delete(cartItems).where(key);
    else await tx.update(cartItems).set({ quantity: item.quantity - 1 }).where(key);
  });
}
