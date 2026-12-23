import { z } from 'zod';

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

const optionalNonEmptyString = () => z.preprocess(emptyToUndefined, z.string().min(1).optional());

const optionalUrlString = () => z.preprocess(emptyToUndefined, z.string().url().optional());

const postgresUrlSchema = z
  .string()
  .url('Must be a valid PostgreSQL connection URL.')
  .refine(
    (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
    'Must start with postgres:// or postgresql://.'
  );

const optionalPostgresUrl = () => z.preprocess(emptyToUndefined, postgresUrlSchema.optional());

export const envSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'test', 'production']).default('development')
  ),
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(5000)),
  CLIENT_URL: z.preprocess(emptyToUndefined, z.string().url().default('http://localhost:3000')),
  CORS_ORIGIN: optionalNonEmptyString(),

  DATABASE_URL: optionalPostgresUrl(),
  DIRECT_URL: optionalPostgresUrl(),
  DB_CONNECT_TIMEOUT_MS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1000).max(60000).default(10000)
  ),

  JWT_ACCESS_SECRET: optionalNonEmptyString(),
  JWT_REFRESH_SECRET: optionalNonEmptyString(),
  JWT_ACCESS_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().default('15m')),
  JWT_REFRESH_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().default('7d')),
  BCRYPT_SALT_ROUNDS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(8).max(15).default(12)
  ),

  RATE_LIMIT_WINDOW_MS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1000).default(900000)
  ),
  RATE_LIMIT_MAX: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(100)),

  ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  ADMIN_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(8).optional()),

  ENABLE_DEMO_LOGIN: z.preprocess(emptyToUndefined, z.enum(['true', 'false']).optional()),
  DEMO_ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  DEMO_ADMIN_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(8).optional()),
  DEMO_OWNER_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  DEMO_OWNER_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(8).optional()),
  DEMO_CREATOR_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  DEMO_CREATOR_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(8).optional()),

  STRIPE_SECRET_KEY: optionalNonEmptyString(),
  STRIPE_WEBHOOK_SECRET: optionalNonEmptyString(),

  GOOGLE_CLIENT_ID: optionalNonEmptyString(),
  GOOGLE_CLIENT_SECRET: optionalNonEmptyString(),
  GOOGLE_CALLBACK_URL: optionalUrlString(),

  SMTP_HOST: optionalNonEmptyString(),
  SMTP_PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(587)),
  SMTP_USER: optionalNonEmptyString(),
  SMTP_PASS: optionalNonEmptyString(),
  EMAIL_FROM: optionalNonEmptyString(),

  CLOUDINARY_CLOUD_NAME: optionalNonEmptyString(),
  CLOUDINARY_API_KEY: optionalNonEmptyString(),
  CLOUDINARY_API_SECRET: optionalNonEmptyString(),

  R2_ACCOUNT_ID: optionalNonEmptyString(),
  R2_ACCESS_KEY_ID: optionalNonEmptyString(),
  R2_SECRET_ACCESS_KEY: optionalNonEmptyString(),
  R2_ENDPOINT: optionalUrlString(),
  R2_PUBLIC_BUCKET_NAME: optionalNonEmptyString(),
  R2_PRIVATE_BUCKET_NAME: optionalNonEmptyString(),
  R2_PUBLIC_URL: optionalUrlString(),

  RESEND_API_KEY: optionalNonEmptyString(),

  BOOKING_HOLD_MINUTES: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(60).default(10)
  ),
  APP_TIMEZONE: z.preprocess(emptyToUndefined, z.string().default('Asia/Dhaka')),
  DEFAULT_CURRENCY: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .length(3)
      .transform((value) => value.toUpperCase())
      .default('USD')
  ),
  LOG_LEVEL: z.preprocess(emptyToUndefined, z.enum(['error', 'warn', 'info', 'debug']).optional()),
  APP_BASE_URL: optionalUrlString()
});

export type ParsedEnv = z.infer<typeof envSchema>;

export interface AppConfig {
  readonly app: {
    readonly nodeEnv: ParsedEnv['NODE_ENV'];
    readonly port: number;
    readonly baseUrl: string;
    readonly clientUrl: string;
    readonly corsOrigins: readonly string[];
    readonly timezone: string;
    readonly defaultCurrency: string;
    readonly bookingHoldMinutes: number;
    readonly logLevel: string;
    readonly rateLimit: {
      readonly windowMs: number;
      readonly max: number;
    };
  };
  readonly database: {
    readonly url: string | undefined;
    readonly directUrl: string | undefined;
    readonly connectTimeoutMs: number;
  };
  readonly jwt: {
    readonly accessSecret: string | undefined;
    readonly refreshSecret: string | undefined;
    readonly accessExpiresIn: string;
    readonly refreshExpiresIn: string;
    readonly bcryptSaltRounds: number;
  };
  readonly admin: {
    readonly email: string | undefined;
    readonly password: string | undefined;
  };
  readonly demo: {
    readonly enabled: boolean;
    readonly adminEmail: string | undefined;
    readonly adminPassword: string | undefined;
    readonly ownerEmail: string | undefined;
    readonly ownerPassword: string | undefined;
    readonly creatorEmail: string | undefined;
    readonly creatorPassword: string | undefined;
  };
  readonly stripe: {
    readonly secretKey: string | undefined;
    readonly webhookSecret: string | undefined;
  };
  readonly google: {
    readonly clientId: string | undefined;
    readonly clientSecret: string | undefined;
    readonly callbackUrl: string;
  };
  readonly email: {
    readonly smtpHost: string | undefined;
    readonly smtpPort: number;
    readonly smtpUser: string | undefined;
    readonly smtpPass: string | undefined;
    readonly from: string | undefined;
  };
  readonly cloudinary: {
    readonly cloudName: string | undefined;
    readonly apiKey: string | undefined;
    readonly apiSecret: string | undefined;
  };
  readonly r2: {
    readonly accountId: string | undefined;
    readonly accessKeyId: string | undefined;
    readonly secretAccessKey: string | undefined;
    readonly endpoint: string | undefined;
    readonly publicBucketName: string | undefined;
    readonly privateBucketName: string | undefined;
    readonly publicUrl: string | undefined;
  };
  readonly resend: {
    readonly apiKey: string | undefined;
  };
}

