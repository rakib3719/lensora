import crypto from 'node:crypto';

import bcrypt from 'bcryptjs';

import { getPrismaClient } from '../../../lib/prisma';
import config, { requireGoogleConfig, requireJwtConfig } from '../../config';
import {
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_SETUP_CHALLENGE_TTL_MS,
  PASSWORD_SETUP_CHALLENGE_TTL_SECONDS
} from '../../constants';
import AppError from '../../errors/AppError';
import type {
  AuthProvider,
  IOwnerProfileSummary,
  IPublicUser,
  PublicSignupRole,
  UserRole,
  UserStatus
} from '../../interfaces/auth.interface';
import type { OAuthContextCookie } from '../../utils/authCookies';
import {
  type EmailDeliveryResult,
  isEmailConfigured,
  sendGoogleWelcomeEmail,
  sendPasswordChangedNotificationEmail,
  sendPasswordResetEmail,
  sendPasswordSetConfirmationEmail,
  sendPasswordSetupVerificationEmail,
  sendRegistrationVerificationEmail
} from '../../utils/email';
import {
  createPasswordFingerprint,
  createPkcePair,
  generateOpaqueToken,
  hashToken,
  parseDurationToMs,
  signAccessToken,
  signOAuthState,
  signPasswordResetToken,
  signPasswordSetupToken,
  signRefreshToken,
  verifyOAuthState,
  verifyPasswordResetToken,
  verifyPasswordSetupToken,
  verifyRefreshToken
} from '../../utils/jwt';
import { logger } from '../../utils/logger';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  SetPasswordInput,
  VerifyPasswordIdentityInput
} from './auth.validation';
import { googleOAuthProvider } from './google-oauth.provider';

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthSessionResult {
  accessToken: string;
  accessExpiresIn: string;
  refreshToken: string;
  refreshMaxAgeMs: number;
  user: IPublicUser;
  verificationEmail?: EmailDeliveryResult;
}

export type UserRecordWithProfile = {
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
  authAccounts?: Array<{ provider: string }>;
};

export const USER_PUBLIC_SELECT = {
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
  },
  authAccounts: {
    select: {
      provider: true
    }
  }
} as const;

const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const toPublicUser = (user: UserRecordWithProfile): IPublicUser => {
  const hasPassword = Boolean(user.passwordHash);
  const providersSet = new Set<AuthProvider>();
  for (const account of user.authAccounts ?? []) {
    if (account.provider === 'GOOGLE') {
      providersSet.add('GOOGLE');
    }
  }
  if (hasPassword) {
    providersSet.add('EMAIL');
  }

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    role: user.role,
    status: user.status,
    hasPassword,
    providers: Array.from(providersSet),
    isEmailVerified: Boolean(user.emailVerifiedAt),
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    ownerProfile: user.ownerProfile
  };
};

export const sanitizeRedirectPath = (redirect: string | undefined): string => {
  if (!redirect) {
    return '/dashboard';
  }
  const trimmed = redirect.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/dashboard';
  }
  return trimmed;
};

const safeStringEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

const getJwtSettings = () => {
  try {
    return requireJwtConfig();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'JWT configuration missing.';
    throw new AppError(503, message);
  }
};

const issueSessionTokens = async (
  user: UserRecordWithProfile,
  meta: SessionMeta,
  existingFamilyId?: string
): Promise<{
  accessToken: string;
  accessExpiresIn: string;
  refreshToken: string;
  refreshMaxAgeMs: number;
  refreshTokenId: string;
}> => {
  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();

  const tokenId = crypto.randomUUID();
  const familyId = existingFamilyId ?? crypto.randomUUID();
  const refreshMaxAgeMs = parseDurationToMs(jwtCfg.refreshExpiresIn, DEFAULT_REFRESH_TTL_MS);
  const expiresAt = new Date(Date.now() + refreshMaxAgeMs);

  const accessToken = signAccessToken(
    { sub: user.id, email: user.email, role: user.role },
    jwtCfg.JWT_ACCESS_SECRET,
    jwtCfg.accessExpiresIn
  );

  const refreshToken = signRefreshToken(
    { sub: user.id, jti: tokenId, familyId },
    jwtCfg.JWT_REFRESH_SECRET,
    jwtCfg.refreshExpiresIn
  );

  await prisma.refreshToken.create({
    data: {
      id: tokenId,
      userId: user.id,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      ipAddress: meta.ipAddress?.slice(0, 64) ?? null
    }
  });

  return {
    accessToken,
    accessExpiresIn: jwtCfg.accessExpiresIn,
    refreshToken,
    refreshMaxAgeMs,
    refreshTokenId: tokenId
  };
};

