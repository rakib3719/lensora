import type { Request, Response } from 'express';

import AppError from '../../errors/AppError';
import type { UserRole, UserStatus, VerificationStatus } from '../../interfaces/auth.interface';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  listAdminUsers,
  updateOwnerVerificationByAdmin,
  updateUserRoleByAdmin,
  updateUserStatusByAdmin
} from './admin-users.service';
import type { ListAdminUsersQuery } from './admin-users.validation';

export const getUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await listAdminUsers(req.query as unknown as ListAdminUsersQuery);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Users retrieved successfully.',
    meta: result.meta,
    data: {
      users: result.users,
      stats: result.stats
    }
  });
});

export const updateUserRole = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await updateUserRoleByAdmin({
    actorId: req.user.userId,
    targetUserId: String(req.params.userId),
    role: req.body.role as UserRole
  });

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'User role updated successfully.',
    data: user
  });
});

export const updateUserStatus = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await updateUserStatusByAdmin({
    actorId: req.user.userId,
    targetUserId: String(req.params.userId),
    status: req.body.status as UserStatus
  });

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message:
      user.status === 'BLOCKED'
        ? 'User blocked and active sessions revoked.'
        : 'User account reactivated.',
    data: user
  });
});

export const updateOwnerVerification = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await updateOwnerVerificationByAdmin({
    actorId: req.user.userId,
    targetUserId: String(req.params.userId),
    verificationStatus: req.body.verificationStatus as VerificationStatus,
    rejectionReason:
      typeof req.body.rejectionReason === 'string' ? req.body.rejectionReason : undefined
  });

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: `Studio owner verification updated to ${req.body.verificationStatus}.`,
    data: user
  });
});
