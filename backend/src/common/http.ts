import type { Response, RequestHandler } from "express";

declare global {
  namespace Express {
    interface Request {
      user?: { userId?: string };
    }
  }
}

export type MessageResponse = Response<{ success: boolean; message: string }>;
export type DataHandler<T> = RequestHandler<Record<string, string>, { success: true; data: T }, unknown>;
