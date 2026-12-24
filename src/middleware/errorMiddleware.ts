import { Request, Response, NextFunction } from "express";

export class AppError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const notFound = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new AppError(`Route not found : ${req.originalUrl}`, 404));
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = 500;
  let message = "Internal server error";

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err instanceof Error) {
    message = err.message || message;

    // Invalid MongoDB ObjectId
    if (err.name === "CastError") {
      statusCode = 404;
      message = "Resource not found";
    }
    if (err.name === "ValidationError") {
      statusCode = 400;
    }
  } else if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof (err as { message?: unknown }).message === "string" &&
    (err as { message: string }).message.trim()
  ) {
    // Plain error objects (e.g., Cloudinary's UploadApiErrorResponse).
    // Intentionally keep statusCode at 500 so an upstream 401 doesn't wipe localStorage.token in axios.ts.
    message = (err as { message: string }).message;
  }

  // MongoDB duplicate key error (code 11000)
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  ) {
    statusCode = 400;
    const keyValue = (err as { keyValue?: Record<string, unknown> }).keyValue;
    const field = keyValue ? Object.keys(keyValue)[0] : "field";
    message = `Duplicate value entered for ${field}`;
  }

  if (statusCode >= 500 || process.env.NODE_ENV !== "production") {
    console.error(`[${statusCode}] API Error:`, err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== "production" &&
      err instanceof Error && { stack: err.stack }),
  });
};