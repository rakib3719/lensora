import crypto from 'node:crypto';

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import supertest from 'supertest';

import app from '../../../app';
import * as prismaLib from '../../../lib/prisma';
import * as configModule from '../../config';
import { AUTH_COOKIES, JWT_AUDIENCE, JWT_ISSUER } from '../../constants';
import type { IOwnerProfileSummary, UserRole, UserStatus } from '../../interfaces/auth.interface';
import * as emailUtils from '../../utils/email';
import { googleOAuthProvider } from './google-oauth.provider';

interface FakeUser {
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

interface FakeAuthAccount {
  id: string;
  userId: string;
  provider: string;
  providerAccountId: string;
}

interface FakeRefreshToken {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
}

interface FakeEmailVerificationToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface FakeAuditLog {
  id: string;
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: unknown;
  createdAt: Date;
}

const createInMemoryPrisma = () => {
  const users = new Map<string, FakeUser>();
  const authAccounts = new Map<string, FakeAuthAccount>();
  const refreshTokens = new Map<string, FakeRefreshToken>();
  const verificationTokens = new Map<string, FakeEmailVerificationToken>();
  const auditLogs: FakeAuditLog[] = [];

  const matchesWhereUser = (user: FakeUser, where?: Record<string, unknown>): boolean => {
    if (!where) {
      return true;
    }
    if (where.id && user.id !== where.id) {
      return false;
    }
    if (where.email && user.email !== where.email) {
      return false;
    }
    if (where.role && user.role !== where.role) {
      return false;
    }
    if (where.status && user.status !== where.status) {
      return false;
    }
    if (
      where.emailVerifiedAt &&
      typeof where.emailVerifiedAt === 'object' &&
      (where.emailVerifiedAt as { not?: unknown }).not === null &&
      user.emailVerifiedAt === null
    ) {
      return false;
    }
    if (Array.isArray(where.OR)) {
      const matched = where.OR.some((clause) => {
        const c = clause as Record<string, { contains?: string }>;
        if (c.fullName?.contains) {
          return user.fullName.toLowerCase().includes(c.fullName.contains.toLowerCase());
        }
        if (c.email?.contains) {
          return user.email.toLowerCase().includes(c.email.contains.toLowerCase());
        }
        return false;
      });
      if (!matched) {
        return false;
      }
    }
    return true;
  };

  const hydrateUser = (user: FakeUser) => ({
    ...user,
    authAccounts: Array.from(authAccounts.values())
      .filter((acc) => acc.userId === user.id)
      .map((acc) => ({ provider: acc.provider }))
  });

  const prismaMock: Record<string, unknown> = {
    user: {
      findUnique: jest.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        for (const u of users.values()) {
          if ((where.id && u.id === where.id) || (where.email && u.email === where.email)) {
            return hydrateUser(u);
          }
        }
        return null;
      }),
      findMany: jest.fn(
        async ({
          where,
          skip = 0,
          take = 10
        }: {
          where?: Record<string, unknown>;
          skip?: number;
          take?: number;
        }) => {
          return Array.from(users.values())
            .filter((u) => matchesWhereUser(u, where))
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(skip, skip + take)
            .map(hydrateUser);
        }
      ),
      count: jest.fn(async (args?: { where?: Record<string, unknown> }) => {
        return Array.from(users.values()).filter((u) => matchesWhereUser(u, args?.where)).length;
      }),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const id = crypto.randomUUID();
        const ownerCreate = (data.ownerProfile as { create?: Record<string, unknown> } | undefined)
          ?.create;
        const user: FakeUser = {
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
                verificationStatus: 'PENDING',
                rejectionReason: null,
                verifiedAt: null
              }
            : null
        };
        users.set(id, user);

        const accountCreate = (
          data.authAccounts as { create?: { provider: string; providerAccountId: string } }
        )?.create;
        if (accountCreate) {
          const acc: FakeAuthAccount = {
            id: crypto.randomUUID(),
            userId: id,
            provider: accountCreate.provider,
            providerAccountId: accountCreate.providerAccountId
          };
          authAccounts.set(`${acc.provider}:${acc.providerAccountId}`, acc);
        }

