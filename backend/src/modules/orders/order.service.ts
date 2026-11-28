import { clearCart } from "../cart/cart.service.js";
import OrderModel, { type CheckoutInput } from "./order.model.js";
import { checkoutUrl } from "./checkout.js";

export async function place(userId: string, input: CheckoutInput) {
  const order = await OrderModel.create({ ...input, userId });
  await clearCart(userId);
  return checkoutUrl(input.items, order._id.toString());
}

export async function verify(id: string, paid: boolean) {
  if (paid) await OrderModel.findByIdAndUpdate(id, { payment: true });
  else await OrderModel.findByIdAndDelete(id);
}

export function list(userId?: string) {
  return OrderModel.find(userId === undefined ? {} : { userId }).exec();
}

export async function updateStatus(id: string, status: string) {
  await OrderModel.findByIdAndUpdate(id, { status });
}
