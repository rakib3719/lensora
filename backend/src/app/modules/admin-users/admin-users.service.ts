import { getPrismaClient } from '../../../lib/prisma';
import AppError from '../../errors/AppError';
import type {
  IOwnerProfileSummary,
  IPublicUser,
  UserRole,
  UserStatus
} from '../../interfaces/auth.interface';
import { toPublicUser } from '../auth/auth.service';
import type { ListAdminUsersQuery } from './admin-users.validation';

type UserRow = {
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
};

const USER_ADMIN_SELECT = {
  id: true,
  fullName: true,
  email: true,
  passwordHash: true,
  avatarUrl: true,
  phone: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
  ownerProfile: {
    select: {
      id: true,
      businessName: true,
      businessAddress: true,
      verificationStatus: true,
      rejectionReason: true,
      verifiedAt: true
    }
  }
} as const;

export interface AdminUsersStats {
  totalUsers: number;
  activeUsers: number;
  blockedUsers: number;
  verifiedUsers: number;
  byRole: Record<UserRole, number>;
}

export const listAdminUsers = async (
  query: ListAdminUsersQuery
): Promise<{
  users: IPublicUser[];
  stats: AdminUsersStats;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> => {
  const prisma = getPrismaClient();
  const page = Number(query.page) > 0 ? Number(query.page) : 1;
  const limit = Number(query.limit) > 0 ? Math.min(Number(query.limit), 100) : 10;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (query.role) {
    where.role = query.role;
  }
  if (query.status) {
    where.status = query.status;
  }
  if (query.searchTerm && query.searchTerm.trim().length > 0) {
    const term = query.searchTerm.trim();
    where.OR = [
      { fullName: { contains: term, mode: 'insensitive' } },
      { email: { contains: term, mode: 'insensitive' } }
    ];
  }

  const [
    rows,
    filteredTotal,
    totalUsers,
    activeUsers,
    blockedUsers,
    verifiedUsers,
    creatorCount,
    ownerCount,
    adminCount
  ] = await Promise.all([
    prisma.user.findMany({
      where,
      select: USER_ADMIN_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    }),
    prisma.user.count({ where }),
    prisma.user.count(),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { status: 'BLOCKED' } }),
    prisma.user.count({ where: { emailVerifiedAt: { not: null } } }),
    prisma.user.count({ where: { role: 'CREATOR' } }),
    prisma.user.count({ where: { role: 'STUDIO_OWNER' } }),
    prisma.user.count({ where: { role: 'ADMIN' } })
  ]);

  return {
    users: (rows as UserRow[]).map(toPublicUser),
    stats: {
      totalUsers,
      activeUsers,
      blockedUsers,
      verifiedUsers,
      byRole: {
        CREATOR: creatorCount,
        STUDIO_OWNER: ownerCount,
        ADMIN: adminCount
      }
    },
    meta: {
      page,
      limit,
      total: filteredTotal,
      totalPages: Math.max(1, Math.ceil(filteredTotal / limit))
    }
  };
};

export const updateUserRoleByAdmin = async (params: {
  actorId: string;
  targetUserId: string;
  role: UserRole;
}): Promise<IPublicUser> => {
  if (params.actorId === params.targetUserId) {
    throw new AppError(400, 'Administrators cannot change their own role.');
  }

  const prisma = getPrismaClient();
  const target = await prisma.user.findUnique({
    where: { id: params.targetUserId },
    select: { id: true, role: true }
  });

  if (!target) {
    throw new AppError(404, 'Target user not found.');
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: params.targetUserId },
      data: { role: params.role },
      select: USER_ADMIN_SELECT
    }),
    prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: 'USER_ROLE_UPDATED',
        resourceType: 'User',
        resourceId: params.targetUserId,
        metadata: {
          previousRole: target.role,
          nextRole: params.role
        }
      }
    })
  ]);

  return toPublicUser(updated as UserRow);
};

export const updateUserStatusByAdmin = async (params: {
  actorId: string;
  targetUserId: string;
  status: UserStatus;
}): Promise<IPublicUser> => {
  if (params.actorId === params.targetUserId) {
    throw new AppError(400, 'Administrators cannot change their own account status.');
  }

  const prisma = getPrismaClient();
  const target = await prisma.user.findUnique({
    where: { id: params.targetUserId },
    select: { id: true, status: true }
  });

  if (!target) {
    throw new AppError(404, 'Target user not found.');
  }

  const now = new Date();
  const operations = [
    prisma.user.update({
      where: { id: params.targetUserId },
      data: { status: params.status },
      select: USER_ADMIN_SELECT
    }),
    prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: 'USER_STATUS_UPDATED',
        resourceType: 'User',
        resourceId: params.targetUserId,
        metadata: {
          previousStatus: target.status,
          nextStatus: params.status
        }
      }
    })
  ];

  // Immediately revoke all active refresh sessions when blocking a user.
  if (params.status === 'BLOCKED') {
    operations.push(
      prisma.refreshToken.updateMany({
        where: {
          userId: params.targetUserId,
          revokedAt: null
        },
        data: {
          revokedAt: now
        }
      }) as unknown as (typeof operations)[number]
    );
  }

  const [updated] = await prisma.$transaction(operations);

  return toPublicUser(updated as UserRow);
};
