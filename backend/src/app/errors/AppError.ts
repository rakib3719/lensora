class AppError extends Error {
  public readonly statusCode: number;

  public readonly isOperational: boolean;

  public readonly details?: Record<string, unknown>;

  constructor(statusCode: number, message: string, stack = '', details?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }

    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export default AppError;