        return hydrateUser(user);
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const existing = users.get(where.id);
          if (!existing) {
            throw new Error('User not found');
          }
          const updated: FakeUser = {
            ...existing,
            ...(data.role !== undefined ? { role: data.role as UserRole } : {}),
            ...(data.status !== undefined ? { status: data.status as UserStatus } : {}),
            ...(data.passwordHash !== undefined
              ? { passwordHash: data.passwordHash as string | null }
              : {}),
            ...(data.emailVerifiedAt !== undefined
              ? { emailVerifiedAt: data.emailVerifiedAt as Date | null }
              : {}),
            ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl as string | null } : {}),
            updatedAt: new Date()
          };
          users.set(where.id, updated);
          return hydrateUser(updated);
        }
      ),
      updateMany: jest.fn(
        async ({
          where,
          data
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          let count = 0;
          for (const [id, u] of users.entries()) {
            const matchId = where.id === undefined || u.id === where.id;
            const matchNullPwd =
              where.passwordHash === undefined || u.passwordHash === where.passwordHash;
            if (matchId && matchNullPwd) {
              const updated: FakeUser = {
                ...u,
                ...(data.passwordHash !== undefined
                  ? { passwordHash: data.passwordHash as string | null }
                  : {}),
                updatedAt: new Date()
              };
              users.set(id, updated);
              count += 1;
            }
          }
          return { count };
        }
      )
    },
    authAccount: {
      findUnique: jest.fn(
        async ({
          where
        }: {
          where: { provider_providerAccountId: { provider: string; providerAccountId: string } };
        }) => {
          const key = `${where.provider_providerAccountId.provider}:${where.provider_providerAccountId.providerAccountId}`;
          const acc = authAccounts.get(key);
          if (!acc) {
            return null;
          }
          const user = users.get(acc.userId) ?? null;
          return { ...acc, user: user ? hydrateUser(user) : null };
        }
      ),
      create: jest.fn(
        async ({
          data
        }: {
          data: { userId: string; provider: string; providerAccountId: string };
        }) => {
          const acc: FakeAuthAccount = {
            id: crypto.randomUUID(),
            ...data
          };
          authAccounts.set(`${acc.provider}:${acc.providerAccountId}`, acc);
          return acc;
        }
      )
    },
    refreshToken: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const rec: FakeRefreshToken = {
          id: String(data.id ?? crypto.randomUUID()),
          userId: String(data.userId),
          familyId: String(data.familyId),
          tokenHash: String(data.tokenHash),
          expiresAt: data.expiresAt as Date,
          revokedAt: null,
          replacedByTokenId: null,
          userAgent: (data.userAgent as string | null) ?? null,
          ipAddress: (data.ipAddress as string | null) ?? null,
          createdAt: new Date()
        };
        refreshTokens.set(rec.id, rec);
        return { ...rec };
      }),
      findUnique: jest.fn(async ({ where }: { where: { tokenHash?: string; id?: string } }) => {
        for (const rt of refreshTokens.values()) {
          if (
            (where.tokenHash && rt.tokenHash === where.tokenHash) ||
            (where.id && rt.id === where.id)
          ) {
            return { ...rt };
          }
        }
        return null;
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const existing = refreshTokens.get(where.id);
          if (!existing) {
            throw new Error('Refresh token not found');
          }
          const updated: FakeRefreshToken = {
            ...existing,
            ...(data.revokedAt !== undefined ? { revokedAt: data.revokedAt as Date | null } : {}),
            ...(data.replacedByTokenId !== undefined
              ? { replacedByTokenId: data.replacedByTokenId as string | null }
              : {})
          };
          refreshTokens.set(where.id, updated);
          return { ...updated };
        }
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Record<string, unknown>; data: { revokedAt: Date } }) => {
          let count = 0;
          for (const [id, rt] of refreshTokens.entries()) {
            const matchUser = where.userId === undefined || rt.userId === where.userId;
            const matchFamily = where.familyId === undefined || rt.familyId === where.familyId;
            const matchRevoked = where.revokedAt === undefined || rt.revokedAt === where.revokedAt;
            if (matchUser && matchFamily && matchRevoked) {
              refreshTokens.set(id, { ...rt, revokedAt: data.revokedAt });
              count += 1;
            }
          }
          return { count };
        }
      )
    },
    emailVerificationToken: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const rec: FakeEmailVerificationToken = {
          id: crypto.randomUUID(),
          userId: String(data.userId),
          tokenHash: String(data.tokenHash),
          expiresAt: data.expiresAt as Date,
          usedAt: null,
          createdAt: new Date()
        };
        verificationTokens.set(rec.id, rec);
        return { ...rec };
      }),
      findUnique: jest.fn(async ({ where }: { where: { tokenHash: string } }) => {
        for (const vt of verificationTokens.values()) {
          if (vt.tokenHash === where.tokenHash) {
            return { ...vt };
          }
        }
        return null;
      }),
      update: jest.fn(
        async ({ where, data }: { where: { id: string }; data: { usedAt: Date } }) => {
          const existing = verificationTokens.get(where.id);
          if (!existing) {
            throw new Error('Verification token not found');
          }
          const updated = { ...existing, usedAt: data.usedAt };
          verificationTokens.set(where.id, updated);
          return { ...updated };
        }
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Record<string, unknown>; data: { usedAt: Date } }) => {
          let count = 0;
          const expiresFilter = where.expiresAt as { gt?: Date } | undefined;
          for (const [id, vt] of verificationTokens.entries()) {
            const matchUser = where.userId === undefined || vt.userId === where.userId;
            const matchHash = where.tokenHash === undefined || vt.tokenHash === where.tokenHash;
            const matchUsed = where.usedAt === undefined || vt.usedAt === where.usedAt;
            const matchExpiry =
              !expiresFilter?.gt || vt.expiresAt.getTime() > expiresFilter.gt.getTime();
            if (matchUser && matchHash && matchUsed && matchExpiry) {
              verificationTokens.set(id, { ...vt, usedAt: data.usedAt });
              count += 1;
            }
          }
          return { count };
        }
      )
    },
    auditLog: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const log: FakeAuditLog = {
          id: crypto.randomUUID(),
          actorId: (data.actorId as string | null) ?? null,
          action: String(data.action),
          resourceType: String(data.resourceType),
          resourceId: String(data.resourceId),
          metadata: data.metadata,
          createdAt: new Date()
        };
        auditLogs.push(log);
        return log;
      })
    },
    $transaction: jest.fn(
      async (
        operations: Promise<unknown>[] | ((tx: unknown) => Promise<unknown>)
      ): Promise<unknown> => {
        if (typeof operations === 'function') {
          return operations(prismaMock);
        }
        return Promise.all(operations);
      }
    )
  };

  return {
    prismaMock,
    stores: { users, authAccounts, refreshTokens, verificationTokens, auditLogs }
  };
};

