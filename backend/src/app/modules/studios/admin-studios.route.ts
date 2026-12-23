import { Router } from 'express';

import { verifyAdmin, verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { adminBlockRoom, adminUpdateStudioStatus, getAdminStudios } from './studios.controller';
import {
  adminBlockRoomSchema,
  adminUpdateStudioStatusSchema,
  listAdminStudiosSchema
} from './studios.validation';

const adminStudiosRouter = Router();

adminStudiosRouter.use(verifyAuth, verifyAdmin);

adminStudiosRouter.get('/', validateRequest(listAdminStudiosSchema), getAdminStudios);
adminStudiosRouter.patch(
  '/:studioId/status',
  validateRequest(adminUpdateStudioStatusSchema),
  adminUpdateStudioStatus
);
adminStudiosRouter.patch(
  '/rooms/:roomId/block',
  validateRequest(adminBlockRoomSchema),
  adminBlockRoom
);

export default adminStudiosRouter;
