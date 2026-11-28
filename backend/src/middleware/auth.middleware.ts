import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { requiredEnv } from "../config/env.js";
import { AppError } from "../common/app-error.js";

export const authenticate: RequestHandler = (req, _res, next) => {
  const token: unknown = req.cookies?.token;
  if (!token) throw new AppError(401, "Not Authorized");
  try {
    if (typeof token !== "string") throw new Error("Invalid token");
    const payload = jwt.verify(token, requiredEnv("JWT_SECRET"));
    const userId: unknown = typeof payload === "string" ? undefined : payload.userId;
    req.user = { userId: typeof userId === "string" ? userId : undefined };
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
  next();
};

export function currentUserId(req: Express.Request): string {
  if (!req.user?.userId) throw new AppError(400, "Missing userId");
  return req.user.userId;
}