const createAndSendVerificationEmail = async (user: {
  id: string;
  email: string;
  fullName: string;
}): Promise<EmailDeliveryResult> => {
  const prisma = getPrismaClient();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt
    }
  });

  const verificationUrl = `${config.app.clientUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
  return sendRegistrationVerificationEmail({
    to: user.email,
    fullName: user.fullName,
    verificationUrl
  });
};

export const registerUser = async (
  input: RegisterInput,
  meta: SessionMeta
): Promise<AuthSessionResult> => {
  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();

  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true }
  });

  if (existing) {
    throw new AppError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, jwtCfg.bcryptSaltRounds);

  const createdUser = (await prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      phone: input.phone ?? null,
      role: input.role,
      status: 'ACTIVE',
      emailVerifiedAt: null,
      ...(input.role === 'STUDIO_OWNER'
        ? {
            ownerProfile: {
              create: {
                businessName: input.businessName?.trim() || `${input.fullName}'s Studio`,
                businessAddress: input.businessAddress?.trim() || 'Dhaka, Bangladesh (Pending)',
                verificationStatus: 'PENDING'
              }
            }
          }
        : {})
    },
    select: USER_PUBLIC_SELECT
  })) as UserRecordWithProfile;

  const session = await issueSessionTokens(createdUser, meta);

  let verificationEmail: EmailDeliveryResult = { sent: false, skipped: true };
  try {
    verificationEmail = await createAndSendVerificationEmail({
      id: createdUser.id,
      email: createdUser.email,
      fullName: createdUser.fullName
    });
  } catch (error: unknown) {
    logger.warn(
      `Failed to issue verification email after signup: ${error instanceof Error ? error.message : 'unknown error'}`
    );
  }

  return {
    accessToken: session.accessToken,
    accessExpiresIn: session.accessExpiresIn,
    refreshToken: session.refreshToken,
    refreshMaxAgeMs: session.refreshMaxAgeMs,
    user: toPublicUser(createdUser),
    verificationEmail
  };
};

export const loginUser = async (
  input: LoginInput,
  meta: SessionMeta
): Promise<AuthSessionResult> => {
  getJwtSettings();
  const prisma = getPrismaClient();

  const user = (await prisma.user.findUnique({
    where: { email: input.email },
    select: USER_PUBLIC_SELECT
  })) as UserRecordWithProfile | null;

  if (!user || !user.passwordHash) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password.');
  }

  if (user.status === 'BLOCKED') {
    throw new AppError(403, 'Your account has been blocked. Access denied.');
  }

  const session = await issueSessionTokens(user, meta);

  return {
    accessToken: session.accessToken,
    accessExpiresIn: session.accessExpiresIn,
    refreshToken: session.refreshToken,
    refreshMaxAgeMs: session.refreshMaxAgeMs,
    user: toPublicUser(user)
  };
};

