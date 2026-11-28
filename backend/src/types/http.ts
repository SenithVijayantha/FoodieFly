import type { RequestHandler } from "express";

declare global {
  namespace Express {
    interface Request {
      user?: { userId?: string };
    }
  }
}

type Message = { success: boolean; message: string };
export type ApiError = { success: false; message: string };
export type Handler<Body = unknown, Result = Message> = RequestHandler<
  Record<string, string>,
  Result | ApiError,
  Body
>;
