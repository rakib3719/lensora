import { Router } from 'express';

import { requireApprovedOwner, verifyAuth, verifyStudioOwner } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import {
  addRoom,
  createStudio,
  deleteStudio,
  editRoom,
  getOwnerStudio,
  getOwnerStudios,
  listRoomSlots,
  patchRoomSlots,
  removeRoom,
  updateStudio
} from './studios.controller';
import {
  createOwnerStudioSchema,
  createRoomSchema,
  getRoomSlotsSchema,
  listOwnerStudiosSchema,
  roomIdParamsSchema,
  studioIdParamSchema,
  updateOwnerStudioSchema,
  updateRoomSchema,
  updateRoomSlotsSchema
} from './studios.validation';

const ownerStudiosRouter = Router();

ownerStudiosRouter.use(verifyAuth, verifyStudioOwner, requireApprovedOwner);

ownerStudiosRouter.get('/', validateRequest(listOwnerStudiosSchema), getOwnerStudios);
ownerStudiosRouter.post('/', validateRequest(createOwnerStudioSchema), createStudio);
ownerStudiosRouter.get('/:studioId', validateRequest(studioIdParamSchema), getOwnerStudio);
ownerStudiosRouter.patch('/:studioId', validateRequest(updateOwnerStudioSchema), updateStudio);
ownerStudiosRouter.delete('/:studioId', validateRequest(studioIdParamSchema), deleteStudio);

ownerStudiosRouter.post('/:studioId/rooms', validateRequest(createRoomSchema), addRoom);
ownerStudiosRouter.patch('/:studioId/rooms/:roomId', validateRequest(updateRoomSchema), editRoom);
ownerStudiosRouter.delete(
  '/:studioId/rooms/:roomId',
  validateRequest(roomIdParamsSchema),
  removeRoom
);
ownerStudiosRouter.get(
  '/:studioId/rooms/:roomId/slots',
  validateRequest(getRoomSlotsSchema),
  listRoomSlots
);
ownerStudiosRouter.patch(
  '/:studioId/rooms/:roomId/slots',
  validateRequest(updateRoomSlotsSchema),
  patchRoomSlots
);

export default ownerStudiosRouter;
