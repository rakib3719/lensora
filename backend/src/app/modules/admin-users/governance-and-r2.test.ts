import crypto from 'node:crypto';

import bcrypt from 'bcryptjs';
import supertest from 'supertest';

import app from '../../../app';
import * as prismaLib from '../../../lib/prisma';
import * as configModule from '../../config';
import type {
  IOwnerProfileSummary,
  UserRole,
  UserStatus,
  VerificationStatus
} from '../../interfaces/auth.interface';
import * as emailUtils from '../../utils/email';
import { r2Storage } from '../../utils/r2Storage';

interface DisposableUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  ownerProfile: IOwnerProfileSummary | null;
}

interface DisposableRefreshToken {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
}

interface DisposableAuditLog {
  id: string;
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: unknown;
}

const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
]);

const createDisposableDatabase = () => {
  const users = new Map<string, DisposableUser>();
  const refreshTokens = new Map<string, DisposableRefreshToken>();
  const auditLogs: DisposableAuditLog[] = [];

  const matchesWhere = (user: DisposableUser, where?: Record<string, unknown>): boolean => {
    if (!where) return true;
    if (where.id && user.id !== where.id) return false;
    if (where.email && user.email !== where.email) return false;
    if (where.role && user.role !== where.role) return false;
    if (where.status && user.status !== where.status) return false;

    if (Object.prototype.hasOwnProperty.call(where, 'emailVerifiedAt')) {
      const cond = where.emailVerifiedAt;
      if (cond === null && user.emailVerifiedAt !== null) return false;
      if (
        cond &&
        typeof cond === 'object' &&
        (cond as { not?: unknown }).not === null &&
        user.emailVerifiedAt === null
      ) {
        return false;
      }
    }

    if (where.ownerProfile && typeof where.ownerProfile === 'object') {
      const isClause = (where.ownerProfile as { is?: { verificationStatus?: string } }).is;
      if (isClause?.verificationStatus) {
        if (
          !user.ownerProfile ||
          user.ownerProfile.verificationStatus !== isClause.verificationStatus
        ) {
          return false;
        }
      }
    }

    if (Array.isArray(where.OR)) {
      const hit = where.OR.some((clause) => {
        const c = clause as {
          fullName?: { contains?: string };
          email?: { contains?: string };
          ownerProfile?: { is?: { businessName?: { contains?: string } } };
        };
        if (c.fullName?.contains) {
          return user.fullName.toLowerCase().includes(c.fullName.contains.toLowerCase());
        }
        if (c.email?.contains) {
          return user.email.toLowerCase().includes(c.email.contains.toLowerCase());
        }
        if (c.ownerProfile?.is?.businessName?.contains) {
          return (
            user.ownerProfile?.businessName
              .toLowerCase()
              .includes(c.ownerProfile.is.businessName.contains.toLowerCase()) ?? false
          );
        }
        return false;
      });
      if (!hit) return false;
    }

    return true;
  };

  const prismaMock = {
    user: {
      findUnique: jest.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        for (const u of users.values()) {
          if ((where.id && u.id === where.id) || (where.email && u.email === where.email)) {
            return { ...u, ownerProfile: u.ownerProfile ? { ...u.ownerProfile } : null };
          }
        }
        return null;
      }),
      upsert: jest.fn(
        async ({
          where,
          update,
          create
        }: {
          where: { email: string };
          update: Record<string, unknown>;
          create: Record<string, unknown>;
        }) => {
          for (const u of users.values()) {
            if (u.email === where.email) {
              const merged: DisposableUser = {
                ...u,
                fullName: String(update.fullName ?? u.fullName),
                passwordHash: (update.passwordHash as string | null) ?? u.passwordHash,
                role: (update.role as UserRole) ?? u.role,
                status: (update.status as UserStatus) ?? u.status,
                updatedAt: new Date()
              };
              users.set(u.id, merged);
              return { ...merged };
            }
          }
          const id = crypto.randomUUID();
          const now = new Date();
          const created: DisposableUser = {
            id,
            fullName: String(create.fullName),
            email: String(create.email),
            passwordHash: (create.passwordHash as string | null) ?? null,
            avatarUrl: null,
            phone: null,
            role: (create.role as UserRole) ?? 'CREATOR',
            status: (create.status as UserStatus) ?? 'ACTIVE',
            emailVerifiedAt: (create.emailVerifiedAt as Date | null) ?? null,
            createdAt: now,
            updatedAt: now,
            ownerProfile: null
          };
          users.set(id, created);
          return { ...created };
        }
      ),
      findMany: jest.fn(
        async ({
          where,
          orderBy,
          skip = 0,
          take = 10
        }: {
          where?: Record<string, unknown>;
          orderBy?: Record<string, 'asc' | 'desc'>;
          skip?: number;
          take?: number;
        }) => {
          const [sortField, sortDir] = orderBy ? Object.entries(orderBy)[0] : ['createdAt', 'desc'];
          const list = Array.from(users.values()).filter((u) => matchesWhere(u, where));
          list.sort((a, b) => {
            const av = a[sortField as keyof DisposableUser];
            const bv = b[sortField as keyof DisposableUser];
            const cmp =
              av instanceof Date && bv instanceof Date
                ? av.getTime() - bv.getTime()
                : String(av ?? '').localeCompare(String(bv ?? ''));
            return sortDir === 'asc' ? cmp : -cmp;
          });
          return list
            .slice(skip, skip + take)
            .map((u) => ({ ...u, ownerProfile: u.ownerProfile ? { ...u.ownerProfile } : null }));
        }
      ),
      count: jest.fn(async (args?: { where?: Record<string, unknown> }) => {
        return Array.from(users.values()).filter((u) => matchesWhere(u, args?.where)).length;
      }),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = crypto.randomUUID();
        const now = new Date();
        const ownerCreate = (data.ownerProfile as { create?: Record<string, unknown> } | undefined)
          ?.create;
        const user: DisposableUser = {
          id,
          fullName: String(data.fullName),
          email: String(data.email),
          passwordHash: (data.passwordHash as string | null) ?? null,
          avatarUrl: (data.avatarUrl as string | null) ?? null,
          phone: (data.phone as string | null) ?? null,
          role: (data.role as UserRole) ?? 'CREATOR',
          status: (data.status as UserStatus) ?? 'ACTIVE',
          emailVerifiedAt: (data.emailVerifiedAt as Date | null) ?? null,
          createdAt: now,
          updatedAt: now,
          ownerProfile: ownerCreate
            ? {
                id: crypto.randomUUID(),
                businessName: String(ownerCreate.businessName),
                businessAddress: String(ownerCreate.businessAddress),
                verificationStatus:
                  (ownerCreate.verificationStatus as VerificationStatus) ?? 'PENDING',
                rejectionReason: (ownerCreate.rejectionReason as string | null) ?? null,
                verifiedAt: (ownerCreate.verifiedAt as Date | null) ?? null
              }
            : null
        };
        users.set(id, user);
        return { ...user };
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const existing = users.get(where.id);
          if (!existing) throw new Error('User not found');

          let nextOwnerProfile = existing.ownerProfile ? { ...existing.ownerProfile } : null;
          const ownerMutation = data.ownerProfile as
            | { create?: Record<string, unknown>; update?: Record<string, unknown> }
            | undefined;

          if (ownerMutation?.create) {
            nextOwnerProfile = {
              id: crypto.randomUUID(),
              businessName: String(ownerMutation.create.businessName),
              businessAddress: String(ownerMutation.create.businessAddress),
              verificationStatus:
                (ownerMutation.create.verificationStatus as VerificationStatus) ?? 'PENDING',
              rejectionReason: (ownerMutation.create.rejectionReason as string | null) ?? null,
              verifiedAt: (ownerMutation.create.verifiedAt as Date | null) ?? null
            };
          } else if (ownerMutation?.update && nextOwnerProfile) {
            nextOwnerProfile = {
              ...nextOwnerProfile,
              ...(ownerMutation.update.businessName !== undefined
                ? { businessName: String(ownerMutation.update.businessName) }
                : {}),
              ...(ownerMutation.update.businessAddress !== undefined
                ? { businessAddress: String(ownerMutation.update.businessAddress) }
                : {}),
              ...(ownerMutation.update.verificationStatus !== undefined
                ? {
                    verificationStatus: ownerMutation.update
                      .verificationStatus as VerificationStatus
                  }
                : {}),
              ...(ownerMutation.update.rejectionReason !== undefined
                ? { rejectionReason: ownerMutation.update.rejectionReason as string | null }
                : {}),
              ...(ownerMutation.update.verifiedAt !== undefined
                ? { verifiedAt: ownerMutation.update.verifiedAt as Date | null }
                : {})
            };
          }

          const updated: DisposableUser = {
            ...existing,
            ...(data.fullName !== undefined ? { fullName: String(data.fullName) } : {}),
            ...(data.phone !== undefined ? { phone: data.phone as string | null } : {}),
            ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl as string | null } : {}),
            ...(data.role !== undefined ? { role: data.role as UserRole } : {}),
            ...(data.status !== undefined ? { status: data.status as UserStatus } : {}),
            ownerProfile: nextOwnerProfile,
            updatedAt: new Date()
          };
          users.set(where.id, updated);
          return { ...updated };
        }
      )
    },
    studioOwnerProfile: {
      findUnique: jest.fn(async ({ where }: { where: { userId: string } }) => {
        const u = users.get(where.userId);
        return u?.ownerProfile ? { ...u.ownerProfile } : null;
      })
    },
    refreshToken: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const rec: DisposableRefreshToken = {
          id: String(data.id ?? crypto.randomUUID()),
          userId: String(data.userId),
          familyId: String(data.familyId),
          tokenHash: String(data.tokenHash),
          expiresAt: data.expiresAt as Date,
          revokedAt: null,
          replacedByTokenId: null
        };
        refreshTokens.set(rec.id, rec);
        return rec;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Record<string, unknown>; data: { revokedAt: Date } }) => {
          let count = 0;
          for (const [id, rt] of refreshTokens.entries()) {
            if (
              (where.userId === undefined || rt.userId === where.userId) &&
              (where.revokedAt === undefined || rt.revokedAt === where.revokedAt)
            ) {
              refreshTokens.set(id, { ...rt, revokedAt: data.revokedAt });
              count += 1;
            }
          }
          return { count };
        }
      )
    },
    emailVerificationToken: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: crypto.randomUUID(),
        ...data
      }))
    },
    auditLog: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const log: DisposableAuditLog = {
          id: crypto.randomUUID(),
          actorId: (data.actorId as string | null) ?? null,
          action: String(data.action),
          resourceType: String(data.resourceType),
          resourceId: String(data.resourceId),
          metadata: data.metadata
        };
        auditLogs.push(log);
        return log;
      })
    },
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops))
  };

  return { prismaMock, stores: { users, refreshTokens, auditLogs } };
};

