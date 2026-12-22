import type { CookieOptions, Response } from 'express';

import config from '../config';
import { API_PREFIX, AUTH_COOKIES, OAUTH_STATE_TTL_SECONDS } from '../constants';

const isProduction = (): boolean => config.app.nodeEnv === 'production';

const baseCookieOptions = (): CookieOptions => ({
  sameSite: 'lax',
  secure: isProduction()
});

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
