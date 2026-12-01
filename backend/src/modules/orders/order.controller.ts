import type { MessageResponse, DataHandler } from "../../common/http.js";
import type { Response } from "express";
import { currentUserId } from "../../middleware/auth.middleware.js";
import { validated } from "../../middleware/validate.middleware.js";
import * as orders from "./order.service.js";
import { checkout, statusUpdate, verification } from "./order.validation.js";

export const place = validated(checkout, async (input, req, res: Response<{ success: true; session_url: string | null }>) => {
  const url = await orders.place(currentUserId(req), input);
  res.json({ success: true, session_url: url });
});

export const verify = validated(verification, async ({ id, paid }, req, res: MessageResponse) => {
  await orders.verify(currentUserId(req), id, paid);
  res.json({ success: paid, message: paid ? "Paid" : "Not paid" });
});

export const mine: DataHandler<Awaited<ReturnType<typeof orders.list>>> = async (req, res) => {
  res.json({ success: true, data: await orders.list(currentUserId(req)) });
};

export const list: DataHandler<Awaited<ReturnType<typeof orders.list>>> = async (_req, res) => {
  res.json({ success: true, data: await orders.list() });
};

export const updateStatus = validated(statusUpdate, async ({ id, status }, _req, res: MessageResponse) => {
  await orders.updateStatus(id, status);
  res.json({ success: true, message: "Status updated" });
});
