import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import config from '../../config';
import { verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import {
  getMe,
  googleAuthCallback,
  googleAuthStart,
  login,
  logout,
  logoutAll,
  refresh,
  register,
  resendVerification,
  verifyEmail
} from './auth.controller';
import {
  googleStartQuerySchema,
  loginSchema,
  registerSchema,
  verifyEmailBodySchema,
  verifyEmailQuerySchema
} from './auth.validation';

const authRouter = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: () => config.app.nodeEnv === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.'
  }
});

authRouter.post('/register', authRateLimiter, validateRequest(registerSchema), register);
authRouter.post('/login', authRateLimiter, validateRequest(loginSchema), login);
authRouter.post('/refresh', authRateLimiter, refresh);
authRouter.post('/logout', logout);
authRouter.post('/logout-all', verifyAuth, logoutAll);
authRouter.get('/me', verifyAuth, getMe);

authRouter.post('/verify-email', validateRequest(verifyEmailBodySchema), verifyEmail);
authRouter.get('/verify-email', validateRequest(verifyEmailQuerySchema), verifyEmail);
authRouter.post('/resend-verification', authRateLimiter, verifyAuth, resendVerification);

authRouter.get('/google', validateRequest(googleStartQuerySchema), googleAuthStart);
authRouter.get('/google/callback', googleAuthCallback);

export default authRouter;
