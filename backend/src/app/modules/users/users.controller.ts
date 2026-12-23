import type { Request, Response } from 'express';

import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  deleteMyAvatar,
  deleteOwnedPublicImage,
  getMyProfile,
  updateMyProfile,
  updateOwnerProfileOwned,
  uploadMyAvatar,
  uploadOwnedPublicImage
} from './users.service';
import type { UpdateMyProfileInput, UpdateOwnerProfileByIdInput } from './users.validation';

export const getProfile = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await getMyProfile(req.user.userId);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Profile retrieved successfully.',
    data: user
  });
});

export const updateProfile = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await updateMyProfile(
    req.user.userId,
    req.user.role,
    req.body as UpdateMyProfileInput
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Profile updated successfully.',
    data: user
  });
});

export const uploadAvatar = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const result = await uploadMyAvatar(req.user.userId, req.file);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Profile photo updated successfully.',
    data: result
  });
});

export const deleteAvatar = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const result = await deleteMyAvatar(req.user.userId);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Profile photo removed successfully.',
    data: result
  });
});

export const updateOwnerProfile = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await updateOwnerProfileOwned(
    req.user.userId,
    String(req.params.userId),
    req.body as UpdateOwnerProfileByIdInput
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio owner profile updated successfully.',
    data: user
  });
});

export const getApprovedOwnerAccess = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await getMyProfile(req.user.userId);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Approved studio owner access verified.',
    data: {
      approved: true,
      ownerProfile: user.ownerProfile
    }
  });
});

export const uploadImage = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const uploaded = await uploadOwnedPublicImage(req.user.userId, req.file);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Image uploaded to Cloudflare R2 successfully.',
    data: uploaded
  });
});

export const deleteImage = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  await deleteOwnedPublicImage(req.user.userId, req.user.role, String(req.body.key));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Image deleted from Cloudflare R2 successfully.',
    data: { deleted: true }
  });
});
