import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import config from '../config';
import AppError from '../errors/AppError';
import { logger } from '../utils/logger';

type ErrorSource = {
  path: string;
  message: string;
};

type PrismaKnownError = {
  code: string;
  meta?: {
    target?: unknown;
  };
};

const isPrismaKnownError = (error: unknown): error is PrismaKnownError => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  );
};

const redactSecrets = (value: string): string =>
  value
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[REDACTED_DATABASE_URL]')
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^:\s'"]+:[^@\s'"]+@[^\s'"]+/gi, '[REDACTED_URL]');

const isMalformedJsonError = (error: unknown): boolean => {
  return (
    error instanceof SyntaxError &&
    'status' in error &&
    (error as { status?: unknown }).status === 400 &&
    'body' in error
  );
};

const globalErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let statusCode = 500;
  let message = 'Something went wrong.';
  let details: Record<string, unknown> | undefined;
  let errorSources: ErrorSource[] = [
    {
      path: '',
      message
    }
  ];

  if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed.';
    errorSources = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message
    }));
  } else if (isMalformedJsonError(err)) {
    statusCode = 400;
    message = 'Invalid JSON payload.';
    errorSources = [
      {
        path: 'body',
        message
      }
    ];
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
    errorSources = [
      {
        path: '',
        message: err.message
      }
    ];
  } else if (isPrismaKnownError(err) && err.code === 'P2002') {
    statusCode = 409;
    message = 'Duplicate resource.';
    const targetPath = Array.isArray(err.meta?.target) ? err.meta.target.map(String).join('.') : '';
    errorSources = [
      {
        path: targetPath,
        message
      }
    ];
  } else if (isPrismaKnownError(err) && err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested resource was not found.';
    errorSources = [
      {
        path: '',
        message
      }
    ];
  } else if (err instanceof Error) {
    message =
      config.app.nodeEnv === 'production' ? 'Internal server error.' : redactSecrets(err.message);
    errorSources = [
      {
        path: '',
        message
      }
    ];
  }

  if (statusCode >= 500) {
    logger.error('Unhandled request error:', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errorSources,
    ...(details ? { details } : {}),
    stack:
      config.app.nodeEnv === 'development' && err instanceof Error && err.stack
        ? redactSecrets(err.stack)
        : undefined
  });
};

export default globalErrorHandler;
