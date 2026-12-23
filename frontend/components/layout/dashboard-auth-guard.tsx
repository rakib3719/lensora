'use client';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useRef } from 'react';

import { useCurrentUser } from '@/hooks/use-auth';
import { clearClientSessionFlag } from '@/lib/auth-token';

/**
 * Prevents private dashboard content from rendering before session verification completes,
 * and redirects unauthenticated or blocked sessions back to /login cleanly.
 */
export function DashboardAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, isLoading, isFetching } = useCurrentUser();
  const hadAuthenticatedSessionRef = useRef(false);

  useEffect(() => {
    if (user) {
      hadAuthenticatedSessionRef.current = true;
      return;
    }

    if (!isLoading && !isFetching && !user) {
      clearClientSessionFlag();
      if (hadAuthenticatedSessionRef.current) {
        hadAuthenticatedSessionRef.current = false;
        router.replace('/login');
        return;
      }
      const target = pathname && pathname !== '/dashboard' ? pathname : '/dashboard';
      router.replace(`/login?redirect=${encodeURIComponent(target)}`);
    }
  }, [isLoading, isFetching, user, pathname, router]);

  if (isLoading || (!user && isFetching)) {
    return (
      <div className="min-h-screen w-full bg-[#0D0D0D] text-[#FAFAFA] flex items-center justify-center">
        <LensoraLoader
          layout="stacked"
          size="lg"
          tone="brand"
          label="Verifying your Lensora session..."
          description="Just a moment while we secure your workspace"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen w-full bg-[#0D0D0D] text-[#FAFAFA] flex items-center justify-center">
        <LensoraLoader
          layout="stacked"
          size="lg"
          tone="brand"
          label="Redirecting to sign in..."
          description="You will be taken to the secure login page"
        />
      </div>
    );
  }

  return <>{children}</>;
}
