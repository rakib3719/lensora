import type { RequestHandler } from 'express';

import { logger } from '../utils/logger';

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'code',
  'password',
  'secret',
  'key',
  'signature'
]);

const redactPath = (originalUrl: string): string => {
  const [pathname, rawQuery] = originalUrl.split('?');
  if (!rawQuery) {
    return pathname;
  }

  const params = new URLSearchParams(rawQuery);
  for (const key of params.keys()) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
      params.set(key, '[REDACTED]');
    }
  }

  const sanitizedQuery = params.toString();
  return sanitizedQuery ? `${pathname}?${sanitizedQuery}` : pathname;
};

const requestLogger: RequestHandler = (req, res, next) => {
  const startedAt = Date.now();
  const safePath = redactPath(req.originalUrl);

  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    logger.info(`${req.method} ${safePath} ${res.statusCode} - ${durationMs}ms`);
  });

  next();
};

export default requestLogger;
