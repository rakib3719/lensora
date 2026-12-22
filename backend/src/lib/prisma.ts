import net from 'node:net';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

import config, { requireDatabaseUrl } from '../app/config';
import { logger } from '../app/utils/logger';

const globalForPrisma = globalThis as unknown as {
  lensoraPool?: Pool;
  lensoraPrisma?: PrismaClient;
  autoSelectFamilyConfigured?: boolean;
};

const configureSocketTimeouts = (): void => {
  if (globalForPrisma.autoSelectFamilyConfigured) {
    return;
  }

  // Node 20+ defaults Happy Eyeballs attempt timeout to 250ms, which can drop
  // high-RTT IPv4 connections (e.g. Asia/Dhaka -> Neon us-east-2) as AggregateError.
  if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
    const attemptTimeoutMs = Math.min(5000, Math.max(1000, config.database.connectTimeoutMs));
    net.setDefaultAutoSelectFamilyAttemptTimeout(attemptTimeoutMs);
  }
  globalForPrisma.autoSelectFamilyConfigured = true;
};

export interface DatabaseCheckResult {
  readonly ok: boolean;
  readonly latencyMs: number;
  readonly reason?: 'MISSING_URL' | 'INVALID_URL' | 'CONNECTION_ERROR';
  readonly error?: string;
}

const redactCredentials = (value: string): string =>
  value
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[REDACTED_DATABASE_URL]')
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^:\s'"]+:[^@\s'"]+@[^\s'"]+/gi, '[REDACTED_URL]');

const extractErrorMessage = (error: unknown): string => {
  if (error instanceof AggregateError) {
    const innerMessages = error.errors
      .map((item) => (item instanceof Error ? item.message : String(item)))
      .filter((msg) => msg.trim().length > 0);
    if (innerMessages.length > 0) {
      return innerMessages.join('; ');
    }
    return error.message || 'Database connection failed (AggregateError).';
  }

  if (error instanceof Error) {
    return error.message || error.name || 'Unknown database connection error.';
  }

  return 'Unknown database connection error.';
};

const sanitizeDbError = (error: unknown): string => {
  return redactCredentials(extractErrorMessage(error));
};

export const getPool = (): Pool => {
  const connectionString = requireDatabaseUrl();

  if (!globalForPrisma.lensoraPool) {
    configureSocketTimeouts();
    const pool = new Pool({
      connectionString,
      connectionTimeoutMillis: config.database.connectTimeoutMs,
      idleTimeoutMillis: 30000,
      max: 10
    });
    pool.on('error', (err) => {
      logger.error(`Unexpected PostgreSQL pool error: ${sanitizeDbError(err)}`);
    });
    globalForPrisma.lensoraPool = pool;
  }

  return globalForPrisma.lensoraPool;
};

export const getPrismaClient = (): PrismaClient => {
  if (!globalForPrisma.lensoraPrisma) {
    const adapter = new PrismaPg(getPool());
    globalForPrisma.lensoraPrisma = new PrismaClient({
      adapter,
      log: config.app.nodeEnv === 'development' ? ['warn', 'error'] : ['error']
    });
  }

  return globalForPrisma.lensoraPrisma;
};

export const checkDatabaseConnection = async (): Promise<DatabaseCheckResult> => {
  const rawUrl = config.database.url;
  if (!rawUrl) {
    return {
      ok: false,
      latencyMs: 0,
      reason: 'MISSING_URL',
      error: 'DATABASE_URL is not configured.'
    };
  }

  const startedAt = Date.now();
  try {
    const prisma = getPrismaClient();
    await prisma.$queryRawUnsafe('SELECT 1');
    return {
      ok: true,
      latencyMs: Date.now() - startedAt
    };
  } catch (error: unknown) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      reason: 'CONNECTION_ERROR',
      error: sanitizeDbError(error)
    };
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  if (globalForPrisma.lensoraPrisma) {
    await globalForPrisma.lensoraPrisma.$disconnect();
    globalForPrisma.lensoraPrisma = undefined;
  }

  if (globalForPrisma.lensoraPool) {
    await globalForPrisma.lensoraPool.end();
    globalForPrisma.lensoraPool = undefined;
  }
};
