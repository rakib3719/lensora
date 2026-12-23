import type { AuthUser } from '@/types/auth';

const ROLE_DASHBOARD_PREFIXES: Record<AuthUser['role'], string[]> = {
  ADMIN: [
    '/dashboard/users',
    '/dashboard/admin',
    '/dashboard/bookings',
    '/dashboard/payments',
    '/dashboard/profile',
  ],
  STUDIO_OWNER: [
    '/dashboard/studios',
    '/dashboard/bookings',
    '/dashboard/payments',
    '/dashboard/wallet',
    '/dashboard/profile',
  ],
  CREATOR: ['/dashboard/bookings', '/dashboard/payments', '/dashboard/profile'],
};

export function sanitizeRelativeRedirect(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\')
  ) {
    return null;
  }
  return trimmed;
}

export function getRoleLandingPath(user: Pick<AuthUser, 'role' | 'ownerProfile'>): string {
  if (user.role === 'ADMIN') return '/dashboard/users';
  if (user.role === 'STUDIO_OWNER' && user.ownerProfile?.verificationStatus === 'APPROVED') {
    return '/dashboard/studios';
  }
  return '/dashboard';
}

const isDashboardPathAllowed = (role: AuthUser['role'], pathname: string): boolean => {
  if (pathname === '/dashboard' || pathname === '/dashboard/') return true;
  return ROLE_DASHBOARD_PREFIXES[role].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
};

/**
 * Resolves a post-auth redirect that both stays on Lensora and respects the signed-in
 * account's role. Prevents a stale redirect from a previous user (for example, an owner
 * wallet URL) from opening after signing in as another role.
 */
export function getPostLoginRedirect(
  user: Pick<AuthUser, 'role' | 'ownerProfile'>,
  requestedRedirect: string | null | undefined
): string {
  const fallback = getRoleLandingPath(user);
  const safe = sanitizeRelativeRedirect(requestedRedirect);
  if (!safe) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(safe, 'http://lensora.local');
  } catch {
    return fallback;
  }

  const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
  const normalized = `${pathname}${parsed.search}${parsed.hash}`;

  if (pathname === '/login' || pathname === '/register' || pathname.startsWith('/auth/')) {
    return fallback;
  }

  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    return isDashboardPathAllowed(user.role, pathname) ? normalized : fallback;
  }

  return normalized;
}
