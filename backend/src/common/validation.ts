import { AppError } from "./app-error.js";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function stringField(value: unknown, message: string): string {
  if (typeof value !== "string" || !value) throw new AppError(400, message);
  return value;
}