export const refreshUserSession = async (
  rawRefreshToken: string | undefined,
  meta: SessionMeta
): Promise<AuthSessionResult> => {
  if (!rawRefreshToken) {
    throw new AppError(401, 'Refresh token is missing.');
  }

  const jwtCfg = getJwtSettings();
  const decoded = verifyRefreshToken(rawRefreshToken, jwtCfg.JWT_REFRESH_SECRET);
  const prisma = getPrismaClient();
  const tokenHash = hashToken(rawRefreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash }
  });

  if (!storedToken || storedToken.userId !== decoded.sub) {
    throw new AppError(401, 'Invalid refresh token.');
  }

  // Refresh replay detection: any reuse of an already rotated or revoked token
  // compromises the whole token family, so immediately revoke the entire family.
  if (storedToken.revokedAt !== null || storedToken.replacedByTokenId !== null) {
    await prisma.refreshToken.updateMany({
      where: {
        familyId: storedToken.familyId,
        revokedAt: null
      },
      data: {
        revokedAt: new Date()
      }
    });
    throw new AppError(401, 'Refresh token reuse detected. Session has been revoked.');
  }

  const now = new Date();
  if (storedToken.expiresAt <= now) {
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: now }
    });
    throw new AppError(401, 'Refresh token expired.');
  }

  const user = (await prisma.user.findUnique({
    where: { id: storedToken.userId },
    select: USER_PUBLIC_SELECT
  })) as UserRecordWithProfile | null;

  if (!user) {
    throw new AppError(401, 'User account no longer exists.');
  }

  if (user.status === 'BLOCKED') {
    await prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now }
    });
    throw new AppError(403, 'Your account has been blocked. Access denied.');
  }

  const nextTokenId = crypto.randomUUID();
  const refreshMaxAgeMs = parseDurationToMs(jwtCfg.refreshExpiresIn, DEFAULT_REFRESH_TTL_MS);
  const nextExpiresAt = new Date(Date.now() + refreshMaxAgeMs);

  const nextAccessToken = signAccessToken(
    { sub: user.id, email: user.email, role: user.role },
    jwtCfg.JWT_ACCESS_SECRET,
    jwtCfg.accessExpiresIn
  );

  const nextRefreshToken = signRefreshToken(
    { sub: user.id, jti: nextTokenId, familyId: storedToken.familyId },
    jwtCfg.JWT_REFRESH_SECRET,
    jwtCfg.refreshExpiresIn
  );

  await prisma.$transaction([
    prisma.refreshToken.create({
      data: {
        id: nextTokenId,
        userId: user.id,
        familyId: storedToken.familyId,
        tokenHash: hashToken(nextRefreshToken),
        expiresAt: nextExpiresAt,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null
      }
    }),
    prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        revokedAt: now,
        replacedByTokenId: nextTokenId
      }
    })
  ]);

  return {
    accessToken: nextAccessToken,
    accessExpiresIn: jwtCfg.accessExpiresIn,
    refreshToken: nextRefreshToken,
    refreshMaxAgeMs,
    user: toPublicUser(user)
  };
};

export const logoutUser = async (rawRefreshToken: string | undefined): Promise<void> => {
  if (!rawRefreshToken) {
    return;
  }

  const prisma = getPrismaClient();
  const tokenHash = hashToken(rawRefreshToken);

  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: { id: true, familyId: true }
  });

  if (!existing) {
    return;
  }

  await prisma.refreshToken.updateMany({
    where: {
      familyId: existing.familyId,
      revokedAt: null
    },
    data: {
      revokedAt: new Date()
    }
  });
};

export const logoutAllSessions = async (userId: string): Promise<void> => {
  const prisma = getPrismaClient();
  await prisma.refreshToken.updateMany({
    where: {
      userId,
      revokedAt: null
    },
    data: {
      revokedAt: new Date()
    }
  });
};

export const getCurrentUserProfile = async (userId: string): Promise<IPublicUser> => {
  const prisma = getPrismaClient();
  const user = (await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT
  })) as UserRecordWithProfile | null;

  if (!user) {
    throw new AppError(404, 'User not found.');
  }

  return toPublicUser(user);
};

export const verifyEmailToken = async (rawToken: string): Promise<IPublicUser> => {
  const prisma = getPrismaClient();
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash }
  });

  if (!record) {
    throw new AppError(400, 'Invalid verification token.');
  }

  if (record.usedAt !== null) {
    throw new AppError(400, 'Verification link has already been used.');
  }

  if (record.expiresAt <= now) {
    throw new AppError(400, 'Verification link has expired. Please request a new one.');
  }

  const [, updatedUser] = await prisma.$transaction([
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: now }
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: now },
      select: USER_PUBLIC_SELECT
    })
  ]);

  return toPublicUser(updatedUser as UserRecordWithProfile);
};

export const resendVerificationEmail = async (
  userId: string
): Promise<{ alreadyVerified: boolean; emailDelivery?: EmailDeliveryResult }> => {
  const prisma = getPrismaClient();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      emailVerifiedAt: true
    }
  });

  if (!user) {
    throw new AppError(404, 'User not found.');
  }

  if (user.emailVerifiedAt) {
    return { alreadyVerified: true };
  }

  await prisma.emailVerificationToken.updateMany({
    where: {
      userId: user.id,
      usedAt: null
    },
    data: {
      usedAt: new Date()
    }
  });

  const emailDelivery = await createAndSendVerificationEmail({
    id: user.id,
    email: user.email,
    fullName: user.fullName
  });

  return {
    alreadyVerified: false,
    emailDelivery
  };
};

