import type { Request, Response } from 'express';

import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  blockRoomByAdmin,
  createOwnerEquipment,
  createOwnerRoom,
  createOwnerRoomSlots,
  createOwnerStudio,
  deleteOwnerEquipment,
  deleteOwnerRoom,
  deleteOwnerRoomSlots,
  deleteOwnerStudio,
  getOwnerRoomSlots,
  getOwnerStudioById,
  listActiveCategories,
  listActiveFacilities,
  listAdminStudios,
  listOwnerStudios,
  setOwnerRoomDateBlock,
  updateOwnerEquipment,
  updateOwnerRoom,
  updateOwnerRoomSlots,
  updateOwnerStudio,
  updateStudioStatusByAdmin
} from './studios.service';
import type {
  CreateEquipmentInput,
  CreateOwnerStudioInput,
  CreateRoomInput,
  CreateRoomSlotsInput,
  ListAdminStudiosQuery,
  ListOwnerStudiosQuery,
  UpdateEquipmentInput,
  UpdateOwnerStudioInput,
  UpdateRoomInput
} from './studios.validation';

export const getCategories = catchAsync(async (_req: Request, res: Response) => {
  const categories = await listActiveCategories();
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio categories retrieved successfully.',
    data: categories
  });
});

export const getFacilities = catchAsync(async (_req: Request, res: Response) => {
  const facilities = await listActiveFacilities();
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio facilities retrieved successfully.',
    data: facilities
  });
});

export const getOwnerStudios = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await listOwnerStudios(
    req.user.userId,
    req.query as unknown as ListOwnerStudiosQuery
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Owner studios retrieved successfully.',
    meta: result.meta,
    data: {
      studios: result.studios,
      stats: result.stats
    }
  });
});

export const createStudio = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const studio = await createOwnerStudio(req.user.userId, req.body as CreateOwnerStudioInput);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Studio and initial room created successfully.',
    data: studio
  });
});

export const getOwnerStudio = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const studio = await getOwnerStudioById(req.user.userId, String(req.params.studioId));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio retrieved successfully.',
    data: studio
  });
});

export const updateStudio = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const studio = await updateOwnerStudio(
    req.user.userId,
    String(req.params.studioId),
    req.body as UpdateOwnerStudioInput
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio updated successfully.',
    data: studio
  });
});

export const deleteStudio = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await deleteOwnerStudio(req.user.userId, String(req.params.studioId));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio deleted successfully.',
    data: result
  });
});

export const addRoom = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const room = await createOwnerRoom(
    req.user.userId,
    String(req.params.studioId),
    req.body as CreateRoomInput
  );
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Studio room created successfully.',
    data: room
  });
});

export const editRoom = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const room = await updateOwnerRoom(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.roomId),
    req.body as UpdateRoomInput
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio room updated successfully.',
    data: room
  });
});

export const removeRoom = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await deleteOwnerRoom(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.roomId)
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio room deleted successfully.',
    data: result
  });
});

export const listRoomSlots = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await getOwnerRoomSlots(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.roomId),
    {
      date: typeof req.query.date === 'string' ? req.query.date : undefined,
      days: Number(req.query.days) || 14
    }
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Room slots retrieved successfully.',
    data: result
  });
});

export const patchRoomDateBlock = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await setOwnerRoomDateBlock(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.roomId),
    req.body as { date: string; blocked: boolean }
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.blocked
      ? `Blocked available slots for ${result.date}.`
      : `Opened slots for ${result.date}.`,
    data: result
  });
});

export const patchRoomSlots = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await updateOwnerRoomSlots(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.roomId),
    req.body.updates as { slotId: string; status: 'AVAILABLE' | 'BLOCKED' }[]
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Slot availability updated successfully.',
    data: result
  });
});

export const addRoomSlots = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await createOwnerRoomSlots(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.roomId),
    req.body as CreateRoomSlotsInput
  );
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Hourly slots created successfully.',
    data: result
  });
});

export const removeRoomSlots = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await deleteOwnerRoomSlots(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.roomId),
    req.body.slotIds as string[]
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Eligible slots deleted successfully.',
    data: result
  });
});

export const addEquipment = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const equipment = await createOwnerEquipment(
    req.user.userId,
    String(req.params.studioId),
    req.body as CreateEquipmentInput
  );
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Studio equipment added successfully.',
    data: equipment
  });
});

export const editEquipment = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const equipment = await updateOwnerEquipment(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.equipmentId),
    req.body as UpdateEquipmentInput
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio equipment updated successfully.',
    data: equipment
  });
});

export const removeEquipment = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const result = await deleteOwnerEquipment(
    req.user.userId,
    String(req.params.studioId),
    String(req.params.equipmentId)
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio equipment deleted successfully.',
    data: result
  });
});

export const getAdminStudios = catchAsync(async (req: Request, res: Response) => {
  const result = await listAdminStudios(req.query as unknown as ListAdminStudiosQuery);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Admin studios retrieved successfully.',
    meta: result.meta,
    data: {
      studios: result.studios,
      stats: result.stats
    }
  });
});

export const adminUpdateStudioStatus = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const studio = await updateStudioStatusByAdmin({
    actorId: req.user.userId,
    studioId: String(req.params.studioId),
    status: req.body.status,
    rejectionReason:
      typeof req.body.rejectionReason === 'string' ? req.body.rejectionReason : undefined
  });
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: `Studio status updated to ${req.body.status}.`,
    data: studio
  });
});

export const adminBlockRoom = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const room = await blockRoomByAdmin({
    actorId: req.user.userId,
    roomId: String(req.params.roomId),
    isBlocked: Boolean(req.body.isBlocked),
    reason: typeof req.body.reason === 'string' ? req.body.reason : undefined
  });
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: req.body.isBlocked
      ? 'Studio room blocked by administrator.'
      : 'Studio room unblocked by administrator.',
    data: room
  });
});
