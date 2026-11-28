import { AppError } from "../../common/app-error.js";
import UserModel from "../users/user.model.js";

export async function getCart(userId: string) {
  const user = await UserModel.findById(userId);
  if (!user) throw new Error("User not found");
  return user.cartData || {};
}

export async function addItem(userId: string, itemId: string) {
  const cartData = await getCart(userId);
  cartData[itemId] = (cartData[itemId] || 0) + 1;
  await UserModel.findByIdAndUpdate(userId, { cartData });
}

export async function removeItem(userId: string, itemId: string) {
  const cartData = await getCart(userId);
  if (cartData[itemId] === undefined) throw new AppError(400, "Item not in cart");
  if (cartData[itemId] > 1) cartData[itemId] -= 1;
  else delete cartData[itemId];
  await UserModel.findByIdAndUpdate(userId, { cartData });
}

export async function clearCart(userId: string) {
  await UserModel.findByIdAndUpdate(userId, { cartData: {} });
}
