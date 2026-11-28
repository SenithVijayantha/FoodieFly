import type { MessageResponse } from "../../common/http.js";
import type { RequestHandler, Response } from "express";
import { validated } from "../../middleware/validate.middleware.js";
import { setAuthCookie, clearAuthCookie } from "./auth-cookie.js";
import { credentials, registration } from "./user.validation.js";
import * as users from "./user.service.js";

export const signIn = validated(credentials, async (input, _req, res: MessageResponse) => {
  setAuthCookie(res, await users.signIn(input));
  res.json({ success: true, message: "User signed in successfully" });
});

export const signUp = validated(registration, async (input, _req, res: Response<{
  success: true; data: Awaited<ReturnType<typeof users.signUp>>; message: string;
}>) => {
  const user = await users.signUp(input);
  setAuthCookie(res, user._id.toString());
  res.status(201).json({ success: true, data: user, message: "User created successfully" });
});

export const signOut: RequestHandler = (_req, res) => {
  clearAuthCookie(res);
  res.json({ success: true });
};

export const authStatus: RequestHandler = (req, res) => {
  const success = Boolean(req.user?.userId);
  res.json({ success, message: success ? "Authorized" : "Not authorized" });
};
