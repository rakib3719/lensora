import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SESSION_FLAG_COOKIE = 'lensora_logged_in';

export function middleware(request: NextRequest) {
  const hasSessionFlag = Boolean(request.cookies.get(SESSION_FLAG_COOKIE)?.value);
  const { pathname, search } = request.nextUrl;

  // Protect private dashboard routes and preserve the intended destination
  if (pathname.startsWith('/dashboard')) {
    if (!hasSessionFlag) {
      const loginUrl = new URL('/login', request.url);
      const intendedPath = `${pathname}${search}`;
      loginUrl.searchParams.set('redirect', intendedPath);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Redirect already-signed-in visitors away from auth entry pages
  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password')
  ) {
    if (hasSessionFlag) {
      const requestedRedirect = request.nextUrl.searchParams.get('redirect');
      const safeTarget =
        requestedRedirect &&
        requestedRedirect.startsWith('/') &&
        !requestedRedirect.startsWith('//')
          ? requestedRedirect
          : '/dashboard';
      return NextResponse.redirect(new URL(safeTarget, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/register', '/forgot-password'],
};
