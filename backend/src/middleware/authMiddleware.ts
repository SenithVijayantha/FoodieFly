import jwt from "jsonwebtoken";

import { requiredEnv } from "../config/env.js";
import type { Request, Response, NextFunction } from "express";
import type { ApiError } from "../types/http.js";

export const authenticate = async <Body, Result>(
  req: Request<Record<string, string>, Result | ApiError, Body>,
  res: Response<Result | ApiError>,
  next: NextFunction,
) => {
  const token: unknown = req.cookies?.token;
  if (!token)
    return res.status(401).json({ success: false, message: "Not Authorized" });

  try {
    if (typeof token !== "string") throw new Error("Invalid token");
    const secret = requiredEnv("JWT_SECRET");
    const decoded = jwt.verify(token, secret);
    const userId: unknown = typeof decoded === "string" ? undefined : decoded.userId;
    req.user = { userId: typeof userId === "string" ? userId : undefined };
    // console.log(req.user);
    next();
  } catch (error) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
};
