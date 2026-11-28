import validator from "validator";
import { AppError } from "../../common/app-error.js";
import { isRecord, stringField } from "../../common/validation.js";
import type { CheckoutInput, OrderItem } from "./order.model.js";

function numeric(value: unknown): value is number | string {
  return (typeof value === "number" || (typeof value === "string" && value.trim() !== ""))
    && Number.isFinite(Number(value));
}

function isItem(value: unknown): value is OrderItem {
  return isRecord(value) && typeof value.name === "string" && value.name.length > 0
    && numeric(value.price) && numeric(value.quantity)
    && Number.isSafeInteger(Number(value.quantity)) && Number(value.quantity) > 0;
}

function isAddress(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every(field => typeof field === "string");
}

export function checkout(body: unknown): CheckoutInput {
  if (!isRecord(body) || !Array.isArray(body.items) || !body.items.every(isItem)
    || !numeric(body.amount) || !isAddress(body.address)) {
    throw new AppError(400, "Invalid order");
  }
  return { items: body.items, amount: Number(body.amount), address: body.address };
}

function orderId(value: unknown) {
  if (typeof value !== "string" || !validator.isMongoId(value)) throw new AppError(400, "Invalid order id");
  return value;
}

export function verification(body: unknown) {
  const fields = isRecord(body) ? body : {};
  const id = orderId(fields.orderId);
  if (fields.success !== "true" && fields.success !== "false") throw new AppError(400, "Invalid payment result");
  return { id, paid: fields.success === "true" };
}

export function statusUpdate(body: unknown) {
  const fields = isRecord(body) ? body : {};
  return { id: orderId(fields.orderId), status: stringField(fields.status, "Missing order status") };
}
