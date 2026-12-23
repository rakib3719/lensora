import { z } from 'zod';

import { API_PREFIX } from '../constants';
import { type AppConfig, buildConfig, env, formatEnvErrors } from './env';

export type { AppConfig };
export { buildConfig };

const config: AppConfig = buildConfig(env);

const requireFeatureGroup = <T extends z.ZodRawShape>(
  featureName: string,
  schema: z.ZodObject<T>,
  values: Record<string, unknown>
): z.infer<z.ZodObject<T>> => {
  const result = schema.safeParse(values);
  if (!result.success) {
    throw new Error(`${featureName} configuration is incomplete: ${formatEnvErrors(result.error)}`);
  }
  return result.data;
};

export const requireDatabaseUrl = (cfg: AppConfig = config): string => {
  const parsed = requireFeatureGroup(
    'Database',
    z.object({ DATABASE_URL: z.string().min(1, 'DATABASE_URL is required.') }),
    { DATABASE_URL: cfg.database.url }
  );
  return parsed.DATABASE_URL;
};

export const requireJwtConfig = (cfg: AppConfig = config) =>
  requireFeatureGroup(
    'JWT Authentication',
    z.object({
      JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters.'),
      JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters.'),
      accessExpiresIn: z.string().min(1),
      refreshExpiresIn: z.string().min(1),
      bcryptSaltRounds: z.number().int()
    }),
    {
      JWT_ACCESS_SECRET: cfg.jwt.accessSecret,
      JWT_REFRESH_SECRET: cfg.jwt.refreshSecret,
      accessExpiresIn: cfg.jwt.accessExpiresIn,
      refreshExpiresIn: cfg.jwt.refreshExpiresIn,
      bcryptSaltRounds: cfg.jwt.bcryptSaltRounds
    }
  );

export const requireStripeConfig = (cfg: AppConfig = config) =>
  requireFeatureGroup(
    'Stripe',
    z.object({
      STRIPE_SECRET_KEY: z.string().min(1, 'STRIPE_SECRET_KEY is required.'),
      STRIPE_WEBHOOK_SECRET: z.string().min(1, 'STRIPE_WEBHOOK_SECRET is required.')
    }),
    {
      STRIPE_SECRET_KEY: cfg.stripe.secretKey,
      STRIPE_WEBHOOK_SECRET: cfg.stripe.webhookSecret
    }
  );

export const requireGoogleConfig = (cfg: AppConfig = config) =>
  requireFeatureGroup(
    'Google OAuth',
    z.object({
      GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID is required.'),
      GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET is required.'),
      callbackUrl: z
        .string()
        .url('GOOGLE_CALLBACK_URL must be a valid URL.')
        .refine(
          (value) => new URL(value).pathname === `${API_PREFIX}/auth/google/callback`,
          `GOOGLE_CALLBACK_URL path must match ${API_PREFIX}/auth/google/callback.`
        )
    }),
    {
      GOOGLE_CLIENT_ID: cfg.google.clientId,
      GOOGLE_CLIENT_SECRET: cfg.google.clientSecret,
      callbackUrl: cfg.google.callbackUrl
    }
  );

export const requireEmailConfig = (cfg: AppConfig = config) =>
  requireFeatureGroup(
    'Email (SMTP)',
    z.object({
      SMTP_HOST: z.string().min(1, 'SMTP_HOST is required.'),
      SMTP_PORT: z.number().int(),
      SMTP_USER: z.string().min(1, 'SMTP_USER is required.'),
      SMTP_PASS: z.string().min(1, 'SMTP_PASS is required.'),
      EMAIL_FROM: z.string().min(1, 'EMAIL_FROM is required.')
    }),
    {
      SMTP_HOST: cfg.email.smtpHost,
      SMTP_PORT: cfg.email.smtpPort,
      SMTP_USER: cfg.email.smtpUser,
      SMTP_PASS: cfg.email.smtpPass,
      EMAIL_FROM: cfg.email.from
    }
  );

export const requireR2PublicConfig = (cfg: AppConfig = config) =>
  requireFeatureGroup(
    'Cloudflare R2 (Public Bucket)',
    z.object({
      R2_ACCESS_KEY_ID: z.string().min(1, 'R2_ACCESS_KEY_ID is required.'),
      R2_SECRET_ACCESS_KEY: z.string().min(1, 'R2_SECRET_ACCESS_KEY is required.'),
      R2_ENDPOINT: z.string().url('R2_ENDPOINT must be a valid URL.'),
      R2_PUBLIC_BUCKET_NAME: z.string().min(1, 'R2_PUBLIC_BUCKET_NAME is required.'),
      R2_PUBLIC_URL: z.string().url('R2_PUBLIC_URL must be a valid URL.')
    }),
    {
      R2_ACCESS_KEY_ID: cfg.r2.accessKeyId,
      R2_SECRET_ACCESS_KEY: cfg.r2.secretAccessKey,
      R2_ENDPOINT: cfg.r2.endpoint,
      R2_PUBLIC_BUCKET_NAME: cfg.r2.publicBucketName,
      R2_PUBLIC_URL: cfg.r2.publicUrl
    }
  );

export const requireR2PrivateConfig = (cfg: AppConfig = config) =>
  requireFeatureGroup(
    'Cloudflare R2 (Private Bucket)',
    z.object({
      R2_ACCESS_KEY_ID: z.string().min(1, 'R2_ACCESS_KEY_ID is required.'),
      R2_SECRET_ACCESS_KEY: z.string().min(1, 'R2_SECRET_ACCESS_KEY is required.'),
      R2_ENDPOINT: z.string().url('R2_ENDPOINT must be a valid URL.'),
      R2_PRIVATE_BUCKET_NAME: z.string().min(1, 'R2_PRIVATE_BUCKET_NAME is required.')
    }),
    {
      R2_ACCESS_KEY_ID: cfg.r2.accessKeyId,
      R2_SECRET_ACCESS_KEY: cfg.r2.secretAccessKey,
      R2_ENDPOINT: cfg.r2.endpoint,
      R2_PRIVATE_BUCKET_NAME: cfg.r2.privateBucketName
    }
  );

export default config;
