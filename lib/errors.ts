/**
 * Application error types and safe error handling.
 *
 * Production error responses must never expose stack traces or internal data.
 */

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(message, 404, true);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(message, 401, true);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(message, 403, true);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation error") {
    super(message, 400, true);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict") {
    super(message, 409, true);
  }
}

/**
 * Convert an unknown error into a safe client-facing response.
 * Never includes stack traces in production.
 */
export function safeErrorResponse(
  err: unknown,
  isProduction: boolean
): { message: string; statusCode: number } {
  if (err instanceof AppError) {
    return { message: err.message, statusCode: err.statusCode };
  }

  // In production, never leak internal error details
  if (isProduction) {
    return { message: "Internal server error", statusCode: 500 };
  }

  return {
    message: err instanceof Error ? err.message : "Unknown error",
    statusCode: 500,
  };
}