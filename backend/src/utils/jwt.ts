import jwt from "jsonwebtoken";

import type { CookieOptions, Response } from "express";
import type { Types } from "mongoose";
import { requiredEnv } from "../config/env.js";

type TokenPayload = { userId: Types.ObjectId };

const createJwtToken = (payload: TokenPayload): string => {
  const secret = requiredEnv("JWT_SECRET");

  const signOpts: jwt.SignOptions = { expiresIn: "7d" };
  return jwt.sign(payload, secret, signOpts);
};

export const setAuthCookie = (res: Response, payload: TokenPayload): string => {
  const token = createJwtToken(payload);

  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" ? true : false,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };

  res.cookie("token", token, cookieOptions);
  return token;
};
