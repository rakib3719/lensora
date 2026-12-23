import { Router } from 'express';

import { verifyAdmin, verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import {
  getUsers,
  updateOwnerVerification,
  updateUserRole,
  updateUserStatus
} from './admin-users.controller';
import {
  listAdminUsersSchema,
  updateOwnerVerificationSchema,
  updateUserRoleSchema,
  updateUserStatusSchema
} from './admin-users.validation';

const adminUsersRouter = Router();

adminUsersRouter.use(verifyAuth, verifyAdmin);

adminUsersRouter.get('/', validateRequest(listAdminUsersSchema), getUsers);
adminUsersRouter.patch('/:userId/role', validateRequest(updateUserRoleSchema), updateUserRole);
adminUsersRouter.patch(
  '/:userId/status',
  validateRequest(updateUserStatusSchema),
  updateUserStatus
);
adminUsersRouter.patch(
  '/:userId/owner-verification',
  validateRequest(updateOwnerVerificationSchema),
  updateOwnerVerification
);

export default adminUsersRouter;
