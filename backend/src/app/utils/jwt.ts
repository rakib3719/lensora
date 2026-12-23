import crypto from 'node:crypto';

import jwt, { type SignOptions } from 'jsonwebtoken';

import {
  JWT_AUDIENCE,
  JWT_ISSUER,
  OAUTH_STATE_TTL_SECONDS,
  PASSWORD_RESET_TTL_SECONDS,
  PASSWORD_SETUP_CHALLENGE_TTL_SECONDS
} from '../constants';
import AppError from '../errors/AppError';
import type { PublicSignupRole, UserRole } from '../interfaces/auth.interface';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  familyId: string;
  type: 'refresh';
}

export interface GoogleOAuthStatePayload {
  nonce: string;
  role: PublicSignupRole;
  redirect: string;
  intent?: 'login' | 'verify_set_password';
  expectedUserId?: string;
  type: 'google_oauth_state';
}

export interface PasswordResetTokenPayload {
  sub: string;
  fp: string;
  type: 'password_reset';
}

export interface PasswordSetupTokenPayload {
  sub: string;
  jti: string;
  action: 'SET_PASSWORD';
  type: 'password_setup_challenge';
}

const DURATION_PATTERN = /^(\d+)\s*(ms|s|m|h|d)$/i;

export const parseDurationToMs = (duration: string, fallbackMs: number): number => {
  const match = DURATION_PATTERN.exec(duration.trim());
  if (!match) {
    const asNumber = Number(duration);
    return Number.isFinite(asNumber) && asNumber > 0 ? asNumber * 1000 : fallbackMs;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case 'ms':
      return amount;
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return fallbackMs;
  }
};

export const hashToken = (rawToken: string): string => {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
};

export const generateOpaqueToken = (bytes = 32): string => {
  return crypto.randomBytes(bytes).toString('hex');
};

export const createPkcePair = (): { codeVerifier: string; codeChallenge: string } => {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
};

export const signAccessToken = (
  payload: Omit<AccessTokenPayload, 'type'>,
  secret: string,
  expiresIn: string
): string => {
  return jwt.sign({ ...payload, type: 'access' }, secret, {
    expiresIn: expiresIn as SignOptions['expiresIn'],
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE
  });
};

export const verifyAccessToken = (token: string, secret: string): AccessTokenPayload => {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }) as Partial<AccessTokenPayload & jwt.JwtPayload>;
    if (
      !decoded ||
      decoded.type !== 'access' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.role !== 'string'
    ) {
      throw new AppError(401, 'Invalid access token.');
    }

    return {
      sub: decoded.sub,
      email: decoded.email,
      role: decoded.role as UserRole,
      type: 'access'
    };
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'Access token expired.');
    }
    throw new AppError(401, 'Invalid access token.');
  }
};

export const signRefreshToken = (
  payload: Omit<RefreshTokenPayload, 'type'>,
  secret: string,
  expiresIn: string
): string => {
  return jwt.sign({ ...payload, type: 'refresh' }, secret, {
    expiresIn: expiresIn as SignOptions['expiresIn'],
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE
  });
};

export const verifyRefreshToken = (token: string, secret: string): RefreshTokenPayload => {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }) as Partial<RefreshTokenPayload & jwt.JwtPayload>;
    if (
      !decoded ||
      decoded.type !== 'refresh' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.jti !== 'string' ||
      typeof decoded.familyId !== 'string'
    ) {
      throw new AppError(401, 'Invalid refresh token.');
    }

    return {
      sub: decoded.sub,
      jti: decoded.jti,
      familyId: decoded.familyId,
      type: 'refresh'
    };
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'Refresh token expired.');
    }
    throw new AppError(401, 'Invalid refresh token.');
  }
};

export const signOAuthState = (
  payload: Omit<GoogleOAuthStatePayload, 'type'>,
  secret: string
): string => {
  return jwt.sign({ ...payload, type: 'google_oauth_state' }, secret, {
    expiresIn: OAUTH_STATE_TTL_SECONDS,
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE
  });
};

export const verifyOAuthState = (token: string, secret: string): GoogleOAuthStatePayload => {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }) as Partial<GoogleOAuthStatePayload & jwt.JwtPayload>;
    if (
      !decoded ||
      decoded.type !== 'google_oauth_state' ||
      typeof decoded.nonce !== 'string' ||
      (decoded.role !== 'CREATOR' && decoded.role !== 'STUDIO_OWNER') ||
      typeof decoded.redirect !== 'string'
    ) {
      throw new AppError(400, 'Invalid OAuth state parameter.');
    }

    return {
      nonce: decoded.nonce,
      role: decoded.role,
      redirect: decoded.redirect,
      intent: decoded.intent === 'verify_set_password' ? 'verify_set_password' : 'login',
      expectedUserId:
        typeof decoded.expectedUserId === 'string' ? decoded.expectedUserId : undefined,
      type: 'google_oauth_state'
    };
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(400, 'OAuth state expired or invalid.');
  }
};

export const createPasswordFingerprint = (passwordHash: string | null): string => {
  return crypto
    .createHash('sha256')
    .update(passwordHash ?? 'NO_PASSWORD')
    .digest('hex')
    .slice(0, 24);
};

export const signPasswordResetToken = (
  payload: Omit<PasswordResetTokenPayload, 'type'>,
  secret: string
): string => {
  return jwt.sign({ ...payload, type: 'password_reset' }, secret, {
    expiresIn: PASSWORD_RESET_TTL_SECONDS,
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE
  });
};

export const verifyPasswordResetToken = (
  token: string,
  secret: string
): PasswordResetTokenPayload => {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }) as Partial<PasswordResetTokenPayload & jwt.JwtPayload>;

    if (
      !decoded ||
      decoded.type !== 'password_reset' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.fp !== 'string'
    ) {
      throw new AppError(400, 'Invalid password reset token.');
    }

    return {
      sub: decoded.sub,
      fp: decoded.fp,
      type: 'password_reset'
    };
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(400, 'Password reset link has expired. Please request a new one.');
    }
    throw new AppError(400, 'Invalid or tampered password reset link.');
  }
};

export const signPasswordSetupToken = (
  payload: Omit<PasswordSetupTokenPayload, 'action' | 'type'>,
  secret: string
): string => {
  return jwt.sign(
    {
      ...payload,
      action: 'SET_PASSWORD',
      type: 'password_setup_challenge'
    },
    secret,
    {
      expiresIn: PASSWORD_SETUP_CHALLENGE_TTL_SECONDS,
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }
  );
};

export const verifyPasswordSetupToken = (
  token: string,
  secret: string
): PasswordSetupTokenPayload => {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }) as Partial<PasswordSetupTokenPayload & jwt.JwtPayload>;

    if (
      !decoded ||
      decoded.type !== 'password_setup_challenge' ||
      decoded.action !== 'SET_PASSWORD' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.jti !== 'string'
    ) {
      throw new AppError(403, 'Invalid identity verification challenge.');
    }

    return {
      sub: decoded.sub,
      jti: decoded.jti,
      action: 'SET_PASSWORD',
      type: 'password_setup_challenge'
    };
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(
        403,
        'Your identity verification challenge has expired. Please verify your identity again.'
      );
    }
    throw new AppError(403, 'Invalid or expired identity verification challenge.');
  }
};
