import type { ErrorRequestHandler } from "express";
import multer from "multer";
import { AppError } from "../common/app-error.js";

function clientError(error: unknown): AppError | undefined {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    return new AppError(error.code === "LIMIT_FILE_SIZE" ? 413 : 400, error.message);
  }
  // Express body parsers attach an HTTP status to malformed or oversized input.
  if (error instanceof Error && "status" in error && typeof error.status === "number"
    && error.status >= 400 && error.status < 500) {
    return new AppError(error.status, error.status === 413 ? "Request too large" : "Invalid request");
  }
}

// Some existing endpoints have distinct public messages or a legacy HTTP 200 on failure.
export function handleErrors(message = "Internal Server Error", status = 500): ErrorRequestHandler {
  return (error: unknown, _req, res, next) => {
    if (res.headersSent) return next(error);
    const operational = clientError(error);
    if (!operational) console.error(error);
    res.status(operational?.status ?? status).json({
      success: false,
      message: operational?.message ?? message,
    });
  };
}