export const startGoogleOAuth = (params: {
  role: PublicSignupRole;
  redirect?: string;
}): { authorizationUrl: string; oauthContext: OAuthContextCookie } => {
  let googleCfg: ReturnType<typeof requireGoogleConfig>;
  try {
    googleCfg = requireGoogleConfig();
  } catch {
    throw new AppError(
      503,
      'Google login is not configured yet. Configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.'
    );
  }

  const jwtCfg = getJwtSettings();
  const safeRedirect = sanitizeRedirectPath(params.redirect);
  const nonce = generateOpaqueToken(16);
  const { codeVerifier, codeChallenge } = createPkcePair();

  const state = signOAuthState(
    {
      nonce,
      role: params.role,
      redirect: safeRedirect
    },
    jwtCfg.JWT_ACCESS_SECRET
  );

  const authorizationUrl = googleOAuthProvider.buildGoogleAuthorizationUrl({
    clientId: googleCfg.GOOGLE_CLIENT_ID,
    callbackUrl: googleCfg.callbackUrl,
    state,
    codeChallenge
  });

  return {
    authorizationUrl,
    oauthContext: { nonce, codeVerifier }
  };
};

export type GoogleCallbackResult =
  | {
      intent: 'login';
      refreshToken: string;
      refreshMaxAgeMs: number;
      redirect: string;
      user: IPublicUser;
    }
  | {
      intent: 'verify_set_password';
      passwordSetupToken: string;
      redirect: string;
      user: IPublicUser;
    };

