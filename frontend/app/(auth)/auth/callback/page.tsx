'use client';

import { AlertCircle } from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useRef, useState } from 'react';

import { useRefreshSession } from '@/hooks/use-auth';

const getSafeRedirect = (value: string | null): string => {
  if (!value) {
    return '/dashboard';
  }
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/dashboard';
  }
  return trimmed;
};

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { mutateAsync: refreshSession } = useRefreshSession();
  const startedRef = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;

    const redirectTarget = getSafeRedirect(searchParams.get('redirect'));

    void refreshSession({ silent: true })
      .then(() => {
        router.replace(redirectTarget);
      })
      .catch(() => {
        setFailed(true);
      });
  }, [refreshSession, router, searchParams]);

  if (failed) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#111114]/90 p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold text-[#F9F8F6]">Could not complete sign-in</h1>
          <p className="text-sm text-[#A1A1AA]">
            Your Google sign-in session could not be established. Please try signing in again.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-colors"
        >
          Back to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-[#111114]/90 p-8 text-center space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F26716]/15 border border-[#F26716]/30 text-[#F26716]">
        <LensoraLoader size="md" tone="current" />
      </div>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold text-[#F9F8F6]">Completing sign-in</h1>
        <p className="text-sm text-[#A1A1AA]">Securing your Lensora session...</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-white/10 bg-[#111114]/90 p-8 flex items-center justify-center">
          <LensoraLoader size="md" tone="brand" />
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
