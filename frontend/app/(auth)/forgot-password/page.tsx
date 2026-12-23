'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowUpRight, Check, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useForgotPassword, useResetPassword } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';

const requestResetSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const resetPasswordFormSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be at most 128 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type RequestResetValues = z.infer<typeof requestResetSchema>;
type ResetPasswordValues = z.infer<typeof resetPasswordFormSchema>;

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetToken = searchParams.get('token');

  const forgotPasswordMutation = useForgotPassword();
  const resetPasswordMutation = useResetPassword();

  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const requestForm = useForm<RequestResetValues>({
    resolver: zodResolver(requestResetSchema),
    defaultValues: { email: '' },
  });

  const resetForm = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const passwordValue = useWatch({ control: resetForm.control, name: 'newPassword' }) ?? '';
  const passwordChecks = useMemo(
    () => [
      { label: '8+ chars', ok: passwordValue.length >= 8 },
      { label: 'Uppercase', ok: /[A-Z]/.test(passwordValue) },
      { label: 'Lowercase', ok: /[a-z]/.test(passwordValue) },
      { label: 'Number', ok: /[0-9]/.test(passwordValue) },
    ],
    [passwordValue]
  );

  const handleRequestReset = async (values: RequestResetValues) => {
    try {
      await forgotPasswordMutation.mutateAsync({ email: values.email.trim().toLowerCase() });
      setSubmittedEmail(values.email.trim().toLowerCase());
      setEmailSubmitted(true);
      toast.success('If an account exists for that email, a reset link has been sent.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleResetSubmit = async (values: ResetPasswordValues) => {
    if (!resetToken) return;
    try {
      await resetPasswordMutation.mutateAsync({
        token: resetToken,
        newPassword: values.newPassword,
      });
      toast.success('Password updated! Please sign in with your new password.');
      router.replace('/login');
    } catch {
      // Handled by Axios interceptor
    }
  };

  if (resetToken) {
    return (
      <div className="w-full space-y-6">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-6 bg-[#FF6B2C] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#A3A3A3]">
              Password Recovery
            </span>
          </div>
          <h1 className="text-[2rem] leading-[1.08] tracking-[-0.03em] font-semibold text-[#FAFAFA]">
            Set a new{' '}
            <span className="font-editorial italic font-normal text-[1.12em] text-[#FAF7F2]">
              password
            </span>
            <span className="text-[#FF6B2C]">.</span>
          </h1>
          <p className="text-sm text-[#A3A3A3]">
            Choose a strong password. All active sessions on other devices will be signed out.
          </p>
        </div>

        <div className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5">
          <form
            onSubmit={resetForm.handleSubmit(handleResetSubmit)}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="reset-new-password" className="block text-xs font-medium text-[#D4D4D4]">
                New password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]"
                  aria-hidden="true"
                />
                <input
                  id="reset-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  {...resetForm.register('newPassword')}
                  className="w-full h-11 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-10 pr-11 text-sm text-[#FAFAFA] placeholder:text-[#525252] focus:outline-none focus:border-[#FF6B2C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#FAFAFA] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {passwordChecks.map((item) => (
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
              {resetForm.formState.errors.newPassword && (
                <p className="text-xs text-red-400">
                  {resetForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reset-confirm-password"
                className="block text-xs font-medium text-[#D4D4D4]"
              >
                Confirm new password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]"
                  aria-hidden="true"
                />
                <input
                  id="reset-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  {...resetForm.register('confirmPassword')}
                  className="w-full h-11 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-10 pr-11 text-sm text-[#FAFAFA] placeholder:text-[#525252] focus:outline-none focus:border-[#FF6B2C]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#FAFAFA] p-1 cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {resetForm.formState.errors.confirmPassword && (
                <p className="text-xs text-red-400">
                  {resetForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={resetPasswordMutation.isPending}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {resetPasswordMutation.isPending ? (
                <>
                  <LensoraLoader size="sm" tone="current" />
                  <span>Updating password...</span>
                </>
              ) : (
                <>
                  <span>Reset password</span>
                  <ArrowUpRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-2.5">
          <span className="h-[2px] w-6 bg-[#FF6B2C] rounded-full" />
          <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#A3A3A3]">
            Account Recovery
          </span>
        </div>
        <h1 className="text-[2rem] leading-[1.08] tracking-[-0.03em] font-semibold text-[#FAFAFA]">
          Reset your{' '}
          <span className="font-editorial italic font-normal text-[1.12em] text-[#FAF7F2]">
            password
          </span>
          <span className="text-[#FF6B2C]">.</span>
        </h1>
        <p className="text-sm text-[#A3A3A3]">
          Enter your account email and we&apos;ll send a single-use password reset link valid for 30
          minutes.
        </p>
      </div>

      <div className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5">
        {emailSubmitted ? (
          <div className="text-center space-y-4 py-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-[#FAFAFA]">Check your inbox</h2>
              <p className="text-xs text-[#A3A3A3] leading-relaxed">
                If an account exists for <strong className="text-[#FAFAFA]">{submittedEmail}</strong>
                , we sent a password reset link that expires in 30 minutes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEmailSubmitted(false)}
              className="text-xs font-medium text-[#FF6B2C] hover:underline cursor-pointer"
            >
              Try a different email address
            </button>
          </div>
        ) : (
          <form
            onSubmit={requestForm.handleSubmit(handleRequestReset)}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="forgot-email" className="block text-xs font-medium text-[#D4D4D4]">
                Email address
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]"
                  aria-hidden="true"
                />
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@studio.com"
                  {...requestForm.register('email')}
                  className="w-full h-11 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-10 pr-3.5 text-sm text-[#FAFAFA] placeholder:text-[#525252] focus:outline-none focus:border-[#FF6B2C]"
                />
              </div>
              {requestForm.formState.errors.email && (
                <p className="text-xs text-red-400">{requestForm.formState.errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={forgotPasswordMutation.isPending}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {forgotPasswordMutation.isPending ? (
                <>
                  <LensoraLoader size="sm" tone="current" />
                  <span>Sending reset link...</span>
                </>
              ) : (
                <>
                  <span>Send reset link</span>
                  <ArrowUpRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>

      <p className="text-center text-sm text-[#A3A3A3]">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[#FAFAFA] hover:text-[#FF6B2C] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to sign in</span>
        </Link>
      </p>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full rounded-2xl border border-[#292929] bg-[#171717] p-8 flex items-center justify-center">
          <LensoraLoader size="md" tone="brand" />
        </div>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}
