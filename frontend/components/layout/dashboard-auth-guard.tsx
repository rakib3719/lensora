'use client';

import { Loader2 } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect } from 'react';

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

  useEffect(() => {
    if (!isLoading && !isFetching && !user) {
      clearClientSessionFlag();
      const target = pathname && pathname !== '/dashboard' ? pathname : '/dashboard';
      router.replace(`/login?redirect=${encodeURIComponent(target)}`);
    }
  }, [isLoading, isFetching, user, pathname, router]);

  if (isLoading || (!user && isFetching)) {
    return (
      <div className="min-h-screen w-full bg-[#0D0D0D] text-[#FAFAFA] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-[#FF6B2C]" />
        <p className="text-xs text-[#A3A3A3]">Verifying your Lensora session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen w-full bg-[#0D0D0D] text-[#FAFAFA] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-[#FF6B2C]" />
        <p className="text-xs text-[#A3A3A3]">Redirecting to sign in...</p>
      </div>
    );
  }

  return <>{children}</>;
}
