import { AppError } from "./app-error.js";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isPublicId(value: string): boolean {
  return /^[0-9a-f]{24}$/i.test(value) || /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export function stringField(value: unknown, message: string): string {
  if (typeof value !== "string" || !value) throw new AppError(400, message);
  return value;
}
