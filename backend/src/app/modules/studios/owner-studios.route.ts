import { Router } from 'express';

import { requireApprovedOwner, verifyAuth, verifyStudioOwner } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import {
  addEquipment,
  addRoom,
  addRoomSlots,
  createStudio,
  deleteStudio,
  editEquipment,
  editRoom,
  getOwnerStudio,
  getOwnerStudios,
  listRoomSlots,
  patchRoomDateBlock,
  patchRoomSlots,
  removeEquipment,
  removeRoom,
  removeRoomSlots,
  updateStudio
} from './studios.controller';
import {
  createEquipmentSchema,
  createOwnerStudioSchema,
  createRoomSchema,
  createRoomSlotsSchema,
  deleteRoomSlotsSchema,
  equipmentIdParamsSchema,
  getRoomSlotsSchema,
  listOwnerStudiosSchema,
  roomIdParamsSchema,
  studioIdParamSchema,
  toggleRoomDateBlockSchema,
  updateEquipmentSchema,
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

ownerStudiosRouter.post(
  '/:studioId/equipment',
  validateRequest(createEquipmentSchema),
  addEquipment
);
ownerStudiosRouter.patch(
  '/:studioId/equipment/:equipmentId',
  validateRequest(updateEquipmentSchema),
  editEquipment
);
ownerStudiosRouter.delete(
  '/:studioId/equipment/:equipmentId',
  validateRequest(equipmentIdParamsSchema),
  removeEquipment
);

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
ownerStudiosRouter.post(
  '/:studioId/rooms/:roomId/slots',
  validateRequest(createRoomSlotsSchema),
  addRoomSlots
);
ownerStudiosRouter.patch(
  '/:studioId/rooms/:roomId/slots/date-block',
  validateRequest(toggleRoomDateBlockSchema),
  patchRoomDateBlock
);
ownerStudiosRouter.patch(
  '/:studioId/rooms/:roomId/slots',
  validateRequest(updateRoomSlotsSchema),
  patchRoomSlots
);
ownerStudiosRouter.delete(
  '/:studioId/rooms/:roomId/slots',
  validateRequest(deleteRoomSlotsSchema),
  removeRoomSlots
);

export default ownerStudiosRouter;
