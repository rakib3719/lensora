import { Router } from 'express';

import { requireApprovedOwner, verifyAuth, verifyStudioOwner } from '../../middlewares/auth';
import { uploadSingleImage } from '../../middlewares/upload';
import validateRequest from '../../middlewares/validateRequest';
import {
  deleteAvatar,
  getApprovedOwnerAccess,
  getProfile,
  updateOwnerProfile,
  updateProfile,
  uploadAvatar
} from './users.controller';
import { updateMyProfileSchema, updateOwnerProfileByIdSchema } from './users.validation';

const usersRouter = Router();

usersRouter.use(verifyAuth);

usersRouter.get('/me', getProfile);
usersRouter.patch('/me', validateRequest(updateMyProfileSchema), updateProfile);
usersRouter.post('/me/avatar', uploadSingleImage('file'), uploadAvatar);
usersRouter.delete('/me/avatar', deleteAvatar);

usersRouter.patch(
  '/owners/:userId/profile',
  verifyStudioOwner,
  validateRequest(updateOwnerProfileByIdSchema),
  updateOwnerProfile
);
usersRouter.get(
  '/owners/me/approved-access',
  verifyStudioOwner,
  requireApprovedOwner,
  getApprovedOwnerAccess
);

export default usersRouter;
