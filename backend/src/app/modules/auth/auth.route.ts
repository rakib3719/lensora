import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import config from '../../config';
import { verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { verifyCookieRequestOrigin } from '../../utils/authCookies';
import {
  changePassword,
  forgotPassword,
  getDemoAccounts,
  getMe,
  getPasswordChallengeStatus,
  googleAuthCallback,
  googleAuthStart,
  login,
  logout,
  logoutAll,
  refresh,
  register,
  resendVerification,
  resetPassword,
  setPassword,
  verifyEmail,
  verifyPasswordIdentity
} from './auth.controller';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleStartQuerySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  setPasswordSchema,
  verifyEmailBodySchema,
  verifyEmailQuerySchema,
  verifyPasswordIdentitySchema
} from './auth.validation';

const authRouter = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true,
  skip: () => config.app.nodeEnv === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many failed login attempts. Please wait 15 minutes and try again.'
  }
});

const authActionRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => config.app.nodeEnv === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.'
  }
});

const refreshRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  skip: () => config.app.nodeEnv === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many session refresh requests. Please try again shortly.'
  }
});

authRouter.post('/register', authActionRateLimiter, validateRequest(registerSchema), register);
authRouter.post('/login', loginRateLimiter, validateRequest(loginSchema), login);
authRouter.post('/refresh', refreshRateLimiter, verifyCookieRequestOrigin, refresh);
authRouter.post('/logout', verifyCookieRequestOrigin, logout);
authRouter.post('/logout-all', verifyAuth, logoutAll);
authRouter.get('/me', verifyAuth, getMe);

authRouter.post(
  '/change-password',
  authActionRateLimiter,
  verifyCookieRequestOrigin,
  verifyAuth,
  validateRequest(changePasswordSchema),
  changePassword
);
authRouter.patch(
  '/password/change',
  authActionRateLimiter,
  verifyCookieRequestOrigin,
  verifyAuth,
  validateRequest(changePasswordSchema),
  changePassword
);
authRouter.post(
  '/password/verify',
  authActionRateLimiter,
  verifyCookieRequestOrigin,
  verifyAuth,
  validateRequest(verifyPasswordIdentitySchema),
  verifyPasswordIdentity
);
authRouter.get('/password/challenge', verifyAuth, getPasswordChallengeStatus);
authRouter.post(
  '/password/set',
  authActionRateLimiter,
  verifyCookieRequestOrigin,
  verifyAuth,
  validateRequest(setPasswordSchema),
  setPassword
);
authRouter.post(
  '/forgot-password',
  authActionRateLimiter,
  validateRequest(forgotPasswordSchema),
  forgotPassword
);
authRouter.post(
  '/reset-password',
  authActionRateLimiter,
  validateRequest(resetPasswordSchema),
  resetPassword
);

authRouter.post('/verify-email', validateRequest(verifyEmailBodySchema), verifyEmail);
authRouter.get('/verify-email', validateRequest(verifyEmailQuerySchema), verifyEmail);
authRouter.post('/resend-verification', authActionRateLimiter, verifyAuth, resendVerification);

authRouter.get('/google', validateRequest(googleStartQuerySchema), googleAuthStart);
authRouter.get('/google/callback', googleAuthCallback);
authRouter.get('/demo-accounts', getDemoAccounts);

export default authRouter;
