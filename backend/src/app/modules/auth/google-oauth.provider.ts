import AppError from '../../errors/AppError';

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  avatarUrl: string | null;
}

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenInfoResponse {
  sub?: string;
  aud?: string;
  iss?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  error_description?: string;
}

const VALID_GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

export const buildGoogleAuthorizationUrl = (params: {
  clientId: string;
  callbackUrl: string;
  state: string;
  codeChallenge: string;
  loginHint?: string;
}): string => {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.callbackUrl);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('prompt', 'select_account');
  if (params.loginHint) {
    url.searchParams.set('login_hint', params.loginHint);
  }
  return url.toString();
};

export const exchangeGoogleCodeAndVerifyIdentity = async (params: {
  code: string;
  codeVerifier: string;
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
}): Promise<VerifiedGoogleIdentity> => {
  const tokenBody = new URLSearchParams({
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.callbackUrl,
    grant_type: 'authorization_code',
    code_verifier: params.codeVerifier
  });

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenBody.toString()
  });

  const tokenJson = (await tokenRes.json().catch(() => ({}))) as GoogleTokenResponse;
  if (!tokenRes.ok || !tokenJson.id_token) {
    throw new AppError(401, 'Failed to exchange Google authorization code.');
  }

  const verifyUrl = new URL('https://oauth2.googleapis.com/tokeninfo');
  verifyUrl.searchParams.set('id_token', tokenJson.id_token);

  const infoRes = await fetch(verifyUrl.toString(), { method: 'GET' });
  const infoJson = (await infoRes.json().catch(() => ({}))) as GoogleTokenInfoResponse;

  if (!infoRes.ok || !infoJson.sub || !infoJson.email) {
    throw new AppError(401, 'Failed to verify Google identity token.');
  }

  if (infoJson.aud !== params.clientId) {
    throw new AppError(401, 'Google identity token audience mismatch.');
  }

  if (!infoJson.iss || !VALID_GOOGLE_ISSUERS.has(infoJson.iss)) {
    throw new AppError(401, 'Google identity token issuer is invalid.');
  }

  const emailVerified = infoJson.email_verified === true || infoJson.email_verified === 'true';
  if (!emailVerified) {
    throw new AppError(403, 'Google account email must be verified before signing in.');
  }

  const normalizedEmail = infoJson.email.trim().toLowerCase();
  const fallbackName = normalizedEmail.split('@')[0] || 'Lensora User';

  return {
    sub: infoJson.sub,
    email: normalizedEmail,
    emailVerified: true,
    fullName: infoJson.name?.trim() || fallbackName,
    avatarUrl: infoJson.picture ?? null
  };
};

export const googleOAuthProvider = {
  buildGoogleAuthorizationUrl,
  exchangeGoogleCodeAndVerifyIdentity
};