export const handleGoogleOAuthCallback = async (params: {
  code?: string;
  state?: string;
  rawOAuthContextCookie?: string;
  meta: SessionMeta;
}): Promise<GoogleCallbackResult> => {
  let googleCfg: ReturnType<typeof requireGoogleConfig>;
  try {
    googleCfg = requireGoogleConfig();
  } catch {
    throw new AppError(503, 'Google login is not configured.');
  }

  const jwtCfg = getJwtSettings();

  if (!params.code || !params.state || !params.rawOAuthContextCookie) {
    throw new AppError(400, 'Missing Google OAuth callback parameters or session context.');
  }

  let parsedContext: Partial<OAuthContextCookie>;
  try {
    parsedContext = JSON.parse(params.rawOAuthContextCookie) as Partial<OAuthContextCookie>;
  } catch {
    throw new AppError(400, 'Invalid Google OAuth session cookie.');
  }

  if (!parsedContext.nonce || !parsedContext.codeVerifier) {
    throw new AppError(400, 'Incomplete Google OAuth session context.');
  }

  const verifiedState = verifyOAuthState(params.state, jwtCfg.JWT_ACCESS_SECRET);
  if (!safeStringEqual(verifiedState.nonce, parsedContext.nonce)) {
    throw new AppError(400, 'Google OAuth state verification failed.');
  }

  const isVerifySetPasswordFlow = verifiedState.intent === 'verify_set_password';
  if (isVerifySetPasswordFlow) {
    if (
      parsedContext.intent !== 'verify_set_password' ||
      !verifiedState.expectedUserId ||
      !parsedContext.expectedUserId ||
      !safeStringEqual(verifiedState.expectedUserId, parsedContext.expectedUserId)
    ) {
      throw new AppError(403, 'Google re-authentication context did not match current session.');
    }
  }

  // Server-to-server code exchange and Google ID token verification:
  // never trust client-supplied email or role as proof of identity.
  const identity = await googleOAuthProvider.exchangeGoogleCodeAndVerifyIdentity({
    code: params.code,
    codeVerifier: parsedContext.codeVerifier,
    clientId: googleCfg.GOOGLE_CLIENT_ID,
    clientSecret: googleCfg.GOOGLE_CLIENT_SECRET,
    callbackUrl: googleCfg.callbackUrl
  });

  const prisma = getPrismaClient();

  const existingAccount = await prisma.authAccount.findUnique({
    where: {
      provider_providerAccountId: {
        provider: 'GOOGLE',
        providerAccountId: identity.sub
      }
    },
    include: {
      user: {
        select: USER_PUBLIC_SELECT
      }
    }
  });

  if (isVerifySetPasswordFlow) {
    const targetUser = existingAccount?.user as UserRecordWithProfile | undefined;
    if (!targetUser || existingAccount?.userId !== verifiedState.expectedUserId) {
      throw new AppError(
        403,
        'Re-authenticated Google account does not match your signed-in account.'
      );
    }

    if (targetUser.status === 'BLOCKED') {
      throw new AppError(403, 'Your account has been blocked. Access denied.');
    }

    if (targetUser.passwordHash) {
      throw new AppError(409, 'A password is already configured on this account.');
    }

    const jti = generateOpaqueToken(16);
    const grantHash = hashToken(`pwd_grant:${jti}`);
    const expiresAt = new Date(Date.now() + PASSWORD_SETUP_CHALLENGE_TTL_MS);

    await prisma.$transaction([
      prisma.emailVerificationToken.create({
        data: {
          userId: targetUser.id,
          tokenHash: grantHash,
          expiresAt
        }
      }),
      prisma.auditLog.create({
        data: {
          actorId: targetUser.id,
          action: 'USER_PASSWORD_IDENTITY_VERIFIED',
          resourceType: 'User',
          resourceId: targetUser.id,
          metadata: { method: 'GOOGLE' }
        }
      })
    ]);

    const passwordSetupToken = signPasswordSetupToken(
      { sub: targetUser.id, jti },
      jwtCfg.JWT_ACCESS_SECRET
    );

    return {
      intent: 'verify_set_password',
      passwordSetupToken,
      redirect: sanitizeRedirectPath(verifiedState.redirect),
      user: toPublicUser(targetUser)
    };
  }

  let resolvedUser: UserRecordWithProfile;

  if (existingAccount?.user) {
    // Existing linked Google account: preserve existing user & role.
    resolvedUser = existingAccount.user as UserRecordWithProfile;
  } else {
    const existingUserByEmail = (await prisma.user.findUnique({
      where: { email: identity.email },
      select: USER_PUBLIC_SELECT
    })) as UserRecordWithProfile | null;

    if (existingUserByEmail) {
      if (existingUserByEmail.status === 'BLOCKED') {
        throw new AppError(403, 'Your account has been blocked. Access denied.');
      }

      // Deliberate account linking: Google verified email ownership, so link the
      // Google account while strictly preserving the existing user's role.
      const [, updatedUser] = await prisma.$transaction([
        prisma.authAccount.create({
          data: {
            userId: existingUserByEmail.id,
            provider: 'GOOGLE',
            providerAccountId: identity.sub
          }
        }),
        prisma.user.update({
          where: { id: existingUserByEmail.id },
          data: {
            emailVerifiedAt: existingUserByEmail.emailVerifiedAt ?? new Date(),
            avatarUrl: existingUserByEmail.avatarUrl ?? identity.avatarUrl
          },
          select: USER_PUBLIC_SELECT
        })
      ]);

      resolvedUser = updatedUser as UserRecordWithProfile;
    } else {
      // Brand new user: only CREATOR or STUDIO_OWNER permitted via verified OAuth state.
      const now = new Date();
      resolvedUser = (await prisma.user.create({
        data: {
          fullName: identity.fullName,
          email: identity.email,
          avatarUrl: identity.avatarUrl,
          passwordHash: null,
          role: verifiedState.role,
          status: 'ACTIVE',
          emailVerifiedAt: now,
          authAccounts: {
            create: {
              provider: 'GOOGLE',
              providerAccountId: identity.sub
            }
          },
          ...(verifiedState.role === 'STUDIO_OWNER'
            ? {
                ownerProfile: {
                  create: {
                    businessName: `${identity.fullName}'s Studio`,
                    businessAddress: 'Dhaka, Bangladesh (Pending)',
                    verificationStatus: 'PENDING'
                  }
                }
              }
            : {})
        },
        select: USER_PUBLIC_SELECT
      })) as UserRecordWithProfile;

      void sendGoogleWelcomeEmail({
        to: resolvedUser.email,
        fullName: resolvedUser.fullName
      }).catch(() => undefined);
    }
  }

  if (resolvedUser.status === 'BLOCKED') {
    throw new AppError(403, 'Your account has been blocked. Access denied.');
  }

  const session = await issueSessionTokens(resolvedUser, params.meta);

  return {
    intent: 'login',
    refreshToken: session.refreshToken,
    refreshMaxAgeMs: session.refreshMaxAgeMs,
    redirect: sanitizeRedirectPath(verifiedState.redirect),
    user: toPublicUser(resolvedUser)
  };
};

