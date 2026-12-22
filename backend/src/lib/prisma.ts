import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

import config, { requireDatabaseUrl } from '../app/config';

const globalForPrisma = globalThis as unknown as {
  lensoraPool?: Pool;
  lensoraPrisma?: PrismaClient;
};

export interface DatabaseCheckResult {
  readonly ok: boolean;
  readonly latencyMs: number;
  readonly reason?: 'MISSING_URL' | 'INVALID_URL' | 'CONNECTION_ERROR';
  readonly error?: string;
}

const sanitizeDbError = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return 'Unknown database connection error.';
  }

  // Strip any accidental credential-bearing URLs before returning diagnostics
  return error.message.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED_DATABASE_URL]');
};

export const getPool = (): Pool => {
  const connectionString = requireDatabaseUrl();

  if (!globalForPrisma.lensoraPool) {
    globalForPrisma.lensoraPool = new Pool({
      connectionString,
      connectionTimeoutMillis: config.database.connectTimeoutMs,
      idleTimeoutMillis: 30000,
      max: 10
    });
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
