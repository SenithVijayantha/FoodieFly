import type { MessageResponse, DataHandler } from "../../common/http.js";

import { validated } from "../../middleware/validate.middleware.js";
import { foodId, foodInput } from "./food.validation.js";
import * as food from "./food.service.js";

export const add = validated(foodInput, async (input, _req, res: MessageResponse) => {
  await food.add(input);
  res.status(201).json({ success: true, message: "Item added successfully" });
});

export const list: DataHandler<Awaited<ReturnType<typeof food.list>>> = async (_req, res) => {
  res.json({ success: true, data: await food.list() });
};

export const remove = validated(foodId, async (id, _req, res: MessageResponse) => {
  await food.remove(id);
  res.json({ success: true, message: "Item deleted successfully" });
});
