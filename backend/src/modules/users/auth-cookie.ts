import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import { requiredEnv } from "../../config/env.js";

function options(): CookieOptions {
  const production = process.env.NODE_ENV === "production";
  return { httpOnly: true, secure: production, sameSite: production ? "none" : "lax", path: "/" };
}

export function setAuthCookie(res: Response, userId: string) {
  const token = jwt.sign({ userId }, requiredEnv("JWT_SECRET"), { expiresIn: "7d" });
  res.cookie("token", token, { ...options(), maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export function clearAuthCookie(res: Response) {
  res.cookie("token", "", { ...options(), expires: new Date(0) });
}
