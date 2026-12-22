import { Router } from 'express';

import { verifyAdmin, verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { getUsers, updateUserRole, updateUserStatus } from './admin-users.controller';
import {
  listAdminUsersSchema,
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

export default adminUsersRouter;