export type VerifyPasswordIdentityResult =
  | {
      method: 'GOOGLE';
      authorizationUrl: string;
      oauthContext: OAuthContextCookie;
    }
  | {
      method: 'EMAIL_REQUEST';
      sent: true;
      expiresInSeconds: number;
    }
  | {
      method: 'EMAIL_VERIFY';
      verified: true;
      verificationToken: string;
      expiresAt: string;
    };

export const verifyPasswordSetupIdentity = async (
  userId: string,
  input: VerifyPasswordIdentityInput
): Promise<VerifyPasswordIdentityResult> => {
  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();

  const user = (await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT
  })) as UserRecordWithProfile | null;

  if (!user) {
    throw new AppError(404, 'User account not found.');
  }

  if (user.status === 'BLOCKED') {
    throw new AppError(403, 'Your account has been blocked. Access denied.');
  }

  if (user.passwordHash) {
    throw new AppError(
      409,
      'A password is already configured on this account. Use Change Password instead.'
    );
  }

  if (input.method === 'GOOGLE') {
    const hasGoogle = (user.authAccounts ?? []).some((account) => account.provider === 'GOOGLE');
    if (!hasGoogle) {
      throw new AppError(400, 'Google sign-in is not connected to this account.');
    }

    let googleCfg: ReturnType<typeof requireGoogleConfig>;
    try {
      googleCfg = requireGoogleConfig();
    } catch {
      throw new AppError(503, 'Google re-authentication is not configured.');
    }

    const nonce = generateOpaqueToken(16);
    const { codeVerifier, codeChallenge } = createPkcePair();
    const role: PublicSignupRole = user.role === 'STUDIO_OWNER' ? 'STUDIO_OWNER' : 'CREATOR';

    const state = signOAuthState(
      {
        nonce,
        role,
        redirect: '/dashboard/profile?tab=security',
        intent: 'verify_set_password',
        expectedUserId: user.id
      },
      jwtCfg.JWT_ACCESS_SECRET
    );

    const authorizationUrl = googleOAuthProvider.buildGoogleAuthorizationUrl({
      clientId: googleCfg.GOOGLE_CLIENT_ID,
      callbackUrl: googleCfg.callbackUrl,
      state,
      codeChallenge,
      loginHint: user.email
    });

    return {
      method: 'GOOGLE',
      authorizationUrl,
      oauthContext: {
        nonce,
        codeVerifier,
        intent: 'verify_set_password',
        expectedUserId: user.id
      }
    };
  }

  if (input.method === 'EMAIL_REQUEST') {
    if (!isEmailConfigured()) {
      throw new AppError(
        503,
        'Email verification service is not configured. Please use Google re-authentication.'
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashToken(`pwd_otp:${user.id}:${code}`);
    const expiresAt = new Date(Date.now() + PASSWORD_SETUP_CHALLENGE_TTL_MS);

    await prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: otpHash,
        expiresAt
      }
    });

    const delivery = await sendPasswordSetupVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      code
    });

    if (!delivery.sent) {
      throw new AppError(
        503,
        'Unable to send verification code right now. Please try Google re-authentication.'
      );
    }

    return {
      method: 'EMAIL_REQUEST',
      sent: true,
      expiresInSeconds: PASSWORD_SETUP_CHALLENGE_TTL_SECONDS
    };
  }

  const now = new Date();
  const otpHash = hashToken(`pwd_otp:${user.id}:${input.code}`);
  const consumed = await prisma.emailVerificationToken.updateMany({
    where: {
      userId: user.id,
      tokenHash: otpHash,
      usedAt: null,
      expiresAt: { gt: now }
    },
    data: {
      usedAt: now
    }
  });

  if (consumed.count !== 1) {
    throw new AppError(400, 'Invalid or expired verification code.');
  }

  const jti = generateOpaqueToken(16);
  const grantHash = hashToken(`pwd_grant:${jti}`);
  const expiresAt = new Date(Date.now() + PASSWORD_SETUP_CHALLENGE_TTL_MS);

  await prisma.$transaction([
    prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: grantHash,
        expiresAt
      }
    }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_PASSWORD_IDENTITY_VERIFIED',
        resourceType: 'User',
        resourceId: user.id,
        metadata: { method: 'EMAIL_OTP' }
      }
    })
  ]);

  const verificationToken = signPasswordSetupToken({ sub: user.id, jti }, jwtCfg.JWT_ACCESS_SECRET);

  return {
    method: 'EMAIL_VERIFY',
    verified: true,
    verificationToken,
    expiresAt: expiresAt.toISOString()
  };
};

