import bcrypt from 'bcryptjs';

import config, { requireDatabaseUrl } from '../src/app/config';
import { DEFAULT_STUDIO_CATEGORIES, DEFAULT_STUDIO_FACILITIES } from '../src/app/constants';
import { logger } from '../src/app/utils/logger';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma';
import { seedDemoOwnerAndStudios } from './demoStudiosSeed';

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

async function seedFacilities(): Promise<void> {
  const prisma = getPrismaClient();

  for (const facility of DEFAULT_STUDIO_FACILITIES) {
    await prisma.facility.upsert({
      where: { name: facility.name },
      update: { icon: facility.icon },
      create: {
        name: facility.name,
        icon: facility.icon
      }
    });
  }

  logger.info(`Ensured ${DEFAULT_STUDIO_FACILITIES.length} studio facilities.`);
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

async function seedSandboxDemoUsers(): Promise<void> {
  const prisma = getPrismaClient();

  const {
    adminEmail,
    adminPassword,
    ownerEmail,
    ownerPassword,
    creatorEmail,
    creatorPassword
  } = config.demo;

  if (adminEmail && adminPassword) {
    const normalizedAdmin = adminEmail.trim().toLowerCase();
    const adminHash = await bcrypt.hash(adminPassword, config.jwt.bcryptSaltRounds);
    const demoAdmin = await prisma.user.upsert({
      where: { email: normalizedAdmin },
      update: {
        fullName: 'Lensora Demo Admin',
        passwordHash: adminHash,
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerifiedAt: new Date()
      },
      create: {
        fullName: 'Lensora Demo Admin',
        email: normalizedAdmin,
        passwordHash: adminHash,
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerifiedAt: new Date()
      }
    });
    logger.info(`Demo Admin user ensured (${demoAdmin.id}).`);
  }

  if (ownerEmail && ownerPassword) {
    const normalizedOwner = ownerEmail.trim().toLowerCase();
    const ownerHash = await bcrypt.hash(ownerPassword, config.jwt.bcryptSaltRounds);
    const demoOwner = await prisma.user.upsert({
      where: { email: normalizedOwner },
      update: {
        fullName: 'Arifuzzaman Chowdhury',
        passwordHash: ownerHash,
        role: 'STUDIO_OWNER',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        ownerProfile: {
          upsert: {
            update: {
              businessName: 'Dhaka FrameWorks Collective',
              businessAddress: 'House 42, Road 11, Banani, Dhaka',
              verificationStatus: 'APPROVED',
              verifiedAt: new Date(),
              rejectionReason: null
            },
            create: {
              businessName: 'Dhaka FrameWorks Collective',
              businessAddress: 'House 42, Road 11, Banani, Dhaka',
              verificationStatus: 'APPROVED',
              verifiedAt: new Date()
            }
          }
        }
      },
      create: {
        fullName: 'Arifuzzaman Chowdhury',
        email: normalizedOwner,
        passwordHash: ownerHash,
        role: 'STUDIO_OWNER',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        ownerProfile: {
          create: {
            businessName: 'Dhaka FrameWorks Collective',
            businessAddress: 'House 42, Road 11, Banani, Dhaka',
            verificationStatus: 'APPROVED',
            verifiedAt: new Date()
          }
        }
      }
    });
    logger.info(`Demo Studio Owner user ensured (${demoOwner.id}).`);
  }

  if (creatorEmail && creatorPassword) {
    const normalizedCreator = creatorEmail.trim().toLowerCase();
    const creatorHash = await bcrypt.hash(creatorPassword, config.jwt.bcryptSaltRounds);
    const demoCreator = await prisma.user.upsert({
      where: { email: normalizedCreator },
      update: {
        fullName: 'Nadia Rahman',
        passwordHash: creatorHash,
        role: 'CREATOR',
        status: 'ACTIVE',
        emailVerifiedAt: new Date()
      },
      create: {
        fullName: 'Nadia Rahman',
        email: normalizedCreator,
        passwordHash: creatorHash,
        role: 'CREATOR',
        status: 'ACTIVE',
        emailVerifiedAt: new Date()
      }
    });
    logger.info(`Demo Creator user ensured (${demoCreator.id}).`);
  }
}

async function main(): Promise<void> {
  requireDatabaseUrl();
  logger.info('Starting Lensora database seed...');

  await seedCategories();
  await seedFacilities();
  await seedAdminUser();
  await seedSandboxDemoUsers();
  await seedDemoOwnerAndStudios();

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
