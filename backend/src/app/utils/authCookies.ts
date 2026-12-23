import type { CookieOptions, RequestHandler, Response } from 'express';

import config from '../config';
import {
  API_PREFIX,
  AUTH_COOKIES,
  OAUTH_STATE_TTL_SECONDS,
  PASSWORD_SETUP_CHALLENGE_TTL_MS
} from '../constants';
import AppError from '../errors/AppError';

const isProduction = (): boolean => config.app.nodeEnv === 'production';

const isCrossOriginHttps = (): boolean => {
  if (!isProduction()) {
    return false;
  }
  try {
    const clientUrl = new URL(config.app.clientUrl);
    const apiUrl = new URL(config.app.baseUrl);
    return (
      clientUrl.protocol === 'https:' &&
      apiUrl.protocol === 'https:' &&
      clientUrl.hostname !== apiUrl.hostname
    );
  } catch {
    return false;
  }
};

const baseCookieOptions = (): CookieOptions => {
  const crossSite = isCrossOriginHttps();
  return {
    sameSite: crossSite ? 'none' : 'lax',
    secure: isProduction() || crossSite
  };
};

/**
 * Verifies Origin / Referer on cookie-authenticated POST endpoints (refresh/logout)
 * to defend against cross-site request forgery when browser origin headers are present.
 */
export const verifyCookieRequestOrigin: RequestHandler = (req, _res, next) => {
  if (config.app.corsOrigins.includes('*')) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  let requestOrigin: string | null = null;
  if (originHeader) {
    requestOrigin = originHeader;
  } else if (refererHeader) {
    try {
      requestOrigin = new URL(refererHeader).origin;
    } catch {
      next(new AppError(403, 'Forbidden: malformed request referer.'));
      return;
    }
  }

  if (requestOrigin) {
    const allowed = new Set([...config.app.corsOrigins, config.app.clientUrl, config.app.baseUrl]);
    if (!allowed.has(requestOrigin)) {
      next(new AppError(403, 'Forbidden: request origin is not permitted.'));
      return;
    }
  }

  next();
};

export const setAuthCookies = (
  res: Response,
  refreshToken: string,
  refreshMaxAgeMs: number
): void => {
  res.cookie(AUTH_COOKIES.REFRESH_TOKEN, refreshToken, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${API_PREFIX}/auth`,
    maxAge: refreshMaxAgeMs
  });

  // Non-secret UX flag used only by frontend edge middleware for route redirection;
  // backend API authorization always requires a valid Bearer JWT + live DB check.
  res.cookie(AUTH_COOKIES.SESSION_FLAG, '1', {
    ...baseCookieOptions(),
    httpOnly: false,
    path: '/',
    maxAge: refreshMaxAgeMs
  });
};

export const clearAuthCookies = (res: Response): void => {
  res.clearCookie(AUTH_COOKIES.REFRESH_TOKEN, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${API_PREFIX}/auth`
  });

  res.clearCookie(AUTH_COOKIES.SESSION_FLAG, {
    ...baseCookieOptions(),
    httpOnly: false,
    path: '/'
  });
};

export interface OAuthContextCookie {
  nonce: string;
  codeVerifier: string;
  intent?: 'login' | 'verify_set_password';
  expectedUserId?: string;
}

export const setOAuthContextCookie = (res: Response, context: OAuthContextCookie): void => {
  res.cookie(AUTH_COOKIES.OAUTH_CONTEXT, JSON.stringify(context), {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${API_PREFIX}/auth/google`,
    maxAge: OAUTH_STATE_TTL_SECONDS * 1000
  });
};

export const clearOAuthContextCookie = (res: Response): void => {
  res.clearCookie(AUTH_COOKIES.OAUTH_CONTEXT, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${API_PREFIX}/auth/google`
  });
};

export const setPasswordSetupCookie = (res: Response, token: string): void => {
  res.cookie(AUTH_COOKIES.PASSWORD_SETUP, token, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${API_PREFIX}/auth/password`,
    maxAge: PASSWORD_SETUP_CHALLENGE_TTL_MS
  });
};

export const clearPasswordSetupCookie = (res: Response): void => {
  res.clearCookie(AUTH_COOKIES.PASSWORD_SETUP, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: `${API_PREFIX}/auth/password`
  });
};