export const getPasswordSetupChallengeStatus = async (
  userId: string,
  rawToken?: string
): Promise<{ verified: boolean; expiresAt: string | null }> => {
  if (!rawToken) {
    return { verified: false, expiresAt: null };
  }

  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();

  let decoded;
  try {
    decoded = verifyPasswordSetupToken(rawToken, jwtCfg.JWT_ACCESS_SECRET);
  } catch {
    return { verified: false, expiresAt: null };
  }

  if (decoded.sub !== userId) {
    return { verified: false, expiresAt: null };
  }

  const record = await prisma.emailVerificationToken.findUnique({
    where: {
      tokenHash: hashToken(`pwd_grant:${decoded.jti}`)
    },
    select: {
      userId: true,
      usedAt: true,
      expiresAt: true
    }
  });

  if (
    !record ||
    record.userId !== userId ||
    record.usedAt !== null ||
    record.expiresAt <= new Date()
  ) {
    return { verified: false, expiresAt: null };
  }

  return {
    verified: true,
    expiresAt: record.expiresAt.toISOString()
  };
};

export const setUserInitialPassword = async (
  userId: string,
  input: SetPasswordInput,
  challengeToken: string | undefined,
  meta: SessionMeta
): Promise<AuthSessionResult> => {
  if (!challengeToken) {
    throw new AppError(403, 'Fresh identity verification is required before setting a password.');
  }

  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();
  const decoded = verifyPasswordSetupToken(challengeToken, jwtCfg.JWT_ACCESS_SECRET);

  if (decoded.sub !== userId) {
    throw new AppError(403, 'Identity verification challenge does not match this account.');
  }

  const user = (await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT
  })) as UserRecordWithProfile | null;

  if (!user) {
    throw new AppError(404, 'User account not found.');
  }

  if (user.status === 'BLOCKED') {
    throw new AppError(403, 'Your account has been blocked. Access denied.');
  }

  if (user.passwordHash) {
    throw new AppError(
      409,
      'A password is already configured on this account. Use Change Password instead.'
    );
  }

  const nextPasswordHash = await bcrypt.hash(input.newPassword, jwtCfg.bcryptSaltRounds);
  const now = new Date();
  const grantHash = hashToken(`pwd_grant:${decoded.jti}`);

  const updatedUser = (await prisma.$transaction(async (tx) => {
    const claimed = await tx.emailVerificationToken.updateMany({
      where: {
        userId: user.id,
        tokenHash: grantHash,
        usedAt: null,
        expiresAt: { gt: now }
      },
      data: {
        usedAt: now
      }
    });

    if (claimed.count !== 1) {
      throw new AppError(
        403,
        'Identity verification challenge is invalid, expired, or has already been used.'
      );
    }

    const updatedCount = await tx.user.updateMany({
      where: {
        id: user.id,
        passwordHash: null
      },
      data: {
        passwordHash: nextPasswordHash
      }
    });

    if (updatedCount.count !== 1) {
      throw new AppError(409, 'A password is already configured on this account.');
    }

    await tx.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now }
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_PASSWORD_SET',
        resourceType: 'User',
        resourceId: user.id,
        metadata: { sessionsRevoked: true }
      }
    });

    return tx.user.findUnique({
      where: { id: user.id },
      select: USER_PUBLIC_SELECT
    });
  })) as UserRecordWithProfile | null;

  if (!updatedUser) {
    throw new AppError(404, 'User account not found.');
  }

  const session = await issueSessionTokens(updatedUser, meta);

  void sendPasswordSetConfirmationEmail({
    to: updatedUser.email,
    fullName: updatedUser.fullName
  }).catch(() => undefined);

  return {
    accessToken: session.accessToken,
    accessExpiresIn: session.accessExpiresIn,
    refreshToken: session.refreshToken,
    refreshMaxAgeMs: session.refreshMaxAgeMs,
    user: toPublicUser(updatedUser)
  };
};

