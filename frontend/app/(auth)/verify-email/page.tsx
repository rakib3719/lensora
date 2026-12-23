'use client';

import { AlertCircle, ArrowUpRight, CheckCircle2 } from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useRef, useState } from 'react';

import { useVerifyEmail } from '@/hooks/use-auth';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const { mutateAsync: verifyEmail } = useVerifyEmail();
  const startedRef = useRef(false);

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(
    token ? 'loading' : 'error'
  );
  const [errorMessage, setErrorMessage] = useState<string>(
    token ? '' : 'Verification token is missing from this link.'
  );

  useEffect(() => {
    if (!token || startedRef.current) {
      return;
    }
    startedRef.current = true;

    void verifyEmail({ token })
      .then(() => {
        setStatus('success');
      })
      .catch((err: unknown) => {
        setStatus('error');
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'This verification link is invalid or has expired.';
        setErrorMessage(msg);
      });
  }, [token, verifyEmail]);

  return (
    <div className="rounded-3xl border border-white/10 bg-[#111114]/90 p-8 text-center space-y-5">
      {status === 'loading' && (
        <>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F26716]/15 border border-[#F26716]/30 text-[#F26716]">
            <LensoraLoader size="md" tone="current" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-[#F9F8F6]">Verifying your email</h1>
            <p className="text-sm text-[#A1A1AA]">Confirming your Lensora verification token...</p>
          </div>
        </>
      )}

      {status === 'success' && (
        <>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold text-[#F9F8F6]">
              Email verified<span className="text-[#F26716]">.</span>
            </h1>
            <p className="text-sm text-[#A1A1AA]">
              Your email address is now confirmed on your Lensora account.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-colors"
          >
            <span>Go to Dashboard</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </>
      )}

      {status === 'error' && (
        <>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold text-[#F9F8F6]">Verification link issue</h1>
            <p className="text-sm text-[#A1A1AA]">{errorMessage}</p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center h-10 px-5 rounded-xl border border-white/12 hover:border-white/25 text-sm font-medium text-[#F9F8F6] transition-colors"
            >
              Home
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-white/10 bg-[#111114]/90 p-8 flex items-center justify-center">
          <LensoraLoader size="md" tone="brand" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
