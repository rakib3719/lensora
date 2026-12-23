import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';

import dotenv from 'dotenv';
import { Pool } from 'pg';

import {
  type AppConfig,
  buildConfig,
  validateDbEnv,
  validateEnv
} from '../src/app/config/env-schema';

const execFileAsync = promisify(execFile);
const requireFromBackend = createRequire(path.resolve(process.cwd(), 'package.json'));

type CheckStatus = 'PASS' | 'FAIL' | 'WARN' | 'INFO' | 'SKIP';

interface CheckEntry {
  status: CheckStatus;
  label: string;
  detail?: string;
  remediation?: string;
}

const BACKEND_ROOT = process.cwd();
const SUBPROCESS_TIMEOUT_MS = 30000;
const NPX_BIN = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const sanitizeText = (value: string): string =>
  value
    .replace(/postgres(?:ql)?:\/\/[^\s'"]*@[^\s'"]+/gi, '[REDACTED_DATABASE_URL]')
    .replace(/postgres(?:ql)?:\/\/[a-z0-9.-]+(?::\d+)?\/[^\s'"]+/gi, '[REDACTED_DATABASE_URL]')
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^:\s'"]+:[^@\s'"]+@[^\s'"]+/gi, '[REDACTED_URL]')
    .replace(/sk_(?:live|test)_[A-Za-z0-9]+/gi, '[REDACTED_STRIPE_KEY]')
    .replace(/whsec_[A-Za-z0-9]+/gi, '[REDACTED_WEBHOOK_SECRET]');

const formatErrorDetail = (error: unknown): string => {
  if (error instanceof AggregateError) {
    const inner = error.errors
      .map((item) => (item instanceof Error ? item.message : String(item)))
      .filter((msg) => msg.trim().length > 0);
    if (inner.length > 0) {
      return sanitizeText(inner.join('; '));
    }
    return sanitizeText(error.message || 'Connection failed (AggregateError).');
  }

  if (error instanceof Error) {
    return sanitizeText(error.message || error.name || 'Connection failed.');
  }

  return 'Connection failed.';
};

const runCli = async (
  args: string[]
): Promise<{ ok: boolean; stdout: string; stderr: string; errorMessage?: string }> => {
  try {
    const { stdout, stderr } = await execFileAsync(NPX_BIN, args, {
      cwd: BACKEND_ROOT,
      timeout: SUBPROCESS_TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
      env: process.env
    });
    return { ok: true, stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (error: unknown) {
    const err = error as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      stdout: (err.stdout ?? '').trim(),
      stderr: (err.stderr ?? '').trim(),
      errorMessage: sanitizeText(err.message ?? 'Command execution failed.')
    };
  }
};

const checkNodeRuntime = (): CheckEntry => {
  const major = Number(process.versions.node.split('.')[0]);
  if (Number.isFinite(major) && major >= 20) {
    return {
      status: 'PASS',
      label: `Node.js runtime (v${process.versions.node})`
    };
  }

  return {
    status: 'FAIL',
    label: `Node.js runtime (v${process.versions.node})`,
    remediation: 'Upgrade to Node.js >= 20 LTS.'
  };
};

const checkDependencies = (): CheckEntry => {
  const requiredPackages = [
    'express',
    'prisma',
    '@prisma/client',
    '@prisma/adapter-pg',
    'pg',
    'zod',
    'dotenv',
    'typescript',
    'eslint'
  ];

  const missing: string[] = [];
  for (const pkg of requiredPackages) {
    try {
      requireFromBackend.resolve(`${pkg}/package.json`);
    } catch {
      const fallbackPkgJson = path.join(
        BACKEND_ROOT,
        'node_modules',
        ...pkg.split('/'),
        'package.json'
      );
      if (!fs.existsSync(fallbackPkgJson)) {
        missing.push(pkg);
      }
    }
  }

  if (missing.length === 0) {
    return { status: 'PASS', label: 'Dependencies' };
  }

  return {
    status: 'FAIL',
    label: 'Dependencies',
    detail: `Missing packages: ${missing.join(', ')}`,
    remediation: 'Run `npm install` inside backend/.'
  };
};

const checkEnvironmentFiles = (): CheckEntry => {
  const envPath = path.join(BACKEND_ROOT, '.env');
  const examplePath = path.join(BACKEND_ROOT, '.env.example');

  if (!fs.existsSync(examplePath)) {
    return {
      status: 'FAIL',
      label: 'Environment configuration',
      detail: 'backend/.env.example is missing.',
      remediation: 'Restore backend/.env.example.'
    };
  }

  if (!fs.existsSync(envPath)) {
    return {
      status: 'WARN',
      label: 'Environment configuration (.env missing, using process env)',
      remediation: 'Copy backend/.env.example to backend/.env and set DATABASE_URL.'
    };
  }

  return { status: 'PASS', label: 'Environment configuration' };
};

interface DbConnectionConfig {
  readonly url: string | undefined;
  readonly connectTimeoutMs: number;
}

const checkDbEnvironmentValidation = (): {
  entry: CheckEntry;
  dbConfig: DbConnectionConfig | null;
} => {
  try {
    const parsed = validateDbEnv(process.env);
    return {
      entry: { status: 'PASS', label: 'Database environment validation' },
      dbConfig: {
        url: parsed.DATABASE_URL,
        connectTimeoutMs: parsed.DB_CONNECT_TIMEOUT_MS
      }
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? sanitizeText(error.message) : 'Invalid database config.';
    return {
      entry: {
        status: 'FAIL',
        label: 'Database environment validation',
        detail: msg,
        remediation:
          'Fix DATABASE_URL/DIRECT_URL in backend/.env (must be a valid postgres:// or postgresql:// URL).'
      },
      dbConfig: null
    };
  }
};

const checkEnvironmentValidation = (): { entry: CheckEntry; config: AppConfig | null } => {
  try {
    const parsed = validateEnv(process.env);
    return {
      entry: { status: 'PASS', label: 'Environment variable validation' },
      config: buildConfig(parsed)
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? sanitizeText(error.message) : 'Invalid environment.';
    return {
      entry: {
        status: 'FAIL',
        label: 'Environment variable validation',
        detail: msg,
        remediation:
          'Fix invalid environment variables in backend/.env (DATABASE_URL must be a valid postgres:// or postgresql:// URL).'
      },
      config: null
    };
  }
};

const checkTypeScript = async (): Promise<CheckEntry> => {
  const tsconfigPath = fs.existsSync(path.join(BACKEND_ROOT, 'tsconfig.typecheck.json'))
    ? 'tsconfig.typecheck.json'
    : 'tsconfig.json';
  const res = await runCli(['tsc', '--noEmit', '-p', tsconfigPath]);
  if (res.ok) {
    return { status: 'PASS', label: 'TypeScript' };
  }

  return {
    status: 'FAIL',
    label: 'TypeScript',
    detail: sanitizeText(res.stdout || res.stderr || res.errorMessage || 'Typecheck failed.'),
    remediation: 'Run `npm run typecheck` inside backend/ and resolve compiler errors.'
  };
};

const checkEslint = async (): Promise<CheckEntry> => {
  const res = await runCli(['eslint', 'src', 'scripts']);
  if (res.ok) {
    return { status: 'PASS', label: 'ESLint' };
  }

  return {
    status: 'FAIL',
    label: 'ESLint',
    detail: sanitizeText(res.stdout || res.stderr || res.errorMessage || 'ESLint failed.'),
    remediation: 'Run `npm run lint` inside backend/ and fix reported issues.'
  };
};

const checkPrismaConfig = (): CheckEntry => {
  const configPath = path.join(BACKEND_ROOT, 'prisma.config.ts');
  if (fs.existsSync(configPath)) {
    return { status: 'PASS', label: 'Prisma configuration' };
  }
  return {
    status: 'FAIL',
    label: 'Prisma configuration',
    remediation: 'Ensure backend/prisma.config.ts exists.'
  };
};

const checkPrismaSchema = async (): Promise<CheckEntry> => {
  const res = await runCli(['prisma', 'validate']);
  if (res.ok) {
    return { status: 'PASS', label: 'Prisma schema' };
  }
  return {
    status: 'FAIL',
    label: 'Prisma schema',
    detail: sanitizeText(res.stderr || res.stdout || res.errorMessage || 'Schema invalid.'),
    remediation: 'Run `npm run db:validate` inside backend/ to inspect schema errors.'
  };
};

const checkPrismaClient = (): CheckEntry => {
  try {
    const clientModule = requireFromBackend('@prisma/client') as {
      PrismaClient?: unknown;
      Prisma?: { ModelName?: Record<string, string> };
    };
    if (
      typeof clientModule.PrismaClient === 'function' &&
      clientModule.Prisma?.ModelName &&
      'User' in clientModule.Prisma.ModelName &&
      'Booking' in clientModule.Prisma.ModelName
    ) {
      return { status: 'PASS', label: 'Prisma Client' };
    }
    return {
      status: 'FAIL',
      label: 'Prisma Client',
      detail: 'Generated Prisma Client does not match Lensora schema.',
      remediation: 'Run `npm run db:generate` inside backend/.'
    };
  } catch {
    return {
      status: 'FAIL',
      label: 'Prisma Client',
      remediation: 'Run `npm run db:generate` inside backend/.'
    };
  }
};

const checkDatabaseConnectivity = async (
  dbConfig: DbConnectionConfig | null
): Promise<{ entries: CheckEntry[]; connected: boolean }> => {
  if (!dbConfig) {
    return {
      connected: false,
      entries: [
        {
          status: 'FAIL',
          label: 'PostgreSQL connection',
          detail: 'Skipped live connection because environment variable validation failed.',
          remediation: 'Provide a valid PostgreSQL connection string in DATABASE_URL.'
        }
      ]
    };
  }

  const databaseUrl = dbConfig.url;
  if (!databaseUrl) {
    return {
      connected: false,
      entries: [
        {
          status: 'FAIL',
          label: 'PostgreSQL connection',
          detail: 'DATABASE_URL is not set (missing credentials).',
          remediation:
            'Paste your Neon PostgreSQL connection string into backend/.env under DATABASE_URL= and re-run `npm run check`.'
        }
      ]
    };
  }

  if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
    const attemptTimeoutMs = Math.min(5000, Math.max(1000, dbConfig.connectTimeoutMs));
    net.setDefaultAutoSelectFamilyAttemptTimeout(attemptTimeoutMs);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: dbConfig.connectTimeoutMs,
    max: 1
  });
  pool.on('error', () => undefined);

  const startedAt = Date.now();
  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT 1');
      const latencyMs = Date.now() - startedAt;
      return {
        connected: true,
        entries: [
          { status: 'PASS', label: 'PostgreSQL connection' },
          { status: 'PASS', label: 'Database query (SELECT 1)' },
          { status: 'INFO', label: `Database latency: ${latencyMs} ms` }
        ]
      };
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    const msg = formatErrorDetail(error);
    const isAuthFailure = /password authentication failed|role .* does not exist/i.test(msg);
    return {
      connected: false,
      entries: [
        {
          status: 'FAIL',
          label: 'PostgreSQL connection',
          detail: isAuthFailure ? 'Invalid database credentials.' : msg,
          remediation: isAuthFailure
            ? 'Verify username, password, and database name in Neon DATABASE_URL.'
            : 'Verify Neon host reachability, network access, and ?sslmode=require in DATABASE_URL.'
        }
      ]
    };
  } finally {
    await pool.end().catch(() => undefined);
  }
};

const checkMigrations = async (dbConnected: boolean): Promise<CheckEntry> => {
  const migrationsDir = path.join(BACKEND_ROOT, 'prisma', 'migrations');
  const hasMigrationsFolder =
    fs.existsSync(migrationsDir) &&
    fs.readdirSync(migrationsDir).some((entry) => !entry.startsWith('.'));

  if (!hasMigrationsFolder) {
    return {
      status: 'WARN',
      label: 'Initial migration pending',
      remediation:
        'After setting DATABASE_URL, run `npx prisma migrate dev --name init` inside backend/.'
    };
  }

  if (!dbConnected) {
    return {
      status: 'SKIP',
      label: 'Database migration status (database not connected)'
    };
  }

  const res = await runCli(['prisma', 'migrate', 'status']);
  if (res.ok) {
    return { status: 'PASS', label: 'Database migrations' };
  }

  return {
    status: 'WARN',
    label: 'Database migrations pending',
    detail: sanitizeText(res.stdout || res.stderr || 'Pending migrations detected.'),
    remediation: 'Run `npm run db:migrate` (dev) or `npm run db:deploy` (prod) inside backend/.'
  };
};

const checkOptionalIntegrations = (cfg: AppConfig | null): CheckEntry[] => {
  if (!cfg) {
    return [{ status: 'SKIP', label: 'Optional integrations (env validation failed)' }];
  }

  const evaluateGroup = (name: string, values: Record<string, string | undefined>): CheckEntry => {
    const entries = Object.entries(values);
    const presentCount = entries.filter(([, val]) => Boolean(val)).length;

    if (presentCount === 0) {
      return { status: 'SKIP', label: `${name} integration disabled` };
    }

    if (presentCount === entries.length) {
      return { status: 'PASS', label: `${name} integration configured` };
    }

    const missingKeys = entries.filter(([, val]) => !val).map(([key]) => key);
    return {
      status: 'WARN',
      label: `${name} integration partially configured`,
      detail: `Missing: ${missingKeys.join(', ')}`,
      remediation: `Complete ${missingKeys.join(', ')} in backend/.env when enabling ${name}.`
    };
  };

  const googleEntries = [
    evaluateGroup('Google OAuth', {
      GOOGLE_CLIENT_ID: cfg.google.clientId,
      GOOGLE_CLIENT_SECRET: cfg.google.clientSecret
    })
  ];

  if (cfg.google.clientId && cfg.google.clientSecret) {
    try {
      const parsedCb = new URL(cfg.google.callbackUrl);
      if (parsedCb.pathname !== '/api/v1/auth/google/callback') {
        googleEntries.push({
          status: 'FAIL',
          label: 'Google OAuth callback URL path',
          detail: `Configured callback path "${parsedCb.pathname}" does not match "/api/v1/auth/google/callback".`,
          remediation:
            'Set GOOGLE_CALLBACK_URL to http://localhost:5000/api/v1/auth/google/callback (or leave empty to derive from APP_BASE_URL).'
        });
      }
    } catch {
      googleEntries.push({
        status: 'FAIL',
        label: 'Google OAuth callback URL',
        detail: 'GOOGLE_CALLBACK_URL is not a valid URL.'
      });
    }
  }

  return [
    evaluateGroup('JWT', {
      JWT_ACCESS_SECRET: cfg.jwt.accessSecret,
      JWT_REFRESH_SECRET: cfg.jwt.refreshSecret
    }),
    evaluateGroup('Stripe', {
      STRIPE_SECRET_KEY: cfg.stripe.secretKey,
      STRIPE_WEBHOOK_SECRET: cfg.stripe.webhookSecret
    }),
    ...googleEntries,
    evaluateGroup('Email', {
      SMTP_HOST: cfg.email.smtpHost,
      SMTP_USER: cfg.email.smtpUser,
      SMTP_PASS: cfg.email.smtpPass,
      EMAIL_FROM: cfg.email.from
    }),
    evaluateGroup('Cloudflare R2', {
      R2_ACCOUNT_ID: cfg.r2.accountId,
      R2_ACCESS_KEY_ID: cfg.r2.accessKeyId,
      R2_SECRET_ACCESS_KEY: cfg.r2.secretAccessKey,
      R2_ENDPOINT: cfg.r2.endpoint,
      R2_PUBLIC_BUCKET_NAME: cfg.r2.publicBucketName,
      R2_PRIVATE_BUCKET_NAME: cfg.r2.privateBucketName,
      R2_PUBLIC_URL: cfg.r2.publicUrl
    }),
    evaluateGroup('Cloudinary', {
      CLOUDINARY_CLOUD_NAME: cfg.cloudinary.cloudName,
      CLOUDINARY_API_KEY: cfg.cloudinary.apiKey,
      CLOUDINARY_API_SECRET: cfg.cloudinary.apiSecret
    })
  ];
};

async function main(): Promise<void> {
  const isDbOnly = process.argv.includes('--db-only');
  const envPath = path.join(BACKEND_ROOT, '.env');
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, quiet: true });
  }

  console.log('========================================');
  console.log(isDbOnly ? '       LENSORA DATABASE CHECK' : '         LENSORA SYSTEM CHECK');
  console.log('========================================\n');

  const results: CheckEntry[] = [];

  if (isDbOnly) {
    const dbEnvValidation = checkDbEnvironmentValidation();
    results.push(checkEnvironmentFiles());
    results.push(dbEnvValidation.entry);
    results.push(checkPrismaConfig());
    const dbCheck = await checkDatabaseConnectivity(dbEnvValidation.dbConfig);
    results.push(...dbCheck.entries);
    results.push(await checkMigrations(dbCheck.connected));
  } else {
    const envValidation = checkEnvironmentValidation();
    results.push(checkNodeRuntime());
    results.push(checkDependencies());
    results.push(checkEnvironmentFiles());
    results.push(envValidation.entry);

    const [tsResult, eslintResult, schemaResult] = await Promise.all([
      checkTypeScript(),
      checkEslint(),
      checkPrismaSchema()
    ]);

    results.push(tsResult);
    results.push(eslintResult);
    results.push(checkPrismaConfig());
    results.push(schemaResult);
    results.push(checkPrismaClient());

    const dbCheck = await checkDatabaseConnectivity(
      envValidation.config
        ? {
            url: envValidation.config.database.url,
            connectTimeoutMs: envValidation.config.database.connectTimeoutMs
          }
        : null
    );
    results.push(...dbCheck.entries);

    results.push(await checkMigrations(dbCheck.connected));
    results.push(...checkOptionalIntegrations(envValidation.config));
  }

  for (const item of results) {
    console.log(`[${item.status}] ${item.label}`);
    if (item.detail) {
      console.log(`       Detail: ${item.detail}`);
    }
    if (item.remediation) {
      console.log(`       Fix: ${item.remediation}`);
    }
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const warnings = results.filter((r) => r.status === 'WARN').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIP').length;

  console.log('\n========================================');
  console.log(`Passed: ${passed}`);
  console.log(`Warnings: ${warnings}`);
  console.log(`Failed: ${failed}`);
  console.log(`Skipped: ${skipped}`);
  console.log('========================================\n');

  if (failed > 0) {
    console.log('System check completed with failures. Review [FAIL] items above.');
    process.exitCode = 1;
    return;
  }

  console.log('System foundation is ready.');
}

void main().catch((error: unknown) => {
  console.error(
    'Unexpected diagnostic failure:',
    error instanceof Error ? sanitizeText(error.message) : 'Unknown error'
  );
  process.exitCode = 1;
});