const parseCorsOrigins = (parsed: ParsedEnv): string[] => {
  const raw = parsed.CORS_ORIGIN ?? parsed.CLIENT_URL;
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
};

export const buildConfig = (parsed: ParsedEnv): AppConfig => {
  const appBaseUrl = (parsed.APP_BASE_URL ?? `http://localhost:${parsed.PORT}`).replace(/\/+$/, '');

  return {
    app: {
      nodeEnv: parsed.NODE_ENV,
      port: parsed.PORT,
      baseUrl: appBaseUrl,
      clientUrl: parsed.CLIENT_URL.replace(/\/+$/, ''),
      corsOrigins: parseCorsOrigins(parsed),
      timezone: parsed.APP_TIMEZONE,
      defaultCurrency: parsed.DEFAULT_CURRENCY,
      bookingHoldMinutes: parsed.BOOKING_HOLD_MINUTES,
      logLevel: parsed.LOG_LEVEL ?? (parsed.NODE_ENV === 'production' ? 'info' : 'debug'),
      rateLimit: {
        windowMs: parsed.RATE_LIMIT_WINDOW_MS,
        max: parsed.RATE_LIMIT_MAX
      }
    },
    database: {
      url: parsed.DATABASE_URL,
      directUrl: parsed.DIRECT_URL,
      connectTimeoutMs: parsed.DB_CONNECT_TIMEOUT_MS
    },
    jwt: {
      accessSecret: parsed.JWT_ACCESS_SECRET,
      refreshSecret: parsed.JWT_REFRESH_SECRET,
      accessExpiresIn: parsed.JWT_ACCESS_EXPIRES_IN,
      refreshExpiresIn: parsed.JWT_REFRESH_EXPIRES_IN,
      bcryptSaltRounds: parsed.BCRYPT_SALT_ROUNDS
    },
    admin: {
      email: parsed.ADMIN_EMAIL,
      password: parsed.ADMIN_PASSWORD
    },
    demo: {
      enabled:
        parsed.NODE_ENV === 'production'
          ? parsed.ENABLE_DEMO_LOGIN === 'true'
          : parsed.ENABLE_DEMO_LOGIN !== 'false',
      adminEmail: parsed.DEMO_ADMIN_EMAIL,
      adminPassword: parsed.DEMO_ADMIN_PASSWORD,
      ownerEmail: parsed.DEMO_OWNER_EMAIL,
      ownerPassword: parsed.DEMO_OWNER_PASSWORD,
      creatorEmail: parsed.DEMO_CREATOR_EMAIL,
      creatorPassword: parsed.DEMO_CREATOR_PASSWORD
    },
    stripe: {
      secretKey: parsed.STRIPE_SECRET_KEY,
      webhookSecret: parsed.STRIPE_WEBHOOK_SECRET
    },
    google: {
      clientId: parsed.GOOGLE_CLIENT_ID,
      clientSecret: parsed.GOOGLE_CLIENT_SECRET,
      callbackUrl:
        parsed.GOOGLE_CALLBACK_URL?.replace(/\/+$/, '') ??
        `${appBaseUrl}/api/v1/auth/google/callback`
    },
    email: {
      smtpHost: parsed.SMTP_HOST,
      smtpPort: parsed.SMTP_PORT,
      smtpUser: parsed.SMTP_USER,
      smtpPass: parsed.SMTP_PASS,
      from: parsed.EMAIL_FROM
    },
    cloudinary: {
      cloudName: parsed.CLOUDINARY_CLOUD_NAME,
      apiKey: parsed.CLOUDINARY_API_KEY,
      apiSecret: parsed.CLOUDINARY_API_SECRET
    },
    r2: {
      accountId: parsed.R2_ACCOUNT_ID,
      accessKeyId: parsed.R2_ACCESS_KEY_ID,
      secretAccessKey: parsed.R2_SECRET_ACCESS_KEY,
      endpoint: parsed.R2_ENDPOINT?.replace(/\/+$/, ''),
      publicBucketName: parsed.R2_PUBLIC_BUCKET_NAME,
      privateBucketName: parsed.R2_PRIVATE_BUCKET_NAME,
      publicUrl: parsed.R2_PUBLIC_URL?.replace(/\/+$/, '')
    },
    resend: {
      apiKey: parsed.RESEND_API_KEY
    }
  };
};

export const formatEnvErrors = (error: z.ZodError): string => {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');
};

export const dbOnlyEnvSchema = envSchema.pick({
  DATABASE_URL: true,
  DIRECT_URL: true,
  DB_CONNECT_TIMEOUT_MS: true
});

export type ParsedDbEnv = z.infer<typeof dbOnlyEnvSchema>;

export const validateDbEnv = (rawEnv: NodeJS.ProcessEnv): ParsedDbEnv => {
  const result = dbOnlyEnvSchema.safeParse(rawEnv);

  if (!result.success) {
    throw new Error(`Invalid database configuration: ${formatEnvErrors(result.error)}`);
  }

  return result.data;
};

export const validateEnv = (rawEnv: NodeJS.ProcessEnv): ParsedEnv => {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    throw new Error(`Invalid environment configuration: ${formatEnvErrors(result.error)}`);
  }

  return result.data;
};
