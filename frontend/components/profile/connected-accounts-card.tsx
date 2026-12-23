'use client';

import { Check, KeyRound, ShieldCheck } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';
import type { AuthUser } from '@/types/auth';

interface ConnectedAccountsCardProps {
  user: AuthUser;
  onPasswordAction: () => void;
}

export function ConnectedAccountsCard({
  user,
  onPasswordAction,
}: ConnectedAccountsCardProps) {
  const isGoogleConnected = user.providers.includes('GOOGLE');
  const isPasswordConfigured = user.hasPassword;

  return (
    <section
      aria-labelledby="connected-accounts-heading"
      className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D0D0D] border border-[#292929] text-[#FF6B2C] shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2
              id="connected-accounts-heading"
              className="font-heading text-base font-semibold text-[#FAFAFA]"
            >
              Connected Accounts
            </h2>
            <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
              Sign-in methods currently linked to your Lensora account.
            </p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-[#292929] rounded-xl border border-[#292929] bg-[#0D0D0D]">
        {/* Google Provider Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#292929] bg-[#171717] shrink-0">
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#FAFAFA]">Google</p>
              <p className="text-xs text-[#A3A3A3] truncate">
                {isGoogleConnected ? user.email : 'Not linked to Google Sign-In'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium',
                isGoogleConnected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-[#292929] bg-[#171717] text-[#A3A3A3]'
              )}
            >
              {isGoogleConnected && <Check className="h-3 w-3" />}
              {isGoogleConnected ? 'Connected' : 'Not connected'}
            </span>
          </div>
        </div>

        {/* Email & Password Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#292929] bg-[#171717] text-[#FAFAFA] shrink-0">
              <KeyRound className="h-4 w-4 text-[#FF6B2C]" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#FAFAFA]">Email &amp; Password</p>
              <p className="text-xs text-[#A3A3A3] truncate">
                {isPasswordConfigured
                  ? `Password login enabled for ${user.email}`
                  : 'No password configured on this account'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium',
                isPasswordConfigured
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              )}
            >
              {isPasswordConfigured && <Check className="h-3 w-3" />}
              {isPasswordConfigured ? 'Configured' : 'Not configured'}
            </span>

            <button
              type="button"
              onClick={onPasswordAction}
              className="inline-flex items-center h-8 px-3 rounded-lg border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/60 hover:text-[#FAFAFA] text-xs font-medium text-[#D4D4D4] transition-colors cursor-pointer"
            >
              {isPasswordConfigured ? 'Change Password' : 'Set Password'}
            </button>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-[#737373] leading-relaxed">
        Your primary sign-in method remains protected so you can never be locked out of your account.
      </p>
    </section>
  );
}