export const changeUserPassword = async (
  userId: string,
  input: ChangePasswordInput,
  meta: SessionMeta
): Promise<AuthSessionResult> => {
  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();

  const user = (await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT
  })) as UserRecordWithProfile | null;

  if (!user) {
    throw new AppError(404, 'User account not found.');
  }

  if (user.status === 'BLOCKED') {
    throw new AppError(403, 'Your account has been blocked. Access denied.');
  }

  if (!user.passwordHash) {
    throw new AppError(
      400,
      'No password is configured for this account yet. Verify your identity and use Set Password instead.'
    );
  }

  if (!input.currentPassword) {
    throw new AppError(400, 'Current password is required.');
  }

  const isCurrentValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError(401, 'Current password is incorrect.');
  }

  const isSamePassword = await bcrypt.compare(input.newPassword, user.passwordHash);
  if (isSamePassword) {
    throw new AppError(400, 'New password must be different from your current password.');
  }

  const nextPasswordHash = await bcrypt.hash(input.newPassword, jwtCfg.bcryptSaltRounds);
  const now = new Date();

  const [updatedUser] = await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextPasswordHash },
      select: USER_PUBLIC_SELECT
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now }
    }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_PASSWORD_CHANGED',
        resourceType: 'User',
        resourceId: user.id,
        metadata: { sessionsRevoked: true }
      }
    })
  ]);

  const resolved = updatedUser as UserRecordWithProfile;
  const session = await issueSessionTokens(resolved, meta);

  void sendPasswordChangedNotificationEmail({
    to: resolved.email,
    fullName: resolved.fullName
  }).catch(() => undefined);

  return {
    accessToken: session.accessToken,
    accessExpiresIn: session.accessExpiresIn,
    refreshToken: session.refreshToken,
    refreshMaxAgeMs: session.refreshMaxAgeMs,
    user: toPublicUser(resolved)
  };
};

export const requestPasswordReset = async (
  email: string
): Promise<{ accepted: true; emailSent: boolean }> => {
  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();

  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: {
      id: true,
      email: true,
      fullName: true,
      passwordHash: true,
      status: true
    }
  });

  if (!user || user.status === 'BLOCKED') {
    return { accepted: true, emailSent: false };
  }

  const resetToken = signPasswordResetToken(
    {
      sub: user.id,
      fp: createPasswordFingerprint(user.passwordHash)
    },
    jwtCfg.JWT_ACCESS_SECRET
  );

  const resetUrl = `${config.app.clientUrl}/forgot-password?token=${encodeURIComponent(resetToken)}`;

  try {
    const delivery = await sendPasswordResetEmail({
      to: user.email,
      fullName: user.fullName,
      resetUrl
    });
    return { accepted: true, emailSent: Boolean(delivery.sent) };
  } catch (error: unknown) {
    logger.warn(
      `Failed to send password reset email: ${error instanceof Error ? error.message : 'unknown error'}`
    );
    return { accepted: true, emailSent: false };
  }
};

export const resetPasswordWithToken = async (input: ResetPasswordInput): Promise<void> => {
  const jwtCfg = getJwtSettings();
  const prisma = getPrismaClient();
  const decoded = verifyPasswordResetToken(input.token, jwtCfg.JWT_ACCESS_SECRET);

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: {
      id: true,
      email: true,
      fullName: true,
      passwordHash: true,
      status: true
    }
  });

  if (!user) {
    throw new AppError(400, 'Invalid password reset token.');
  }

  if (user.status === 'BLOCKED') {
    throw new AppError(403, 'Your account has been blocked. Access denied.');
  }

  const currentFingerprint = createPasswordFingerprint(user.passwordHash);
  if (!safeStringEqual(decoded.fp, currentFingerprint)) {
    throw new AppError(400, 'This password reset link has already been used.');
  }

  const nextPasswordHash = await bcrypt.hash(input.newPassword, jwtCfg.bcryptSaltRounds);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextPasswordHash }
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now }
    }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_PASSWORD_RESET',
        resourceType: 'User',
        resourceId: user.id,
        metadata: { sessionsRevoked: true }
      }
    })
  ]);

  void sendPasswordChangedNotificationEmail({
    to: user.email,
    fullName: user.fullName
  }).catch(() => undefined);
};
