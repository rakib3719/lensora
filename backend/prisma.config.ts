import { defineConfig } from 'prisma/config';

import { env } from './src/app/config/env';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts'
  },
  datasource: {
    url: env.DIRECT_URL ?? env.DATABASE_URL
  }
});
