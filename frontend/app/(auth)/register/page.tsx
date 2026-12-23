'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowUpRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Sparkles,
  User,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { GoogleAuthButton } from '@/components/auth/google-auth-button';
import { RoleSelector } from '@/components/auth/role-selector';
import { useGoogleLogin, useRegister } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import type { PublicSignupRole } from '@/types/auth';

const registerFormSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must be at most 100 characters.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    role: z.enum(['CREATOR', 'STUDIO_OWNER']),
    businessName: z.string().trim().max(120, 'Business name is too long.').optional(),
    businessAddress: z.string().trim().max(240, 'Address is too long.').optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be at most 128 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine(
    (data) =>
      data.role !== 'STUDIO_OWNER' || !data.businessName || data.businessName.trim().length >= 2,
    {
      message: 'Studio name must be at least 2 characters.',
      path: ['businessName'],
    }
  )
  .refine(
    (data) =>
      data.role !== 'STUDIO_OWNER' ||
      !data.businessAddress ||
      data.businessAddress.trim().length >= 4,
    {
      message: 'Studio address must be at least 4 characters.',
      path: ['businessAddress'],
    }
  );

type RegisterFormValues = z.infer<typeof registerFormSchema>;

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

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registerMutation = useRegister();
  const { startGoogleLogin } = useGoogleLogin();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const initialRole: PublicSignupRole =
    searchParams.get('role') === 'STUDIO_OWNER' ? 'STUDIO_OWNER' : 'CREATOR';

  const redirectPath = useMemo(() => getSafeRedirect(searchParams.get('redirect')), [searchParams]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      role: initialRole,
      businessName: '',
      businessAddress: '',
      password: '',
      confirmPassword: '',
    },
  });

  const selectedRole = useWatch({ control, name: 'role' }) ?? initialRole;
  const passwordValue = useWatch({ control, name: 'password' }) ?? '';

  const passwordChecks = useMemo(
    () => [
      { label: '8+ chars', ok: passwordValue.length >= 8 },
      { label: 'Uppercase', ok: /[A-Z]/.test(passwordValue) },
      { label: 'Lowercase', ok: /[a-z]/.test(passwordValue) },
      { label: 'Number', ok: /[0-9]/.test(passwordValue) },
    ],
    [passwordValue]
  );

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      const session = await registerMutation.mutateAsync({
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        role: values.role,
        ...(values.role === 'STUDIO_OWNER' && values.businessName?.trim()
          ? { businessName: values.businessName.trim() }
          : {}),
        ...(values.role === 'STUDIO_OWNER' && values.businessAddress?.trim()
          ? { businessAddress: values.businessAddress.trim() }
          : {}),
      });

      toast.success(
        session.verificationEmailSent
          ? 'Account created! Check your email for a verification link.'
          : 'Account created! You can verify your email anytime from your profile.'
      );
      const target = searchParams.get('redirect') ? redirectPath : '/dashboard';
      router.replace(target);
    } catch {
      // Error toast is already surfaced by the Axios response interceptor
    }
  };

  const handleGoogleSignUp = () => {
    startGoogleLogin({
      role: selectedRole,
      redirect: redirectPath,
    });
  };

  const loginHref =
    redirectPath !== '/dashboard'
      ? `/login?redirect=${encodeURIComponent(redirectPath)}`
      : '/login';

  return (
    <div className="w-full space-y-6">
      {/* Editorial Header */}
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-2.5">
          <span className="h-[2px] w-6 bg-[#F26716] rounded-full" />
          <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
            Create Account
          </span>
        </div>

        <h1 className="text-[2rem] sm:text-[2.25rem] leading-[1.08] tracking-[-0.03em] font-semibold text-[#F9F8F6]">
          Start creating{' '}
          <span className="font-editorial italic font-normal text-[1.12em] tracking-[-0.01em] text-[#F5F2EB]">
            in your space
          </span>
          <span className="text-[#F26716]">.</span>
        </h1>

        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          Choose how you&apos;ll use Lensora — book studios in Dhaka or list your creative space.
        </p>
      </div>

      {/* Registration Card */}
      <div className="rounded-3xl border border-white/10 bg-[#111114]/90 backdrop-blur-xl p-6 sm:p-7 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)] space-y-5">
        {/* Role Selector (drives both Email signup and Google OAuth!) */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#D4D1CB]">I want to join as</span>
          <RoleSelector
            value={selectedRole}
            onChange={(nextRole) => setValue('role', nextRole, { shouldValidate: true })}
            variant="cards"
            disabled={registerMutation.isPending}
          />
        </div>

        {/* Google Sign-Up using selected role */}
        <GoogleAuthButton
          onClick={handleGoogleSignUp}
          disabled={registerMutation.isPending}
          label={
            selectedRole === 'STUDIO_OWNER'
              ? 'Continue with Google as Studio Owner'
              : 'Continue with Google as Creator'
          }
        />

        {/* Divider */}
        <div className="relative flex items-center">
          <span className="w-full border-t border-white/10" />
          <span className="shrink-0 px-3 text-[11px] uppercase tracking-[0.16em] text-[#71717A]">
            or register with email
          </span>
          <span className="w-full border-t border-white/10" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {/* Full Name */}
          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="block text-xs font-medium text-[#D4D1CB]">
              Full name
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                aria-hidden="true"
              />
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                placeholder="Nadia Rahman"
                {...register('fullName')}
                aria-invalid={Boolean(errors.fullName)}
                className="w-full h-11 rounded-xl bg-[#0A0A0D] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] transition-all focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
              />
            </div>
            {errors.fullName && (
              <p className="text-xs text-red-400 pt-0.5">{errors.fullName.message}</p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-xs font-medium text-[#D4D1CB]">
              Email address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                aria-hidden="true"
              />
              <input
                id="reg-email"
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

          {/* Studio Owner Optional Business Details */}
          {selectedRole === 'STUDIO_OWNER' && (
            <div className="rounded-2xl border border-[#F26716]/25 bg-[#F26716]/[0.05] p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#F5C5A3]">
                <Sparkles className="h-3.5 w-3.5 text-[#F26716] shrink-0" />
                <span>Studio owner profiles start in pending admin review.</span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-business-name"
                  className="block text-xs font-medium text-[#D4D1CB]"
                >
                  Studio / Business name <span className="text-[#71717A]">(optional)</span>
                </label>
                <div className="relative">
                  <Building2
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-business-name"
                    type="text"
                    placeholder="Daylight Loft Dhaka"
                    {...register('businessName')}
                    className="w-full h-10 rounded-xl bg-[#0A0A0D] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] transition-all focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
                  />
                </div>
                {errors.businessName && (
                  <p className="text-xs text-red-400">{errors.businessName.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-business-address"
                  className="block text-xs font-medium text-[#D4D1CB]"
                >
                  Studio address in Dhaka <span className="text-[#71717A]">(optional)</span>
                </label>
                <div className="relative">
                  <MapPin
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-business-address"
                    type="text"
                    placeholder="Road 11, Banani, Dhaka"
                    {...register('businessAddress')}
                    className="w-full h-10 rounded-xl bg-[#0A0A0D] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] transition-all focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
                  />
                </div>
                {errors.businessAddress && (
                  <p className="text-xs text-red-400">{errors.businessAddress.message}</p>
                )}
              </div>
            </div>
          )}

          {/* Password */}
          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="block text-xs font-medium text-[#D4D1CB]">
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                aria-hidden="true"
              />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a strong password"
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

            {/* Live Compact Password Strength Pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {passwordChecks.map((item) => (
                <span
                  key={item.label}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] border transition-colors',
                    item.ok
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-white/10 bg-white/[0.02] text-[#71717A]'
                  )}
                >
                  <Check className={cn('h-2.5 w-2.5', item.ok ? 'opacity-100' : 'opacity-35')} />
                  {item.label}
                </span>
              ))}
            </div>
            {errors.password && (
              <p className="text-xs text-red-400 pt-0.5">{errors.password.message}</p>
            )}
          </div>

          {/* Confirm Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="reg-confirm-password"
              className="block text-xs font-medium text-[#D4D1CB]"
            >
              Confirm password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]"
                aria-hidden="true"
              />
              <input
                id="reg-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                {...register('confirmPassword')}
                aria-invalid={Boolean(errors.confirmPassword)}
                className="w-full h-11 rounded-xl bg-[#0A0A0D] border border-white/10 pl-10 pr-11 text-sm text-[#F9F8F6] placeholder:text-[#52525B] transition-all focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#E4E0D8] transition-colors p-1 cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-red-400 pt-0.5">{errors.confirmPassword.message}</p>
            )}
          </div>

          {/* Submit CTA */}
          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="w-full h-11 mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F26716] hover:bg-[#FF7828] active:bg-[#D9570D] text-[#09090B] text-sm font-semibold tracking-[-0.01em] transition-all duration-200 shadow-[0_12px_32px_-12px_rgba(242,103,22,0.75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26716] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111114] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {registerMutation.isPending ? (
              <>
                <LensoraLoader size="sm" tone="current" />
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <span>
                  {selectedRole === 'STUDIO_OWNER'
                    ? 'Create Studio Owner Account'
                    : 'Create Creator Account'}
                </span>
                <ArrowUpRight className="h-4 w-4" />
              </>
            )}
          </button>

          <p className="text-[11px] text-center text-[#71717A] leading-relaxed">
            We&apos;ll email you a confirmation and verification link — you can start using Lensora
            immediately while unverified.
          </p>
        </form>
      </div>

      {/* Switch to Login */}
      <p className="text-center text-sm text-[#A1A1AA]">
        Already have an account?{' '}
        <Link
          href={loginHref}
          className="font-semibold text-[#F5F2EB] hover:text-[#F26716] underline underline-offset-4 decoration-white/25 hover:decoration-[#F26716] transition-colors"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full rounded-3xl border border-white/10 bg-[#111114]/90 p-8 flex items-center justify-center">
          <LensoraLoader size="md" tone="brand" />
        </div>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
