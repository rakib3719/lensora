import bcrypt from 'bcryptjs';

import config, { requireDatabaseUrl } from '../src/app/config';
import { DEFAULT_STUDIO_CATEGORIES } from '../src/app/constants';
import { logger } from '../src/app/utils/logger';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma';

async function seedCategories(): Promise<void> {
  const prisma = getPrismaClient();

  for (const category of DEFAULT_STUDIO_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        isActive: true
      },
      create: {
        name: category.name,
        slug: category.slug,
        description: category.description,
        isActive: true
      }
    });
  }

  logger.info(`Ensured ${DEFAULT_STUDIO_CATEGORIES.length} studio categories.`);
}

async function seedAdminUser(): Promise<void> {
  const { email, password } = config.admin;

  if (!email || !password) {
    logger.warn('ADMIN_EMAIL or ADMIN_PASSWORD not set; skipping admin user seed.');
    return;
  }

  const prisma = getPrismaClient();
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, config.jwt.bcryptSaltRounds);

  const adminUser = await prisma.user.upsert({
    where: { email: normalizedEmail },
    update: {
      fullName: 'System Admin',
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE'
    },
    create: {
      fullName: 'System Admin',
      email: normalizedEmail,
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerifiedAt: new Date()
    }
  });

  logger.info(`Admin user ensured in database (${adminUser.id}).`);
}

async function main(): Promise<void> {
  requireDatabaseUrl();
  logger.info('Starting Lensora database seed...');

  await seedCategories();
  await seedAdminUser();

  logger.info('Lensora database seed finished.');
}

main()
  .catch((error: unknown) => {
    logger.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
