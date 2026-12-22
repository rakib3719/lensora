import { createLogger, format, transports } from 'winston';

import config from '../config';

const { combine, timestamp, printf, colorize, errors } = format;

const redactSensitiveText = (value: string): string =>
  value
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED_DATABASE_URL]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');

const logFormat = printf(({ level, message, timestamp: ts, stack }) => {
  const raw = typeof stack === 'string' ? stack : String(message);
  return `${String(ts)} ${level}: ${redactSensitiveText(raw)}`;
});

export const logger = createLogger({
  level: config.app.logLevel,
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    config.app.nodeEnv === 'development' ? colorize() : format.uncolorize(),
    logFormat
  ),
  transports: [new transports.Console({ silent: config.app.nodeEnv === 'test' })]
});
