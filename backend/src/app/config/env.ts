import dotenv from 'dotenv';
import path from 'node:path';

import { type ParsedEnv, validateEnv } from './env-schema';

dotenv.config({
  path: path.resolve(process.cwd(), '.env'),
  quiet: true
});

export {
  buildConfig,
  envSchema,
  formatEnvErrors,
  validateEnv,
  type AppConfig,
  type ParsedEnv
} from './env-schema';

export const env: ParsedEnv = validateEnv(process.env);
