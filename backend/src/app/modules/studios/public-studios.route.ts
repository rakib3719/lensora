import { Router, type Request, type Response } from 'express';

import AppError from '../../errors/AppError';
import { optionalAuth, verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  getPublicRoomAvailability,
  getPublicStudioBySlug,
  listMyFavourites,
  listPublicStudios,
  toggleFavouriteStudio
} from './public-studios.service';
import {
  listPublicStudiosSchema,
  publicRoomAvailabilitySchema,
  studioSlugParamSchema,
  toggleFavouriteStudioSchema
} from './public-studios.validation';

const publicStudiosRouter = Router();

publicStudiosRouter.get(
  '/',
  optionalAuth,
  validateRequest(listPublicStudiosSchema),
  catchAsync(async (req: Request, res: Response) => {
    const query = listPublicStudiosSchema.shape.query.parse(req.query);
    const result = await listPublicStudios(query, req.user?.userId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Public studios retrieved successfully.',
      meta: result.meta,
      data: {
        studios: result.studios,
        areas: result.areas
      }
    });
  })
);

publicStudiosRouter.get(
  '/favourites/me',
  verifyAuth,
  catchAsync(async (req: Request, res: Response) => {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const studios = await listMyFavourites(req.user.userId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Favourite studios retrieved successfully.',
      data: studios
    });
  })
);

publicStudiosRouter.post(
  '/:studioId/favourite',
  verifyAuth,
  validateRequest(toggleFavouriteStudioSchema),
  catchAsync(async (req: Request, res: Response) => {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const result = await toggleFavouriteStudio(req.user.userId, String(req.params.studioId));
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: result.favourited ? 'Saved studio to favourites.' : 'Removed from favourites.',
      data: result
    });
  })
);

publicStudiosRouter.get(
  '/:slug',
  optionalAuth,
  validateRequest(studioSlugParamSchema),
  catchAsync(async (req: Request, res: Response) => {
    const studio = await getPublicStudioBySlug(String(req.params.slug), req.user?.userId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Studio details retrieved successfully.',
      data: studio
    });
  })
);

publicStudiosRouter.get(
  '/:slug/rooms/:roomId/availability',
  validateRequest(publicRoomAvailabilitySchema),
  catchAsync(async (req: Request, res: Response) => {
    const result = await getPublicRoomAvailability({
      slug: String(req.params.slug),
      roomId: String(req.params.roomId),
      date: typeof req.query.date === 'string' ? req.query.date : undefined,
      duration: Number(req.query.duration) || 2
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Room availability retrieved successfully.',
      data: result
    });
  })
);

export default publicStudiosRouter;
