import { getPrismaClient } from '../../../lib/prisma';
import AppError from '../../errors/AppError';
import type {
  IOwnerProfileSummary,
  IPublicUser,
  UserRole,
  UserStatus,
  VerificationStatus
} from '../../interfaces/auth.interface';
import { toPublicUser } from '../auth/auth.service';
import {
  ADMIN_USER_SORT_FIELDS,
  type AdminUserSortField,
  type ListAdminUsersQuery
} from './admin-users.validation';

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
  activeAdmins: number;
  verifiedUsers: number;
  unverifiedUsers: number;
  pendingOwners: number;
  approvedOwners: number;
  byRole: Record<UserRole, number>;
}

const ALLOWLISTED_SORT_SET = new Set<string>(ADMIN_USER_SORT_FIELDS);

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
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}> => {
  const prisma = getPrismaClient();
  const page = Number(query.page) > 0 ? Number(query.page) : 1;
  const limit = Number(query.limit) > 0 ? Math.min(Number(query.limit), 100) : 10;
  const skip = (page - 1) * limit;

  const sortBy: AdminUserSortField =
    query.sortBy && ALLOWLISTED_SORT_SET.has(query.sortBy) ? query.sortBy : 'createdAt';
  const sortOrder: 'asc' | 'desc' = query.sortOrder === 'asc' ? 'asc' : 'desc';

  const where: Record<string, unknown> = {};
  if (query.role) {
    where.role = query.role;
  }
  if (query.status) {
    where.status = query.status;
  }
  if (query.emailVerified === 'true') {
    where.emailVerifiedAt = { not: null };
  } else if (query.emailVerified === 'false') {
    where.emailVerifiedAt = null;
  }
  if (query.ownerVerificationStatus) {
    where.ownerProfile = {
      is: {
        verificationStatus: query.ownerVerificationStatus
      }
    };
  }
  if (query.searchTerm && query.searchTerm.trim().length > 0) {
    const term = query.searchTerm.trim();
    where.OR = [
      { fullName: { contains: term, mode: 'insensitive' } },
      { email: { contains: term, mode: 'insensitive' } },
      { ownerProfile: { is: { businessName: { contains: term, mode: 'insensitive' } } } }
    ];
  }

  const [
    rows,
    filteredTotal,
    totalUsers,
    activeUsers,
    blockedUsers,
    activeAdmins,
    verifiedUsers,
    pendingOwners,
    approvedOwners,
    creatorCount,
    ownerCount,
    adminCount
  ] = await Promise.all([
    prisma.user.findMany({
      where,
      select: USER_ADMIN_SELECT,
      orderBy: { [sortBy]: sortOrder },
      skip,
      take: limit
    }),
    prisma.user.count({ where }),
    prisma.user.count(),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { status: 'BLOCKED' } }),
    prisma.user.count({ where: { role: 'ADMIN', status: 'ACTIVE' } }),
    prisma.user.count({ where: { emailVerifiedAt: { not: null } } }),
    prisma.user.count({
      where: {
        role: 'STUDIO_OWNER',
        ownerProfile: { is: { verificationStatus: 'PENDING' } }
      }
    }),
    prisma.user.count({
      where: {
        role: 'STUDIO_OWNER',
        ownerProfile: { is: { verificationStatus: 'APPROVED' } }
      }
    }),
    prisma.user.count({ where: { role: 'CREATOR' } }),
    prisma.user.count({ where: { role: 'STUDIO_OWNER' } }),
    prisma.user.count({ where: { role: 'ADMIN' } })
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTotal / limit));

  return {
    users: (rows as UserRow[]).map(toPublicUser),
    stats: {
      totalUsers,
      activeUsers,
      blockedUsers,
      activeAdmins,
      verifiedUsers,
      unverifiedUsers: Math.max(0, totalUsers - verifiedUsers),
      pendingOwners,
      approvedOwners,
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
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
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
  const target = (await prisma.user.findUnique({
    where: { id: params.targetUserId },
    select: {
      id: true,
      fullName: true,
      role: true,
      status: true,
      ownerProfile: {
        select: { id: true, verificationStatus: true }
      }
    }
  })) as {
    id: string;
    fullName: string;
    role: UserRole;
    status: UserStatus;
    ownerProfile: { id: string; verificationStatus: VerificationStatus } | null;
  } | null;

  if (!target) {
    throw new AppError(404, 'Target user not found.');
  }

  // Protect the last active admin from accidental demotion
  if (target.role === 'ADMIN' && target.status === 'ACTIVE' && params.role !== 'ADMIN') {
    const activeAdmins = await prisma.user.count({
      where: { role: 'ADMIN', status: 'ACTIVE' }
    });
    if (activeAdmins <= 1) {
      throw new AppError(400, 'Cannot demote the last active administrator.');
    }
  }

  // Role changes to STUDIO_OWNER must NEVER bypass admin owner approval:
  // create a PENDING owner profile if one does not exist, and never auto-approve.
  const shouldCreatePendingOwnerProfile =
    params.role === 'STUDIO_OWNER' && target.ownerProfile === null;

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: params.targetUserId },
      data: {
        role: params.role,
        ...(shouldCreatePendingOwnerProfile
          ? {
              ownerProfile: {
                create: {
                  businessName: `${target.fullName}'s Studio`,
                  businessAddress: 'Dhaka, Bangladesh (Pending)',
                  verificationStatus: 'PENDING'
                }
              }
            }
          : {})
      },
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
          nextRole: params.role,
          ownerProfileInitializedPending: shouldCreatePendingOwnerProfile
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
    select: { id: true, role: true, status: true }
  });

  if (!target) {
    throw new AppError(404, 'Target user not found.');
  }

  // Protect the last active admin from accidental blocking
  if (target.role === 'ADMIN' && target.status === 'ACTIVE' && params.status === 'BLOCKED') {
    const activeAdmins = await prisma.user.count({
      where: { role: 'ADMIN', status: 'ACTIVE' }
    });
    if (activeAdmins <= 1) {
      throw new AppError(400, 'Cannot block the last active administrator.');
    }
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

export const updateOwnerVerificationByAdmin = async (params: {
  actorId: string;
  targetUserId: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
}): Promise<IPublicUser> => {
  if (params.actorId === params.targetUserId) {
    throw new AppError(400, 'Administrators cannot approve or reject their own owner profile.');
  }

  const prisma = getPrismaClient();
  const target = (await prisma.user.findUnique({
    where: { id: params.targetUserId },
    select: {
      id: true,
      fullName: true,
      role: true,
      ownerProfile: {
        select: { id: true, verificationStatus: true }
      }
    }
  })) as {
    id: string;
    fullName: string;
    role: UserRole;
    ownerProfile: { id: string; verificationStatus: VerificationStatus } | null;
  } | null;

  if (!target) {
    throw new AppError(404, 'Target user not found.');
  }

  if (target.role !== 'STUDIO_OWNER') {
    throw new AppError(400, 'Owner verification applies only to STUDIO_OWNER accounts.');
  }

  const now = new Date();
  const nextRejectionReason =
    params.verificationStatus === 'REJECTED'
      ? params.rejectionReason?.trim() || 'Rejected by administrator.'
      : null;
  const nextVerifiedAt = params.verificationStatus === 'APPROVED' ? now : null;

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: params.targetUserId },
      data: {
        ownerProfile: target.ownerProfile
          ? {
              update: {
                verificationStatus: params.verificationStatus,
                rejectionReason: nextRejectionReason,
                verifiedAt: nextVerifiedAt
              }
            }
          : {
              create: {
                businessName: `${target.fullName}'s Studio`,
                businessAddress: 'Dhaka, Bangladesh (Pending)',
                verificationStatus: params.verificationStatus,
                rejectionReason: nextRejectionReason,
                verifiedAt: nextVerifiedAt
              }
            }
      },
      select: USER_ADMIN_SELECT
    }),
    prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: 'OWNER_VERIFICATION_UPDATED',
        resourceType: 'StudioOwnerProfile',
        resourceId: target.ownerProfile?.id ?? params.targetUserId,
        metadata: {
          targetUserId: params.targetUserId,
          previousStatus: target.ownerProfile?.verificationStatus ?? null,
          nextStatus: params.verificationStatus
        }
      }
    })
  ]);

  return toPublicUser(updated as UserRow);
};
