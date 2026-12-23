'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { GoogleAuthButton } from '@/components/auth/google-auth-button';
import {
  useChangePassword,
  usePasswordChallengeStatus,
  useSetPassword,
  useVerifyPasswordIdentity,
} from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import type { AuthUser } from '@/types/auth';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be at most 128 characters.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[0-9]/, 'Include at least one number.');

const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  });

const setPasswordFormSchema = z
  .object({
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordFormSchema>;
type SetPasswordValues = z.infer<typeof setPasswordFormSchema>;

const GOOGLE_VERIFY_ERROR_MESSAGES: Record<string, string> = {
  google_account_mismatch:
    'The Google account selected did not match your signed-in Lensora account.',
  google_verify_cancelled: 'Google verification was cancelled. Try again when ready.',
  password_already_configured: 'A password is already configured on your account.',
  google_verify_failed: 'Google identity verification failed. Please try again.',
};

function PasswordRequirements({ value }: { value: string }) {
  const checks = useMemo(
    () => [
      { label: '8+ characters', ok: value.length >= 8 },
      { label: 'Uppercase', ok: /[A-Z]/.test(value) },
      { label: 'Lowercase', ok: /[a-z]/.test(value) },
      { label: 'Number', ok: /[0-9]/.test(value) },
    ],
    [value]
  );

  return (
    <div className="flex flex-wrap gap-1.5 pt-1" aria-label="Password requirements">
      {checks.map((item) => (
        <span
          key={item.label}
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] border transition-colors',
            item.ok
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              : 'border-[#292929] bg-[#0D0D0D] text-[#737373]'
          )}
        >
          <Check className={cn('h-2.5 w-2.5', item.ok ? 'opacity-100' : 'opacity-35')} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

interface PasswordSecurityCardProps {
  user: AuthUser;
  containerRef?: React.RefObject<HTMLElement | null>;
  googleVerifyError?: string | null;
  googleVerifiedHint?: boolean;
}

export function PasswordSecurityCard({
  user,
  containerRef,
  googleVerifyError,
  googleVerifiedHint = false,
}: PasswordSecurityCardProps) {
  if (user.hasPassword) {
    return <ChangePasswordSection containerRef={containerRef} />;
  }

  return (
    <SetPasswordSection
      user={user}
      containerRef={containerRef}
      googleVerifyError={googleVerifyError}
      googleVerifiedHint={googleVerifiedHint}
    />
  );
}

function ChangePasswordSection({
  containerRef,
}: {
  containerRef?: React.RefObject<HTMLElement | null>;
}) {
  const changePasswordMutation = useChangePassword();
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPwValue = useWatch({ control: form.control, name: 'newPassword' }) ?? '';

  const onSubmit = async (values: ChangePasswordValues) => {
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      form.reset();
      toast.success('Password updated. All other active sessions have been signed out.');
    } catch {
      // Error toast handled by Axios interceptor
    }
  };

  return (
    <section
      ref={containerRef}
      aria-labelledby="password-security-heading"
      className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5"
    >
      <div className="flex items-start gap-3.5">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C] shrink-0">
          <KeyRound className="h-5 w-5" />
        </span>
        <div>
          <h2
            id="password-security-heading"
            className="font-heading text-base font-semibold text-[#FAFAFA]"
          >
            Password &amp; Security
          </h2>
          <p className="text-xs text-[#A3A3A3] mt-1 max-w-xl leading-relaxed">
            Change your account password below. Updating your password immediately revokes all other
            active sessions while keeping this browser signed in.
          </p>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sec-current-pw" className="block text-xs font-medium text-[#D4D4D4]">
              Current Password
            </label>
            <div className="relative">
              <input
                id="sec-current-pw"
                type={showCurrentPw ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter current password"
                aria-invalid={Boolean(form.formState.errors.currentPassword)}
                {...form.register('currentPassword')}
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-3.5 pr-10 text-sm text-[#FAFAFA] placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#FF6B2C]"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((p) => !p)}
                aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A3A3A3] hover:text-[#FAFAFA] p-1 cursor-pointer"
              >
                {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {form.formState.errors.currentPassword && (
              <p className="text-xs text-rose-400">
                {form.formState.errors.currentPassword.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sec-new-pw" className="block text-xs font-medium text-[#D4D4D4]">
              New Password
            </label>
            <div className="relative">
              <input
                id="sec-new-pw"
                type={showNewPw ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a strong password"
                aria-invalid={Boolean(form.formState.errors.newPassword)}
                {...form.register('newPassword')}
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-3.5 pr-10 text-sm text-[#FAFAFA] placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#FF6B2C]"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((p) => !p)}
                aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A3A3A3] hover:text-[#FAFAFA] p-1 cursor-pointer"
              >
                {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {form.formState.errors.newPassword && (
              <p className="text-xs text-rose-400">{form.formState.errors.newPassword.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sec-confirm-pw" className="block text-xs font-medium text-[#D4D4D4]">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="sec-confirm-pw"
                type={showConfirmPw ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter new password"
                aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                {...form.register('confirmPassword')}
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-3.5 pr-10 text-sm text-[#FAFAFA] placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#FF6B2C]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((p) => !p)}
                aria-label={
                  showConfirmPw ? 'Hide confirm new password' : 'Show confirm new password'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A3A3A3] hover:text-[#FAFAFA] p-1 cursor-pointer"
              >
                {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {form.formState.errors.confirmPassword && (
              <p className="text-xs text-rose-400">
                {form.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>
        </div>

        <PasswordRequirements value={newPwValue} />

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={changePasswordMutation.isPending}
            className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7D45] text-[#0D0D0D] text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {changePasswordMutation.isPending ? (
              <LensoraLoader size="xs" tone="current" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            <span>{changePasswordMutation.isPending ? 'Updating...' : 'Change Password'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}

function SetPasswordSection({
  user,
  containerRef,
  googleVerifyError,
  googleVerifiedHint,
}: {
  user: AuthUser;
  containerRef?: React.RefObject<HTMLElement | null>;
  googleVerifyError?: string | null;
  googleVerifiedHint: boolean;
}) {
  const verifyIdentityMutation = useVerifyPasswordIdentity();
  const setPasswordMutation = useSetPassword();
  const challengeQuery = usePasswordChallengeStatus(googleVerifiedHint);

  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const form = useForm<SetPasswordValues>({
    resolver: zodResolver(setPasswordFormSchema),
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPwValue = useWatch({ control: form.control, name: 'newPassword' }) ?? '';
  const hasGoogleProvider = user.providers.includes('GOOGLE');
  const isGoogleCookieVerified = Boolean(challengeQuery.data?.verified);
  const isIdentityVerified = Boolean(emailVerificationToken) || isGoogleCookieVerified;

  const handleStartGoogleVerify = async () => {
    try {
      const result = await verifyIdentityMutation.mutateAsync({ method: 'GOOGLE' });
      if (result.method === 'GOOGLE') {
        window.location.assign(result.authorizationUrl);
      }
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleRequestEmailCode = async () => {
    setOtpError(null);
    try {
      await verifyIdentityMutation.mutateAsync({ method: 'EMAIL_REQUEST' });
      setEmailOtpSent(true);
      toast.success(`A 6-digit verification code was sent to ${user.email}.`);
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = otpCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setOtpError('Enter the 6-digit code sent to your email.');
      return;
    }

    setOtpError(null);
    try {
      const result = await verifyIdentityMutation.mutateAsync({
        method: 'EMAIL_VERIFY',
        code: cleaned,
      });
      if (result.method === 'EMAIL_VERIFY') {
        setEmailVerificationToken(result.verificationToken);
        setOtpCode('');
        toast.success('Identity verified. You can now set your password.');
      }
    } catch {
      setOtpError('Verification code is invalid or expired.');
    }
  };

  const onSubmit = async (values: SetPasswordValues) => {
    try {
      await setPasswordMutation.mutateAsync({
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
        ...(emailVerificationToken ? { verificationToken: emailVerificationToken } : {}),
      });
      setEmailVerificationToken(null);
      setEmailOtpSent(false);
      form.reset();
      toast.success('Password set! You can now log in using either Google or email & password.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const mappedGoogleError = googleVerifyError
    ? (GOOGLE_VERIFY_ERROR_MESSAGES[googleVerifyError] ??
      GOOGLE_VERIFY_ERROR_MESSAGES.google_verify_failed)
    : null;

  return (
    <section
      ref={containerRef}
      aria-labelledby="password-security-heading"
      className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5"
    >
      <div className="flex items-start gap-3.5">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C] shrink-0">
          <KeyRound className="h-5 w-5" />
        </span>
        <div>
          <h2
            id="password-security-heading"
            className="font-heading text-base font-semibold text-[#FAFAFA]"
          >
            Password &amp; Security
          </h2>
          <p className="text-xs text-[#A3A3A3] mt-1 max-w-xl leading-relaxed">
            You&apos;re currently signing in with Google. Set a password to enable email and
            password login as well.
          </p>
        </div>
      </div>

      {mappedGoogleError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{mappedGoogleError}</span>
        </div>
      )}

      {!isIdentityVerified ? (
        <div className="rounded-xl border border-[#292929] bg-[#0D0D0D] p-4 sm:p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#FAFAFA]">Verify your identity first</p>
            <p className="text-xs text-[#A3A3A3] leading-relaxed">
              Before adding a password to a Google-connected account, confirm ownership with a fresh
              Google sign-in or a single-use verification code sent to {user.email}.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {hasGoogleProvider && (
              <GoogleAuthButton
                onClick={handleStartGoogleVerify}
                disabled={verifyIdentityMutation.isPending}
                label={
                  verifyIdentityMutation.isPending
                    ? 'Redirecting to Google...'
                    : 'Verify with Google'
                }
                className="sm:max-w-[240px]"
              />
            )}

            <button
              type="button"
              onClick={handleRequestEmailCode}
              disabled={verifyIdentityMutation.isPending}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/60 text-xs font-medium text-[#FAFAFA] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {verifyIdentityMutation.isPending ? (
                <LensoraLoader size="sm" tone="current" />
              ) : (
                <MailCheck className="h-4 w-4 text-[#FF6B2C]" />
              )}
              <span>{emailOtpSent ? 'Resend Email Code' : 'Send Email Verification Code'}</span>
            </button>
          </div>

          {emailOtpSent && (
            <form
              onSubmit={handleVerifyEmailCode}
              noValidate
              className="pt-2 border-t border-[#292929] flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <div className="space-y-1.5 flex-1 max-w-xs">
                <label htmlFor="sec-otp-code" className="block text-xs font-medium text-[#D4D4D4]">
                  6-digit verification code
                </label>
                <input
                  id="sec-otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full h-10 rounded-xl bg-[#171717] border border-[#292929] px-3.5 text-sm tracking-[0.2em] text-[#FAFAFA] placeholder:text-[#6B6B6B] placeholder:tracking-normal focus:outline-none focus:border-[#FF6B2C]"
                />
                {otpError && <p className="text-xs text-rose-400">{otpError}</p>}
              </div>
              <button
                type="submit"
                disabled={verifyIdentityMutation.isPending || otpCode.trim().length !== 6}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7D45] text-[#0D0D0D] text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                Confirm Code
              </button>
            </form>
          )}
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Fresh identity verification complete. Your existing Google login remains connected.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="set-new-pw" className="block text-xs font-medium text-[#D4D4D4]">
                New Password
              </label>
              <div className="relative">
                <input
                  id="set-new-pw"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  aria-invalid={Boolean(form.formState.errors.newPassword)}
                  {...form.register('newPassword')}
                  className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-3.5 pr-10 text-sm text-[#FAFAFA] placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#FF6B2C]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((p) => !p)}
                  aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A3A3A3] hover:text-[#FAFAFA] p-1 cursor-pointer"
                >
                  {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.newPassword && (
                <p className="text-xs text-rose-400">
                  {form.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-confirm-pw" className="block text-xs font-medium text-[#D4D4D4]">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="set-confirm-pw"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                  {...form.register('confirmPassword')}
                  className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-3.5 pr-10 text-sm text-[#FAFAFA] placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#FF6B2C]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((p) => !p)}
                  aria-label={
                    showConfirmPw ? 'Hide confirm new password' : 'Show confirm new password'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A3A3A3] hover:text-[#FAFAFA] p-1 cursor-pointer"
                >
                  {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.confirmPassword && (
                <p className="text-xs text-rose-400">
                  {form.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <PasswordRequirements value={newPwValue} />

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={setPasswordMutation.isPending}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7D45] text-[#0D0D0D] text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {setPasswordMutation.isPending ? (
                <LensoraLoader size="xs" tone="current" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              <span>{setPasswordMutation.isPending ? 'Setting password...' : 'Set Password'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
