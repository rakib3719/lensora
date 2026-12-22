import type { Request, Response } from 'express';

import AppError from '../../errors/AppError';
import type { UserRole, UserStatus } from '../../interfaces/auth.interface';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  listAdminUsers,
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
