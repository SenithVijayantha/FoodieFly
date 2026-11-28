import type { MessageResponse, DataHandler } from "../../common/http.js";

import { isRecord, stringField } from "../../common/validation.js";
import { currentUserId } from "../../middleware/auth.middleware.js";
import { validated } from "../../middleware/validate.middleware.js";
import * as cart from "./cart.service.js";

function itemId(body: unknown) {
  return stringField(isRecord(body) && body.itemId, "Missing itemId");
}

export const add = validated(itemId, async (id, req, res: MessageResponse) => {
  await cart.addItem(currentUserId(req), id);
  res.status(201).json({ success: true, message: "Added to cart" });
});

export const remove = validated(itemId, async (id, req, res: MessageResponse) => {
  await cart.removeItem(currentUserId(req), id);
  res.json({ success: true, message: "Removed from cart" });
});

export const get: DataHandler<Awaited<ReturnType<typeof cart.getCart>>> = async (req, res) => {
  res.json({ success: true, data: await cart.getCart(currentUserId(req)) });
};