const TEST_ACCESS_SECRET = 'test-access-secret-key-min-32-chars-0001';
const TEST_REFRESH_SECRET = 'test-refresh-secret-key-min-32-chars-0002';

const extractCookie = (
  setCookieHeaders: string[] | string | undefined,
  name: string
): string | null => {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  const prefix = `${name}=`;
  for (const header of list) {
    if (header.startsWith(prefix)) {
      return header.split(';')[0];
    }
  }
  return null;
};

describe('Lensora Auth, JWT, RBAC & Google OAuth API', () => {
  let db: ReturnType<typeof createInMemoryPrisma>;
  let lastVerificationUrl: string | null;

  beforeEach(() => {
    db = createInMemoryPrisma();
    lastVerificationUrl = null;

    jest.spyOn(prismaLib, 'getPrismaClient').mockReturnValue(db.prismaMock as never);
    jest.spyOn(configModule, 'requireJwtConfig').mockReturnValue({
      JWT_ACCESS_SECRET: TEST_ACCESS_SECRET,
      JWT_REFRESH_SECRET: TEST_REFRESH_SECRET,
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
      bcryptSaltRounds: 4
    });

    jest
      .spyOn(emailUtils, 'sendRegistrationVerificationEmail')
      .mockImplementation(async (params) => {
        lastVerificationUrl = params.verificationUrl;
        return { sent: true };
      });
    jest.spyOn(emailUtils, 'sendGoogleWelcomeEmail').mockResolvedValue({ sent: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('registers CREATOR and STUDIO_OWNER (unverified in DB, verification email sent) and blocks ADMIN self-signup', async () => {
    const adminAttempt = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Fake Admin',
      email: 'fakeadmin@lensora.test',
      password: 'Password123',
      role: 'ADMIN'
    });
    expect(adminAttempt.status).toBe(400);
    expect(adminAttempt.body.success).toBe(false);

    const creatorRes = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Nadia Rahman',
      email: 'Nadia@Lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });

    expect(creatorRes.status).toBe(201);
    expect(creatorRes.body.success).toBe(true);
    expect(creatorRes.body.data.accessToken).toBeTruthy();
    expect(creatorRes.body.data.user.email).toBe('nadia@lensora.test');
    expect(creatorRes.body.data.user.role).toBe('CREATOR');
    expect(creatorRes.body.data.user.isEmailVerified).toBe(false);
    expect(creatorRes.body.data.user.emailVerifiedAt).toBeNull();
    expect(creatorRes.body.data.user.passwordHash).toBeUndefined();
    expect(creatorRes.body.data.verificationEmailSent).toBe(true);
    expect(lastVerificationUrl).toContain('/verify-email?token=');

    const refreshCookie = extractCookie(
      creatorRes.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN
    );
    expect(refreshCookie).toBeTruthy();

    // Unverified user can still access /me, then verify using emailed link
    const meBefore = await supertest(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${creatorRes.body.data.accessToken}`);
    expect(meBefore.status).toBe(200);
    expect(meBefore.body.data.isEmailVerified).toBe(false);

    const verifyToken = new URL(lastVerificationUrl!).searchParams.get('token');
    expect(verifyToken).toBeTruthy();

    const verifyRes = await supertest(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.isEmailVerified).toBe(true);
    expect(verifyRes.body.data.emailVerifiedAt).not.toBeNull();

    // Reusing verification token fails
    const replayVerify = await supertest(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(replayVerify.status).toBe(400);

    // STUDIO_OWNER registration creates PENDING StudioOwnerProfile
    const ownerRes = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Tariq Studio',
      email: 'tariq@lensora.test',
      password: 'Password123',
      role: 'STUDIO_OWNER',
      businessName: 'Dhaka Frame Studio',
      businessAddress: 'Banani, Dhaka'
    });
    expect(ownerRes.status).toBe(201);
    expect(ownerRes.body.data.user.role).toBe('STUDIO_OWNER');
    expect(ownerRes.body.data.user.ownerProfile?.verificationStatus).toBe('PENDING');
    expect(ownerRes.body.data.user.ownerProfile?.businessName).toBe('Dhaka Frame Studio');
  });

  it('rejects duplicate email on signup and invalid credentials on login', async () => {
    const first = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Arefin Hasan',
      email: 'arefin@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    expect(first.status).toBe(201);

    const duplicate = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Arefin Duplicate',
      email: 'AREFIN@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.success).toBe(false);

    const badPass = await supertest(app).post('/api/v1/auth/login').send({
      email: 'arefin@lensora.test',
      password: 'WrongPassword123'
    });
    expect(badPass.status).toBe(401);
    expect(badPass.body.message).toBe('Invalid email or password.');

    const unknownEmail = await supertest(app).post('/api/v1/auth/login').send({
      email: 'nobody@lensora.test',
      password: 'Password123'
    });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.message).toBe('Invalid email or password.');
  });

  it('rejects expired access tokens on private routes', async () => {
    const signup = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Farhana Karim',
      email: 'farhana@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });

    const expiredToken = jwt.sign(
      {
        sub: signup.body.data.user.id,
        email: signup.body.data.user.email,
        role: 'CREATOR',
        type: 'access'
      },
      TEST_ACCESS_SECRET,
      { expiresIn: -10, algorithm: 'HS256', issuer: JWT_ISSUER, audience: JWT_AUDIENCE }
    );

    const res = await supertest(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Access token expired.');
  });

  it('rotates refresh tokens, detects refresh replay (revoking family), and invalidates session on logout', async () => {
    const signup = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Sadia Islam',
      email: 'sadia@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    const cookie1 = extractCookie(signup.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;

    // First refresh rotates cookie1 -> cookie2
    const refresh1 = await supertest(app).post('/api/v1/auth/refresh').set('Cookie', [cookie1]);
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.data.accessToken).toBeTruthy();
    const cookie2 = extractCookie(refresh1.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;
    expect(cookie2).toBeTruthy();
    expect(cookie2).not.toBe(cookie1);

    // Replay old cookie1 -> detected & whole family revoked!
    const replayRes = await supertest(app).post('/api/v1/auth/refresh').set('Cookie', [cookie1]);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.message).toMatch(/reuse detected/i);

    // Previously valid cookie2 from the same family is now also revoked!
    const cookie2AfterReplay = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [cookie2]);
    expect(cookie2AfterReplay.status).toBe(401);

    // Fresh login + logout invalidates the new session
    const login = await supertest(app).post('/api/v1/auth/login').send({
      email: 'sadia@lensora.test',
      password: 'Password123'
    });
    expect(login.status).toBe(200);
    const cookie3 = extractCookie(login.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;

    const logoutRes = await supertest(app).post('/api/v1/auth/logout').set('Cookie', [cookie3]);
    expect(logoutRes.status).toBe(200);

    const refreshAfterLogout = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [cookie3]);
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('enforces RBAC (verifyAdmin) and immediately revokes access for blocked users', async () => {
    // Seed an ADMIN directly in store (as prisma/seed.ts does)
    const adminPasswordHash = await bcrypt.hash('AdminPass123', 4);
    const adminId = crypto.randomUUID();
    db.stores.users.set(adminId, {
      id: adminId,
      fullName: 'System Admin',
      email: 'admin@lensora.test',
      passwordHash: adminPasswordHash,
      avatarUrl: null,
      phone: null,
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      ownerProfile: null
    });

    const creatorSignup = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Rafi Creator',
      email: 'rafi@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    const creatorToken = creatorSignup.body.data.accessToken as string;
    const creatorId = creatorSignup.body.data.user.id as string;
    const creatorRefreshCookie = extractCookie(
      creatorSignup.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN
    )!;

    // CREATOR with valid token is blocked from admin endpoints (403)
    const forbiddenAdminList = await supertest(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(forbiddenAdminList.status).toBe(403);

    // Admin logs in
    const adminLogin = await supertest(app).post('/api/v1/auth/login').send({
      email: 'admin@lensora.test',
      password: 'AdminPass123'
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    // Admin lists users & stats
    const listRes = await supertest(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.stats.totalUsers).toBe(2);
    expect(listRes.body.data.stats.byRole.ADMIN).toBe(1);
    expect(listRes.body.data.stats.byRole.CREATOR).toBe(1);

    // Admin promotes creator -> STUDIO_OWNER
    const roleRes = await supertest(app)
      .patch(`/api/v1/admin/users/${creatorId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'STUDIO_OWNER' });
    expect(roleRes.status).toBe(200);
    expect(roleRes.body.data.role).toBe('STUDIO_OWNER');

    // Admin blocks user -> immediately invalidates unexpired access token & refresh sessions
    const blockRes = await supertest(app)
      .patch(`/api/v1/admin/users/${creatorId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'BLOCKED' });
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.data.status).toBe('BLOCKED');

    // Existing unexpired access token is IMMEDIATELY denied (403)
    const blockedMe = await supertest(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(blockedMe.status).toBe(403);
    expect(blockedMe.body.message).toMatch(/blocked/i);

    // Refresh cookie is revoked immediately
    const blockedRefresh = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [creatorRefreshCookie]);
    expect([401, 403]).toContain(blockedRefresh.status);

    // Blocked user cannot log in again
    const blockedLogin = await supertest(app).post('/api/v1/auth/login').send({
      email: 'rafi@lensora.test',
      password: 'Password123'
    });
    expect(blockedLogin.status).toBe(403);
    expect(db.stores.auditLogs.length).toBe(2);
  });

  it('handles Google OAuth config gating, role selection, CSRF state checks, and safe account linking without role escalation', async () => {
    // 1. Missing Google config returns 503 while email signup still works
    jest.spyOn(configModule, 'requireGoogleConfig').mockImplementationOnce(() => {
      throw new Error('Google OAuth configuration is incomplete');
    });
    const unconfiguredRes = await supertest(app).get('/api/v1/auth/google?role=CREATOR');
    expect(unconfiguredRes.status).toBe(503);

    // 2. Configure Google OAuth for flow tests
    jest.spyOn(configModule, 'requireGoogleConfig').mockReturnValue({
      GOOGLE_CLIENT_ID: 'test-google-client-id',
      GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
      callbackUrl: 'http://localhost:5000/api/v1/auth/google/callback'
    });

    // Reject ADMIN role on Google start
    const badRole = await supertest(app).get('/api/v1/auth/google?role=ADMIN');
    expect(badRole.status).toBe(400);

    // Start Google OAuth as STUDIO_OWNER
    const startRes = await supertest(app).get(
      '/api/v1/auth/google?role=STUDIO_OWNER&redirect=/dashboard/owner'
    );
    expect(startRes.status).toBe(302);
    const googleRedirect = new URL(startRes.headers.location);
    expect(googleRedirect.origin).toBe('https://accounts.google.com');
    expect(googleRedirect.searchParams.get('redirect_uri')).toBe(
      'http://localhost:5000/api/v1/auth/google/callback'
    );
    const state = googleRedirect.searchParams.get('state')!;
    const oauthCookie = extractCookie(startRes.headers['set-cookie'], AUTH_COOKIES.OAUTH_CONTEXT)!;
    expect(oauthCookie).toBeTruthy();

    // Tampered / missing OAuth cookie rejected via clean redirect (no raw JSON error)
    const csrfFail = await supertest(app).get(
      `/api/v1/auth/google/callback?code=abc&state=${state}`
    );
    expect(csrfFail.status).toBe(302);
    expect(csrfFail.headers.location).toBe('http://localhost:3000/login?error=google_auth_failed');

    // Valid callback creates STUDIO_OWNER with verified email & pending owner profile, no token in URL
    jest.spyOn(googleOAuthProvider, 'exchangeGoogleCodeAndVerifyIdentity').mockResolvedValueOnce({
      sub: 'google-sub-owner-1',
      email: 'owner.google@lensora.test',
      emailVerified: true,
      fullName: 'Mehedi Owner',
      avatarUrl: 'https://example.com/avatar.png'
    });

    const callbackRes = await supertest(app)
      .get(`/api/v1/auth/google/callback?code=valid-code&state=${encodeURIComponent(state)}`)
      .set('Cookie', [oauthCookie]);

    expect(callbackRes.status).toBe(302);
    expect(callbackRes.headers.location).toBe(
      'http://localhost:3000/auth/callback?redirect=%2Fdashboard%2Fowner'
    );
    expect(callbackRes.headers.location).not.toContain('token=');

    const googleRefreshCookie = extractCookie(
      callbackRes.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN
    )!;
    expect(googleRefreshCookie).toBeTruthy();

    const exchanged = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [googleRefreshCookie]);
    expect(exchanged.status).toBe(200);
    expect(exchanged.body.data.user.role).toBe('STUDIO_OWNER');
    expect(exchanged.body.data.user.isEmailVerified).toBe(true);
    expect(exchanged.body.data.user.ownerProfile?.verificationStatus).toBe('PENDING');

    // 3. Deliberate account linking: existing CREATOR signing in via Google with role=STUDIO_OWNER
    // MUST preserve existing role=CREATOR (never escalate role via client query param)
    await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Existing Creator',
      email: 'existing.creator@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });

    const startLinkRes = await supertest(app).get('/api/v1/auth/google?role=STUDIO_OWNER');
    const linkState = new URL(startLinkRes.headers.location).searchParams.get('state')!;
    const linkCookie = extractCookie(
      startLinkRes.headers['set-cookie'],
      AUTH_COOKIES.OAUTH_CONTEXT
    )!;

    jest.spyOn(googleOAuthProvider, 'exchangeGoogleCodeAndVerifyIdentity').mockResolvedValueOnce({
      sub: 'google-sub-existing-creator',
      email: 'existing.creator@lensora.test',
      emailVerified: true,
      fullName: 'Existing Creator',
      avatarUrl: null
    });

    const linkCb = await supertest(app)
      .get(`/api/v1/auth/google/callback?code=link-code&state=${encodeURIComponent(linkState)}`)
      .set('Cookie', [linkCookie]);
    expect(linkCb.status).toBe(302);

    const linkedRefresh = extractCookie(linkCb.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;
    const linkedSession = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [linkedRefresh]);
    expect(linkedSession.status).toBe(200);
    expect(linkedSession.body.data.user.role).toBe('CREATOR');
    expect(linkedSession.body.data.user.isEmailVerified).toBe(true);
  });

  it('supports change-password, single-use forgot/reset-password, revokes prior sessions, and blocks cross-origin CSRF refresh', async () => {
    let lastResetUrl: string | null = null;
    jest.spyOn(emailUtils, 'sendPasswordResetEmail').mockImplementation(async (params) => {
      lastResetUrl = params.resetUrl;
      return { sent: true };
    });
    jest
      .spyOn(emailUtils, 'sendPasswordChangedNotificationEmail')
      .mockResolvedValue({ sent: true });

    const signup = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Tariq Password',
      email: 'tariq.pw@lensora.test',
      password: 'Password123',
      role: 'CREATOR'
    });
    const accessToken = signup.body.data.accessToken as string;
    const oldCookie = extractCookie(signup.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;

    // Cross-origin CSRF attempt on /refresh is rejected
    const csrfRefresh = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', [oldCookie]);
    expect(csrfRefresh.status).toBe(403);

    // Wrong current password rejected
    const wrongCurrent = await supertest(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'WrongPassword1', newPassword: 'NewPassword123' });
    expect(wrongCurrent.status).toBe(401);

    // Valid change-password revokes old refresh cookie and issues fresh cookie
    const changeOk = await supertest(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword123' });
    expect(changeOk.status).toBe(200);
    const newCookie = extractCookie(changeOk.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;
    expect(newCookie).toBeTruthy();
    expect(newCookie).not.toBe(oldCookie);

    const oldRefreshAfterChange = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [oldCookie]);
    expect(oldRefreshAfterChange.status).toBe(401);

    // Forgot password emits single-use token
    const forgotRes = await supertest(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'tariq.pw@lensora.test' });
    expect(forgotRes.status).toBe(200);
    expect(lastResetUrl).toContain('/forgot-password?token=');
    const resetToken = new URL(lastResetUrl!).searchParams.get('token')!;

    // Reset password succeeds once, revokes active session, and rejects replay
    const resetOk = await supertest(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'FinalPassword123' });
    expect(resetOk.status).toBe(200);

    const refreshAfterReset = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [newCookie]);
    expect(refreshAfterReset.status).toBe(401);

    const resetReplay = await supertest(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'AnotherPassword123' });
    expect(resetReplay.status).toBe(400);

    // Login works with final password
    const loginFinal = await supertest(app).post('/api/v1/auth/login').send({
      email: 'tariq.pw@lensora.test',
      password: 'FinalPassword123'
    });
    expect(loginFinal.status).toBe(200);
  });

  it('rejects a misconfigured GOOGLE_CALLBACK_URL that does not match /api/v1/auth/google/callback', () => {
    const baseCfg = configModule.default;
    expect(() =>
      configModule.requireGoogleConfig({
        ...baseCfg,
        google: {
          clientId: 'test-client-id',
          clientSecret: 'test-client-secret',
          callbackUrl: 'http://localhost:5000/api/auth/google/callback'
        }
      })
    ).toThrow(/\/api\/v1\/auth\/google\/callback/);
  });

  it('enforces provider-aware password metadata, fresh email OTP verification before password/set, replay protection, and dual login without duplicate users', async () => {
    jest.spyOn(emailUtils, 'isEmailConfigured').mockReturnValue(true);
    let capturedOtp: string | null = null;
    jest
      .spyOn(emailUtils, 'sendPasswordSetupVerificationEmail')
      .mockImplementation(async (params) => {
        capturedOtp = params.code;
        return { sent: true };
      });
    jest.spyOn(emailUtils, 'sendPasswordSetConfirmationEmail').mockResolvedValue({ sent: true });
    jest.spyOn(emailUtils, 'sendGoogleWelcomeEmail').mockResolvedValue({ sent: true });

    jest.spyOn(googleOAuthProvider, 'exchangeGoogleCodeAndVerifyIdentity').mockResolvedValue({
      sub: 'google-sub-pwd-setup-1',
      email: 'google.creator@lensora.test',
      emailVerified: true,
      fullName: 'Google Creator',
      avatarUrl: null
    });

    // Sign in via Google -> Google-only account (hasPassword: false, providers: ['GOOGLE'])
    const startRes = await supertest(app).get('/api/v1/auth/google?role=CREATOR');
    const state = new URL(startRes.headers.location).searchParams.get('state')!;
    const oauthCookie = extractCookie(startRes.headers['set-cookie'], AUTH_COOKIES.OAUTH_CONTEXT)!;

    const cbRes = await supertest(app)
      .get('/api/v1/auth/google/callback')
      .query({ code: 'auth-code-google-only', state })
      .set('Cookie', [oauthCookie]);
    expect(cbRes.status).toBe(302);

    const refreshCookie = extractCookie(cbRes.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;
    const refreshRes = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [refreshCookie]);
    expect(refreshRes.status).toBe(200);
    const accessToken = refreshRes.body.data.accessToken as string;
    const meRes = await supertest(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.hasPassword).toBe(false);
    expect(meRes.body.data.providers).toEqual(['GOOGLE']);
    expect(meRes.body.data.passwordHash).toBeUndefined();

    // Unauthenticated requests are rejected
    expect(
      (await supertest(app).post('/api/v1/auth/password/verify').send({ method: 'EMAIL_REQUEST' }))
        .status
    ).toBe(401);
    expect(
      (await supertest(app).post('/api/v1/auth/password/set').send({ newPassword: 'Password123' }))
        .status
    ).toBe(401);
    expect(
      (
        await supertest(app)
          .patch('/api/v1/auth/password/change')
          .send({ currentPassword: 'Password123', newPassword: 'Password456' })
      ).status
    ).toBe(401);

    // Google-only user cannot call Change Password or bypass Set Password verification
    const changeBlocked = await supertest(app)
      .patch('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'AnyPassword1', newPassword: 'Password123' });
    expect(changeBlocked.status).toBe(400);

    const unverifiedSet = await supertest(app)
      .post('/api/v1/auth/password/set')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ newPassword: 'Password123', confirmPassword: 'Password123' });
    expect(unverifiedSet.status).toBe(403);

    // Request email verification OTP
    const reqOtp = await supertest(app)
      .post('/api/v1/auth/password/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ method: 'EMAIL_REQUEST' });
    expect(reqOtp.status).toBe(200);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    // Wrong OTP rejected
    const wrongOtp = await supertest(app)
      .post('/api/v1/auth/password/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ method: 'EMAIL_VERIFY', code: '000000' });
    expect(wrongOtp.status).toBe(400);

    // Correct OTP succeeds once and rejects OTP replay
    const verifyOtp = await supertest(app)
      .post('/api/v1/auth/password/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ method: 'EMAIL_VERIFY', code: capturedOtp! });
    expect(verifyOtp.status).toBe(200);
    const verificationToken = verifyOtp.body.data.verificationToken as string;
    expect(verificationToken).toBeTruthy();

    const replayOtp = await supertest(app)
      .post('/api/v1/auth/password/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ method: 'EMAIL_VERIFY', code: capturedOtp! });
    expect(replayOtp.status).toBe(400);

    // Mismatched confirmPassword rejected
    const mismatchRes = await supertest(app)
      .post('/api/v1/auth/password/set')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        newPassword: 'Password123',
        confirmPassword: 'Password999',
        verificationToken
      });
    expect(mismatchRes.status).toBe(400);

    // Valid setPassword succeeds, revokes prior session, updates hasPassword & providers
    const setRes = await supertest(app)
      .post('/api/v1/auth/password/set')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        newPassword: 'Password123',
        confirmPassword: 'Password123',
        verificationToken
      });
    expect(setRes.status).toBe(200);
    expect(setRes.body.data.user.hasPassword).toBe(true);
    expect(setRes.body.data.user.providers).toEqual(expect.arrayContaining(['GOOGLE', 'EMAIL']));

    // Old refresh cookie revoked
    const oldRefreshCheck = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [refreshCookie]);
    expect(oldRefreshCheck.status).toBe(401);

    // Challenge token replay and existing-password /password/set attempts rejected
    const replayGrant = await supertest(app)
      .post('/api/v1/auth/password/set')
      .set('Authorization', `Bearer ${setRes.body.data.accessToken as string}`)
      .send({
        newPassword: 'Password999',
        confirmPassword: 'Password999',
        verificationToken
      });
    expect([403, 409]).toContain(replayGrant.status);

    const bypassCheck = await supertest(app)
      .post('/api/v1/auth/password/verify')
      .set('Authorization', `Bearer ${setRes.body.data.accessToken as string}`)
      .send({ method: 'EMAIL_REQUEST' });
    expect(bypassCheck.status).toBe(409);

    // User can log in with email/password AND still via Google without creating duplicate users
    const pwdLogin = await supertest(app).post('/api/v1/auth/login').send({
      email: 'google.creator@lensora.test',
      password: 'Password123'
    });
    expect(pwdLogin.status).toBe(200);
    expect(pwdLogin.body.data.user.id).toBe(meRes.body.data.id);
    expect(pwdLogin.body.data.user.hasPassword).toBe(true);

    // Subsequent Google login still resolves to the exact same user with zero duplicates
    const googleAgainStart = await supertest(app).get('/api/v1/auth/google?role=CREATOR');
    const googleAgainState = new URL(googleAgainStart.headers.location).searchParams.get('state')!;
    const googleAgainCtx = extractCookie(
      googleAgainStart.headers['set-cookie'],
      AUTH_COOKIES.OAUTH_CONTEXT
    )!;
    const googleAgainCb = await supertest(app)
      .get('/api/v1/auth/google/callback')
      .query({ code: 'auth-code-google-again', state: googleAgainState })
      .set('Cookie', [googleAgainCtx]);
    expect(googleAgainCb.status).toBe(302);
    const googleAgainRefresh = extractCookie(
      googleAgainCb.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN
    )!;
    const googleAgainSession = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [googleAgainRefresh]);
    expect(googleAgainSession.status).toBe(200);
    expect(googleAgainSession.body.data.user.id).toBe(meRes.body.data.id);
    expect(googleAgainSession.body.data.user.hasPassword).toBe(true);

    expect(db.stores.users.size).toBe(1);

    // PATCH /api/v1/auth/password/change requires current password
    const patchChange = await supertest(app)
      .patch('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${pwdLogin.body.data.accessToken as string}`)
      .send({
        currentPassword: 'Password123',
        newPassword: 'UpdatedPassword123',
        confirmPassword: 'UpdatedPassword123'
      });
    expect(patchChange.status).toBe(200);
  });

  it('supports Google re-authentication verification for setting initial password and rejects mismatched Google account or expired challenge', async () => {
    jest.spyOn(emailUtils, 'sendGoogleWelcomeEmail').mockResolvedValue({ sent: true });
    jest.spyOn(emailUtils, 'sendPasswordSetConfirmationEmail').mockResolvedValue({ sent: true });

    const exchangeSpy = jest
      .spyOn(googleOAuthProvider, 'exchangeGoogleCodeAndVerifyIdentity')
      .mockResolvedValue({
        sub: 'google-sub-owner-1',
        email: 'owner.google@lensora.test',
        emailVerified: true,
        fullName: 'Owner Google',
        avatarUrl: null
      });

    // Sign in initially via Google
    const startRes = await supertest(app).get('/api/v1/auth/google?role=STUDIO_OWNER');
    const loginState = new URL(startRes.headers.location).searchParams.get('state')!;
    const loginCtx = extractCookie(startRes.headers['set-cookie'], AUTH_COOKIES.OAUTH_CONTEXT)!;
    const loginCb = await supertest(app)
      .get('/api/v1/auth/google/callback')
      .query({ code: 'login-code', state: loginState })
      .set('Cookie', [loginCtx]);

    const sessionCookie = extractCookie(loginCb.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN)!;
    const sessionRes = await supertest(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [sessionCookie]);
    const accessToken = sessionRes.body.data.accessToken as string;

    // Start Google re-authentication
    const verifyStart = await supertest(app)
      .post('/api/v1/auth/password/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ method: 'GOOGLE' });
    expect(verifyStart.status).toBe(200);
    const verifyState = new URL(verifyStart.body.data.authorizationUrl).searchParams.get('state')!;
    const verifyCtx = extractCookie(verifyStart.headers['set-cookie'], AUTH_COOKIES.OAUTH_CONTEXT)!;

    // Mismatched Google account fails cleanly without wiping active user session
    exchangeSpy.mockResolvedValueOnce({
      sub: 'different-google-sub-999',
      email: 'attacker@gmail.com',
      emailVerified: true,
      fullName: 'Different User',
      avatarUrl: null
    });
    const mismatchCb = await supertest(app)
      .get('/api/v1/auth/google/callback')
      .query({ code: 'mismatch-code', state: verifyState })
      .set('Cookie', [verifyCtx]);
    expect(mismatchCb.status).toBe(302);
    expect(mismatchCb.headers.location).toContain('error=google_account_mismatch');

    // Fresh retry with matching Google identity sets HttpOnly setup cookie
    const verifyStart2 = await supertest(app)
      .post('/api/v1/auth/password/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ method: 'GOOGLE' });
    const verifyState2 = new URL(verifyStart2.body.data.authorizationUrl).searchParams.get(
      'state'
    )!;
    const verifyCtx2 = extractCookie(
      verifyStart2.headers['set-cookie'],
      AUTH_COOKIES.OAUTH_CONTEXT
    )!;

    exchangeSpy.mockResolvedValueOnce({
      sub: 'google-sub-owner-1',
      email: 'owner.google@lensora.test',
      emailVerified: true,
      fullName: 'Owner Google',
      avatarUrl: null
    });

    const verifyCb = await supertest(app)
      .get('/api/v1/auth/google/callback')
      .query({ code: 'matching-code', state: verifyState2 })
      .set('Cookie', [verifyCtx2]);
    expect(verifyCb.status).toBe(302);
    expect(verifyCb.headers.location).toContain('verified=google');
    const pwdSetupCookie = extractCookie(
      verifyCb.headers['set-cookie'],
      AUTH_COOKIES.PASSWORD_SETUP
    )!;
    expect(pwdSetupCookie).toBeTruthy();

    // Challenge status endpoint confirms cookie validity
    const statusRes = await supertest(app)
      .get('/api/v1/auth/password/challenge')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', [pwdSetupCookie]);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.verified).toBe(true);

    // Expired challenge token cannot be used
    const expiredToken = jwt.sign(
      {
        sub: sessionRes.body.data.user.id,
        jti: 'expired-jti',
        action: 'SET_PASSWORD',
        type: 'password_setup_challenge'
      },
      TEST_ACCESS_SECRET,
      { expiresIn: -10, issuer: JWT_ISSUER, audience: JWT_AUDIENCE }
    );
    const expiredSetRes = await supertest(app)
      .post('/api/v1/auth/password/set')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        newPassword: 'OwnerPassword123',
        confirmPassword: 'OwnerPassword123',
        verificationToken: expiredToken
      });
    expect(expiredSetRes.status).toBe(403);

    // Complete password setup using HttpOnly cookie
    const setRes = await supertest(app)
      .post('/api/v1/auth/password/set')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', [pwdSetupCookie])
      .send({
        newPassword: 'OwnerPassword123',
        confirmPassword: 'OwnerPassword123'
      });
    expect(setRes.status).toBe(200);
    expect(setRes.body.data.user.hasPassword).toBe(true);
    expect(setRes.body.data.user.providers).toEqual(expect.arrayContaining(['GOOGLE', 'EMAIL']));
  });
});
