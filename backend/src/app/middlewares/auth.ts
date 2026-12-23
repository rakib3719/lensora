import type { RequestHandler } from 'express';

import { getPrismaClient } from '../../lib/prisma';
import { requireJwtConfig } from '../config';
import AppError from '../errors/AppError';
import type { UserRole } from '../interfaces/auth.interface';
import { verifyAccessToken } from '../utils/jwt';

const extractBearerToken = (authHeader: string | undefined): string | null => {
  if (!authHeader) {
    return null;
  }
  const [scheme, token] = authHeader.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token;
};

/**
 * Verifies the Bearer JWT access token AND validates live User status & role
 * against PostgreSQL on every private request. Blocked users lose access immediately.
 */
export const verifyAuth: RequestHandler = async (req, _res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, 'Authentication required. Provide a Bearer access token.');
    }

    let jwtConfig: ReturnType<typeof requireJwtConfig>;
    try {
      jwtConfig = requireJwtConfig();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'JWT configuration missing.';
      throw new AppError(503, message);
    }
    const payload = verifyAccessToken(token, jwtConfig.JWT_ACCESS_SECRET);

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerifiedAt: true
      }
    });

    if (!user) {
      throw new AppError(401, 'User account no longer exists.');
    }

    if (user.status === 'BLOCKED') {
      throw new AppError(403, 'Your account has been blocked. Access denied.');
    }

    req.user = {
      userId: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerified: Boolean(user.emailVerifiedAt)
    };

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Role-checking middleware that blocks users outside the allowed roles,
 * even when presenting a valid, active JWT.
 */
export const requireRole = (...allowedRoles: readonly UserRole[]): RequestHandler => {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'Forbidden: you do not have permission to access this resource.'));
      return;
    }

    next();
  };
};

export const verifyAdmin: RequestHandler = requireRole('ADMIN');
export const verifyStudioOwner: RequestHandler = requireRole('STUDIO_OWNER');
export const verifyCreator: RequestHandler = requireRole('CREATOR');

/**
 * Ensures an authenticated STUDIO_OWNER has an APPROVED StudioOwnerProfile
 * before performing studio-publishing or owner-approved actions.
 */
export const requireApprovedOwner: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required.');
    }

    if (req.user.role !== 'STUDIO_OWNER') {
      throw new AppError(403, 'Forbidden: only studio owners may access this resource.');
    }

    const prisma = getPrismaClient();
    const profile = await prisma.studioOwnerProfile.findUnique({
      where: { userId: req.user.userId },
      select: { verificationStatus: true }
    });

    if (!profile || profile.verificationStatus !== 'APPROVED') {
      throw new AppError(
        403,
        'Your studio owner account must be approved by an administrator before proceeding.'
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Attaches req.user when a valid Bearer token for an active user is supplied,
 * without failing when the request is unauthenticated or token has expired.
 */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      next();
      return;
    }

    const jwtConfig = requireJwtConfig();
    const payload = verifyAccessToken(token, jwtConfig.JWT_ACCESS_SECRET);
    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerifiedAt: true
      }
    });

    if (user && user.status === 'ACTIVE') {
      req.user = {
        userId: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
        emailVerified: Boolean(user.emailVerifiedAt)
      };
    }
  } catch {
    // Public endpoints gracefully fall back to anonymous context
  }
  next();
};
