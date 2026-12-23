'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowUpRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { GoogleAuthButton } from '@/components/auth/google-auth-button';
import { useDemoAccounts, useGoogleLogin, useLogin } from '@/hooks/use-auth';

const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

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

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  account_blocked: 'Your account has been blocked. Please contact Lensora support.',
  google_auth_cancelled: 'Google sign-in was cancelled. You can try again or sign in with email.',
  google_email_unverified: 'Your Google account email must be verified before signing in.',
  google_not_configured: 'Google login is not configured on the server yet.',
  google_auth_failed: 'Google authentication could not be completed. Please try again.',
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginMutation = useLogin();
  const { startGoogleLogin } = useGoogleLogin();
  const { data: demoConfig } = useDemoAccounts();

  const [showPassword, setShowPassword] = useState(false);

  const redirectPath = useMemo(() => getSafeRedirect(searchParams.get('redirect')), [searchParams]);
  const oauthErrorCode = searchParams.get('error');
  const oauthErrorMessage = oauthErrorCode
    ? (OAUTH_ERROR_MESSAGES[oauthErrorCode] ?? 'Authentication could not be completed.')
    : null;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const session = await loginMutation.mutateAsync({
        email: values.email.toLowerCase(),
        password: values.password,
      });

      toast.success(`Welcome back, ${session.user.fullName.split(' ')[0]}!`);

      const defaultRoleTarget =
        session.user.role === 'ADMIN'
          ? '/dashboard/users'
          : session.user.role === 'STUDIO_OWNER' &&
              session.user.ownerProfile?.verificationStatus === 'APPROVED'
            ? '/dashboard/studios'
            : '/dashboard';

      const target = searchParams.get('redirect') ? redirectPath : defaultRoleTarget;
      router.replace(target);
    } catch {
      // Error toast is already surfaced by the Axios response interceptor
    }
  };

  const handleGoogleContinue = () => {
    startGoogleLogin({
      redirect: redirectPath,
    });
  };

  const registerHref =
    redirectPath !== '/dashboard'
      ? `/register?redirect=${encodeURIComponent(redirectPath)}`
      : '/register';

  return (
    <div className="w-full space-y-7">
      {/* Editorial Header */}
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-2.5">
          <span className="h-[2px] w-6 bg-[#F26716] rounded-full" />
          <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
            Sign In
          </span>
        </div>

        <h1 className="text-[2rem] sm:text-[2.25rem] leading-[1.08] tracking-[-0.03em] font-semibold text-[#F9F8F6]">
          Welcome back{' '}
          <span className="font-editorial italic font-normal text-[1.12em] tracking-[-0.01em] text-[#F5F2EB]">
            to the studio
          </span>
          <span className="text-[#F26716]">.</span>
        </h1>

        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          Sign in to manage bookings, hold hourly slots, or update your studio availability.
        </p>
      </div>

      {/* OAuth Error Banner (if redirected back with error) */}
      {oauthErrorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200 leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
          <span>{oauthErrorMessage}</span>
        </div>
      )}

      {/* Auth Form Card */}
      <div className="rounded-3xl border border-white/10 bg-[#111114]/90 backdrop-blur-xl p-6 sm:p-7 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)] space-y-6">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {/* Email */}
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-medium text-[#D4D1CB]">
              Email address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@studio.com"
                {...register('email')}
                aria-invalid={Boolean(errors.email)}
                className="w-full h-11 rounded-xl bg-[#0A0A0D] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] transition-all focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
              />
            </div>
            {errors.email && <p className="text-xs text-red-400 pt-0.5">{errors.email.message}</p>}
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="login-password" className="block text-xs font-medium text-[#D4D1CB]">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#F26716] hover:text-[#FF853D] transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                aria-hidden="true"
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                {...register('password')}
                aria-invalid={Boolean(errors.password)}
                className="w-full h-11 rounded-xl bg-[#0A0A0D] border border-white/10 pl-10 pr-11 text-sm text-[#F9F8F6] placeholder:text-[#52525B] transition-all focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#E4E0D8] transition-colors p-1 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-red-400 pt-0.5">{errors.password.message}</p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full h-11 mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F26716] hover:bg-[#FF7828] active:bg-[#D9570D] text-[#09090B] text-sm font-semibold tracking-[-0.01em] transition-all duration-200 shadow-[0_12px_32px_-12px_rgba(242,103,22,0.75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26716] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111114] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loginMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign in to Lensora</span>
                <ArrowUpRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="relative flex items-center">
          <span className="w-full border-t border-white/10" />
          <span className="shrink-0 px-3 text-[11px] uppercase tracking-[0.16em] text-[#71717A]">
            or continue with Google
          </span>
          <span className="w-full border-t border-white/10" />
        </div>

        {/* Google Sign-In (auto-detects existing user role on backend) */}
        <GoogleAuthButton
          onClick={handleGoogleContinue}
          disabled={loginMutation.isPending}
          label="Continue with Google"
        />

        {demoConfig?.enabled && demoConfig.accounts.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#A1A1AA] text-center">
              Sandbox Demo Credentials
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {demoConfig.accounts.map((account) => (
                <button
                  key={account.role}
                  type="button"
                  disabled={loginMutation.isPending}
                  onClick={() => {
                    setValue('email', account.email, { shouldValidate: true, shouldDirty: true });
                    setValue('password', account.password, {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                    toast.info(`${account.label} credentials filled. Click Sign in to continue.`);
                  }}
                  className="h-10 rounded-xl border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/60 hover:text-[#FAFAFA] px-3 text-xs font-medium text-[#D4D1CB] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {account.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Switch to Register */}
      <p className="text-center text-sm text-[#A1A1AA]">
        New to Lensora?{' '}
        <Link
          href={registerHref}
          className="font-semibold text-[#F5F2EB] hover:text-[#F26716] underline underline-offset-4 decoration-white/25 hover:decoration-[#F26716] transition-colors"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full rounded-3xl border border-white/10 bg-[#111114]/90 p-8 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#F26716]" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
