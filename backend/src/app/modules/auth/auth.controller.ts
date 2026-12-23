import type { Request, Response } from 'express';

import config from '../../config';
import { AUTH_COOKIES } from '../../constants';
import AppError from '../../errors/AppError';
import type { PublicSignupRole } from '../../interfaces/auth.interface';
import {
  clearAuthCookies,
  clearOAuthContextCookie,
  setAuthCookies,
  setOAuthContextCookie
} from '../../utils/authCookies';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  changeUserPassword,
  getCurrentUserProfile,
  handleGoogleOAuthCallback,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshUserSession,
  registerUser,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  startGoogleOAuth,
  verifyEmailToken
} from './auth.service';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput
} from './auth.validation';

const extractSessionMeta = (req: Request) => ({
  userAgent: req.get('user-agent'),
  ipAddress: req.ip
});

export const register = catchAsync(async (req: Request, res: Response) => {
  const result = await registerUser(req.body as RegisterInput, extractSessionMeta(req));

  setAuthCookies(res, result.refreshToken, result.refreshMaxAgeMs);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Account registered successfully. Check your email for a verification link.',
    data: {
      accessToken: result.accessToken,
      expiresIn: result.accessExpiresIn,
      user: result.user,
      verificationEmailSent: Boolean(result.verificationEmail?.sent)
    }
  });
});

export const login = catchAsync(async (req: Request, res: Response) => {
  const result = await loginUser(req.body as LoginInput, extractSessionMeta(req));

  setAuthCookies(res, result.refreshToken, result.refreshMaxAgeMs);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Logged in successfully.',
    data: {
      accessToken: result.accessToken,
      expiresIn: result.accessExpiresIn,
      user: result.user
    }
  });
});

export const refresh = catchAsync(async (req: Request, res: Response) => {
  const rawRefreshToken = req.cookies?.[AUTH_COOKIES.REFRESH_TOKEN] as string | undefined;

  try {
    const result = await refreshUserSession(rawRefreshToken, extractSessionMeta(req));
    setAuthCookies(res, result.refreshToken, result.refreshMaxAgeMs);

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Session refreshed successfully.',
      data: {
        accessToken: result.accessToken,
        expiresIn: result.accessExpiresIn,
        user: result.user
      }
    });
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
});

export const logout = catchAsync(async (req: Request, res: Response) => {
  const rawRefreshToken = req.cookies?.[AUTH_COOKIES.REFRESH_TOKEN] as string | undefined;

  await logoutUser(rawRefreshToken);
  clearAuthCookies(res);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Logged out successfully.',
    data: null
  });
});

export const logoutAll = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  await logoutAllSessions(req.user.userId);
  clearAuthCookies(res);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'All active sessions have been revoked.',
    data: null
  });
});

export const getMe = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await getCurrentUserProfile(req.user.userId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Authenticated user retrieved successfully.',
    data: user
  });
});

export const verifyEmail = catchAsync(async (req: Request, res: Response) => {
  const token =
    typeof req.body?.token === 'string'
      ? req.body.token
      : typeof req.query?.token === 'string'
        ? req.query.token
        : '';

  const user = await verifyEmailToken(token);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Email address verified successfully.',
    data: user
  });
});

export const resendVerification = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const result = await resendVerificationEmail(req.user.userId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.alreadyVerified
      ? 'Email address is already verified.'
      : 'Verification email processed.',
    data: {
      alreadyVerified: result.alreadyVerified,
      verificationEmailSent: Boolean(result.emailDelivery?.sent)
    }
  });
});

export const googleAuthStart = catchAsync(async (req: Request, res: Response) => {
  const role = req.query.role === 'STUDIO_OWNER' ? ('STUDIO_OWNER' as PublicSignupRole) : 'CREATOR';
  const redirect = typeof req.query.redirect === 'string' ? req.query.redirect : undefined;

  const { authorizationUrl, oauthContext } = startGoogleOAuth({ role, redirect });

  setOAuthContextCookie(res, oauthContext);
  res.redirect(302, authorizationUrl);
});

export const googleAuthCallback = catchAsync(async (req: Request, res: Response) => {
  const rawOAuthContext = req.cookies?.[AUTH_COOKIES.OAUTH_CONTEXT] as string | undefined;
  clearOAuthContextCookie(res);

  if (typeof req.query.error === 'string' && req.query.error.length > 0) {
    res.redirect(
      302,
      `${config.app.clientUrl}/login?error=${encodeURIComponent('google_auth_cancelled')}`
    );
    return;
  }

  try {
    const result = await handleGoogleOAuthCallback({
      code: typeof req.query.code === 'string' ? req.query.code : undefined,
      state: typeof req.query.state === 'string' ? req.query.state : undefined,
      rawOAuthContextCookie: rawOAuthContext,
      meta: extractSessionMeta(req)
    });

    setAuthCookies(res, result.refreshToken, result.refreshMaxAgeMs);
    res.redirect(
      302,
      `${config.app.clientUrl}/auth/callback?redirect=${encodeURIComponent(result.redirect)}`
    );
  } catch (error: unknown) {
    clearAuthCookies(res);
    let errorCode = 'google_auth_failed';
    if (error instanceof AppError) {
      if (error.statusCode === 403 && /blocked/i.test(error.message)) {
        errorCode = 'account_blocked';
      } else if (error.statusCode === 403) {
        errorCode = 'google_email_unverified';
      } else if (error.statusCode === 503) {
        errorCode = 'google_not_configured';
      }
    }
    res.redirect(302, `${config.app.clientUrl}/login?error=${encodeURIComponent(errorCode)}`);
  }
});

export const changePassword = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.');
  }

  const result = await changeUserPassword(
    req.user.userId,
    req.body as ChangePasswordInput,
    extractSessionMeta(req)
  );

  setAuthCookies(res, result.refreshToken, result.refreshMaxAgeMs);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Password updated and other sessions revoked.',
    data: {
      accessToken: result.accessToken,
      expiresIn: result.accessExpiresIn,
      user: result.user
    }
  });
});

export const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  const { email } = req.body as ForgotPasswordInput;
  const result = await requestPasswordReset(email);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'If an account matches that email, a password reset link has been sent.',
    data: result
  });
});

export const resetPassword = catchAsync(async (req: Request, res: Response) => {
  await resetPasswordWithToken(req.body as ResetPasswordInput);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Password reset successfully. Please sign in with your new password.',
    data: null
  });
});