const seedAdminTwice = async (
  prisma: ReturnType<typeof createDisposableDatabase>['prismaMock']
) => {
  const passwordHash = await bcrypt.hash('admin@gmail.com', 4);
  for (let i = 0; i < 2; i += 1) {
    await prisma.user.upsert({
      where: { email: 'admin@gmail.com' },
      update: {
        fullName: 'System Admin',
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE'
      },
      create: {
        fullName: 'System Admin',
        email: 'admin@gmail.com',
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerifiedAt: new Date()
      }
    });
  }
};

describe('Governance, RBAC, Owner Isolation, Last-Admin Guard & Cloudflare R2 Media', () => {
  let db: ReturnType<typeof createDisposableDatabase>;
  let r2Objects: Set<string>;

  beforeEach(() => {
    db = createDisposableDatabase();
    r2Objects = new Set<string>();

    jest.spyOn(prismaLib, 'getPrismaClient').mockReturnValue(db.prismaMock as never);
    jest.spyOn(configModule, 'requireJwtConfig').mockReturnValue({
      JWT_ACCESS_SECRET: 'test-access-secret-key-min-32-chars-0001',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-min-32-chars-0002',
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
      bcryptSaltRounds: 4
    });
    jest.spyOn(emailUtils, 'sendRegistrationVerificationEmail').mockResolvedValue({ sent: true });

    jest.spyOn(r2Storage, 'uploadPublicImageToR2').mockImplementation(async (params) => {
      const key = `${params.folder}/${params.ownerId}/${crypto.randomUUID()}.png`;
      r2Objects.add(key);
      return {
        key,
        url: `https://pub.lensora.test/${key}`,
        bucket: 'investra-public',
        visibility: 'public',
        contentType: 'image/png',
        size: params.buffer.length
      };
    });

    jest.spyOn(r2Storage, 'deleteObjectFromR2').mockImplementation(async ({ key }) => {
      r2Objects.delete(key);
    });

    jest.spyOn(r2Storage, 'safeDeletePublicUrlFromR2').mockImplementation(async (url) => {
      if (!url || !url.startsWith('https://pub.lensora.test/')) {
        return false;
      }
      const key = url.slice('https://pub.lensora.test/'.length);
      return r2Objects.delete(key);
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('seeds admin twice uniquely, enforces RBAC/owner isolation/approval/last-admin guard, and audits mutations without secrets', async () => {
    // 1. Seed admin@gmail.com twice -> strictly 1 admin exists
    await seedAdminTwice(db.prismaMock);
    const adminCount = await db.prismaMock.user.count({ where: { role: 'ADMIN' } });
    expect(adminCount).toBe(1);

    const adminLogin = await supertest(app).post('/api/v1/auth/login').send({
      email: 'admin@gmail.com',
      password: 'admin@gmail.com'
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken as string;
    const adminId = adminLogin.body.data.user.id as string;

    // 2. Register 1 Creator + 2 Owners (Owner A & Owner B)
    const creatorRes = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Creator One',
      email: 'creator@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    const creatorToken = creatorRes.body.data.accessToken as string;
    const creatorId = creatorRes.body.data.user.id as string;

    const ownerARes = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Owner Alpha',
      email: 'ownera@lensora.test',
      password: 'Password123',
      role: 'STUDIO_OWNER',
      businessName: 'Alpha Daylight Studio',
      businessAddress: 'Banani, Dhaka'
    });
    const ownerAToken = ownerARes.body.data.accessToken as string;
    const ownerAId = ownerARes.body.data.user.id as string;

    const ownerBRes = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Owner Beta',
      email: 'ownerb@lensora.test',
      password: 'Password123',
      role: 'STUDIO_OWNER',
      businessName: 'Beta Sound Room',
      businessAddress: 'Dhanmondi, Dhaka'
    });
    const ownerBId = ownerBRes.body.data.user.id as string;

    // 3. Creator cannot call admin routes (403)
    const creatorAdminCall = await supertest(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(creatorAdminCall.status).toBe(403);

    // 4. Disallow self-service role, approval, or status edits (400)
    const selfEscalate = await supertest(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ fullName: 'Sneaky', role: 'ADMIN' });
    expect(selfEscalate.status).toBe(400);

    const selfApprove = await supertest(app)
      .patch(`/api/v1/users/owners/${ownerAId}/profile`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ businessName: 'Alpha Updated', verificationStatus: 'APPROVED' });
    expect(selfApprove.status).toBe(400);

    // 5. Owner A cannot edit Owner B (403), but CAN edit own profile (200)
    const crossOwnerEdit = await supertest(app)
      .patch(`/api/v1/users/owners/${ownerBId}/profile`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ businessName: 'Hijacked Studio' });
    expect(crossOwnerEdit.status).toBe(403);

    const selfOwnerEdit = await supertest(app)
      .patch(`/api/v1/users/owners/${ownerAId}/profile`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ businessName: 'Alpha Daylight Loft' });
    expect(selfOwnerEdit.status).toBe(200);
    expect(selfOwnerEdit.body.data.ownerProfile.businessName).toBe('Alpha Daylight Loft');

    // 6. Role change to STUDIO_OWNER cannot bypass owner approval (stays PENDING)
    const promoteCreator = await supertest(app)
      .patch(`/api/v1/admin/users/${creatorId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'STUDIO_OWNER' });
    expect(promoteCreator.status).toBe(200);
    expect(promoteCreator.body.data.ownerProfile.verificationStatus).toBe('PENDING');

    const pendingAccess = await supertest(app)
      .get('/api/v1/users/owners/me/approved-access')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(pendingAccess.status).toBe(403);

    // 7. Admin approves Owner A -> Approved Owner A can proceed (200); rejecting Owner B requires reason
    const rejectWithoutReason = await supertest(app)
      .patch(`/api/v1/admin/users/${ownerBId}/owner-verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'REJECTED' });
    expect(rejectWithoutReason.status).toBe(400);

    const rejectOwnerB = await supertest(app)
      .patch(`/api/v1/admin/users/${ownerBId}/owner-verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verificationStatus: 'REJECTED',
        rejectionReason: 'Studio address in Dhanmondi could not be verified.'
      });
    expect(rejectOwnerB.status).toBe(200);
    expect(rejectOwnerB.body.data.ownerProfile.rejectionReason).toBe(
      'Studio address in Dhanmondi could not be verified.'
    );

    const approveOwnerA = await supertest(app)
      .patch(`/api/v1/admin/users/${ownerAId}/owner-verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'APPROVED' });
    expect(approveOwnerA.status).toBe(200);
    expect(approveOwnerA.body.data.ownerProfile.verificationStatus).toBe('APPROVED');

    const approvedAccess = await supertest(app)
      .get('/api/v1/users/owners/me/approved-access')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(approvedAccess.status).toBe(200);
    expect(approvedAccess.body.data.approved).toBe(true);

    // 8. Blocking Owner A immediately revokes private access (403)
    const blockOwnerA = await supertest(app)
      .patch(`/api/v1/admin/users/${ownerAId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'BLOCKED' });
    expect(blockOwnerA.status).toBe(200);

    const blockedOwnerPrivateCall = await supertest(app)
      .get('/api/v1/users/owners/me/approved-access')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(blockedOwnerPrivateCall.status).toBe(403);

    // 9. Last active admin protection (cannot self-block/demote, nor demote/block last admin)
    const selfBlockAdmin = await supertest(app)
      .patch(`/api/v1/admin/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'BLOCKED' });
    expect(selfBlockAdmin.status).toBe(400);

    // 10. Server-side search, filters, allowlisted sorting & pagination
    const filterUnverifiedOwners = await supertest(app)
      .get(
        '/api/v1/admin/users?role=STUDIO_OWNER&emailVerified=false&sortBy=fullName&sortOrder=asc&page=1&limit=2'
      )
      .set('Authorization', `Bearer ${adminToken}`);
    expect(filterUnverifiedOwners.status).toBe(200);
    expect(filterUnverifiedOwners.body.data.users.length).toBe(2);
    expect(filterUnverifiedOwners.body.meta.total).toBe(3);
    expect(filterUnverifiedOwners.body.meta.hasNextPage).toBe(true);
    expect(filterUnverifiedOwners.body.data.stats.totalUsers).toBe(4);
    expect(filterUnverifiedOwners.body.data.stats.activeAdmins).toBe(1);
    expect(filterUnverifiedOwners.body.data.stats.verifiedUsers).toBe(1);
    expect(filterUnverifiedOwners.body.data.stats.unverifiedUsers).toBe(3);

    // Disallowed sort field rejected by Zod allowlist
    const invalidSort = await supertest(app)
      .get('/api/v1/admin/users?sortBy=passwordHash')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidSort.status).toBe(400);

    // Audit entries recorded for privileged mutations without any secrets
    expect(db.stores.auditLogs.length).toBe(4);
    const serializedAudit = JSON.stringify(db.stores.auditLogs);
    expect(serializedAudit).not.toContain('passwordHash');
    expect(serializedAudit).not.toContain('admin@gmail.com');
  });

  it('uploads avatar to Cloudflare R2, deletes previous R2 image on replace, deletes on remove, and blocks cross-user R2 deletion', async () => {
    const userRes = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Media Creator',
      email: 'media@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    const token = userRes.body.data.accessToken as string;
    const userId = userRes.body.data.user.id as string;

    // Upload first avatar
    const upload1 = await supertest(app)
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', VALID_PNG_BUFFER, { filename: 'avatar1.png', contentType: 'image/png' });
    expect(upload1.status).toBe(200);
    const firstKey = upload1.body.data.storageKey as string;
    expect(r2Objects.has(firstKey)).toBe(true);
    expect(upload1.body.data.previousRemoved).toBe(false);

    // Replace avatar -> previous R2 object MUST be removed automatically!
    const upload2 = await supertest(app)
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', VALID_PNG_BUFFER, { filename: 'avatar2.png', contentType: 'image/png' });
    expect(upload2.status).toBe(200);
    const secondKey = upload2.body.data.storageKey as string;
    expect(upload2.body.data.previousRemoved).toBe(true);
    expect(r2Objects.has(firstKey)).toBe(false);
    expect(r2Objects.has(secondKey)).toBe(true);

    // Explicit delete removes current R2 object and sets avatarUrl = null
    const delRes = await supertest(app)
      .delete('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deletedFromStorage).toBe(true);
    expect(delRes.body.data.user.avatarUrl).toBeNull();
    expect(r2Objects.has(secondKey)).toBe(false);

    // Cross-user R2 object delete forbidden
    const otherUserRes = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Other Creator',
      email: 'other@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    const otherToken = otherUserRes.body.data.accessToken as string;

    const forbiddenDelete = await supertest(app)
      .delete('/api/v1/uploads/image')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ key: `uploads/${userId}/someone-elses.png` });
    expect(forbiddenDelete.status).toBe(403);
  });
});
