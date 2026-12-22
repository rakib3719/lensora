import { getPrismaClient } from '../../../lib/prisma';
import AppError from '../../errors/AppError';
import type {
  IOwnerProfileSummary,
  IPublicUser,
  UserRole,
  UserStatus
} from '../../interfaces/auth.interface';
import { r2Storage } from '../../utils/r2Storage';
import { toPublicUser } from '../auth/auth.service';
import type { UpdateMyProfileInput, UpdateOwnerProfileByIdInput } from './users.validation';

type UserRow = {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  ownerProfile: IOwnerProfileSummary | null;
};

const USER_PROFILE_SELECT = {
  id: true,
  fullName: true,
  email: true,
  passwordHash: true,
  avatarUrl: true,
  phone: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
  ownerProfile: {
    select: {
      id: true,
      businessName: true,
      businessAddress: true,
      verificationStatus: true,
      rejectionReason: true,
      verifiedAt: true
    }
  }
} as const;

export const getMyProfile = async (userId: string): Promise<IPublicUser> => {
  const prisma = getPrismaClient();
  const user = (await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PROFILE_SELECT
  })) as UserRow | null;

  if (!user) {
    throw new AppError(404, 'User profile not found.');
  }

  return toPublicUser(user);
};

export const updateMyProfile = async (
  userId: string,
  role: UserRole,
  input: UpdateMyProfileInput
): Promise<IPublicUser> => {
  const prisma = getPrismaClient();

  const existing = (await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PROFILE_SELECT
  })) as UserRow | null;

  if (!existing) {
    throw new AppError(404, 'User profile not found.');
  }

  const hasBusinessUpdates =
    input.businessName !== undefined || input.businessAddress !== undefined;

  if (hasBusinessUpdates && role !== 'STUDIO_OWNER') {
    throw new AppError(403, 'Only studio owners can update studio business details.');
  }

  const updateData: Record<string, unknown> = {};
  if (input.fullName !== undefined) {
    updateData.fullName = input.fullName;
  }
  if (input.phone !== undefined) {
    updateData.phone = input.phone;
  }

  if (hasBusinessUpdates && role === 'STUDIO_OWNER') {
    updateData.ownerProfile = existing.ownerProfile
      ? {
          update: {
            ...(input.businessName !== undefined ? { businessName: input.businessName } : {}),
            ...(input.businessAddress !== undefined
              ? { businessAddress: input.businessAddress }
              : {})
          }
        }
      : {
          create: {
            businessName: input.businessName ?? `${existing.fullName}'s Studio`,
            businessAddress: input.businessAddress ?? 'Dhaka, Bangladesh (Pending)',
            verificationStatus: 'PENDING'
          }
        };
  }

  const updated = (await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: USER_PROFILE_SELECT
  })) as UserRow;

  return toPublicUser(updated);
};

export const uploadMyAvatar = async (
  userId: string,
  file: Express.Multer.File | undefined
): Promise<{ user: IPublicUser; storageKey: string; previousRemoved: boolean }> => {
  if (!file || !file.buffer) {
    throw new AppError(400, 'Please attach an image file under the "file" field.');
  }

  const prisma = getPrismaClient();
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, avatarUrl: true }
  });

  if (!existing) {
    throw new AppError(404, 'User not found.');
  }

  const uploaded = await r2Storage.uploadPublicImageToR2({
    buffer: file.buffer,
    declaredMimeType: file.mimetype,
    folder: 'avatars',
    ownerId: userId
  });

  let updatedUser: UserRow;
  try {
    updatedUser = (await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: uploaded.url },
      select: USER_PROFILE_SELECT
    })) as UserRow;
  } catch (error) {
    // Roll back newly uploaded R2 object if database write fails
    await r2Storage.deleteObjectFromR2({ key: uploaded.key, visibility: 'public' }).catch(() => {
      return undefined;
    });
    throw error;
  }

  // Delete previous R2 avatar so replaced images never become orphaned in Cloudflare R2
  const previousRemoved = await r2Storage.safeDeletePublicUrlFromR2(existing.avatarUrl);

  return {
    user: toPublicUser(updatedUser),
    storageKey: uploaded.key,
    previousRemoved
  };
};

export const deleteMyAvatar = async (
  userId: string
): Promise<{ user: IPublicUser; deletedFromStorage: boolean }> => {
  const prisma = getPrismaClient();
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, avatarUrl: true }
  });

  if (!existing) {
    throw new AppError(404, 'User not found.');
  }

  const deletedFromStorage = await r2Storage.safeDeletePublicUrlFromR2(existing.avatarUrl);

  const updated = (await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl: null },
    select: USER_PROFILE_SELECT
  })) as UserRow;

  return {
    user: toPublicUser(updated),
    deletedFromStorage
  };
};

export const updateOwnerProfileOwned = async (
  actorUserId: string,
  targetUserId: string,
  input: UpdateOwnerProfileByIdInput
): Promise<IPublicUser> => {
  if (actorUserId !== targetUserId) {
    throw new AppError(403, 'Forbidden: you can only edit your own studio owner profile.');
  }

  return updateMyProfile(actorUserId, 'STUDIO_OWNER', input);
};

export const uploadOwnedPublicImage = async (
  userId: string,
  file: Express.Multer.File | undefined
) => {
  if (!file || !file.buffer) {
    throw new AppError(400, 'Please attach an image file under the "file" field.');
  }

  return r2Storage.uploadPublicImageToR2({
    buffer: file.buffer,
    declaredMimeType: file.mimetype,
    folder: 'uploads',
    ownerId: userId
  });
};

export const deleteOwnedPublicImage = async (
  actorUserId: string,
  actorRole: UserRole,
  key: string
): Promise<void> => {
  const normalizedKey = key.replace(/^\/+/, '');
  const expectedPrefix = `uploads/${actorUserId}/`;

  if (actorRole !== 'ADMIN' && !normalizedKey.startsWith(expectedPrefix)) {
    throw new AppError(403, 'Forbidden: you can only delete images that you uploaded.');
  }

  await r2Storage.deleteObjectFromR2({ key: normalizedKey, visibility: 'public' });
};
