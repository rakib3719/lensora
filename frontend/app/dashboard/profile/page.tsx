'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  BadgeCheck,
  Building2,
  Camera,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  useChangePassword,
  useCurrentUser,
  useLogoutAll,
  useResendVerificationEmail,
} from '@/hooks/use-auth';
import { useDeleteAvatar, useUpdateMyProfile, useUploadAvatar } from '@/hooks/use-profile';
import { cn } from '@/lib/utils';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

const profileFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name must be at most 100 characters.'),
  phone: z
    .string()
    .trim()
    .max(20, 'Phone number is too long.')
    .refine((v) => v === '' || v.length >= 6, 'Phone number must be at least 6 characters.'),
  businessName: z.string().trim().max(120, 'Studio name is too long.').optional(),
  businessAddress: z.string().trim().max(240, 'Address is too long.').optional(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;
type ProfileTab = 'general' | 'security';

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be at most 128 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type PasswordChangeValues = z.infer<typeof passwordChangeSchema>;

export default function ProfilePage() {
  const router = useRouter();
  const { data: user, isLoading } = useCurrentUser();
  const updateProfileMutation = useUpdateMyProfile();
  const uploadAvatarMutation = useUploadAvatar();
  const deleteAvatarMutation = useDeleteAvatar();
  const resendVerificationMutation = useResendVerificationEmail();
  const logoutAllMutation = useLogoutAll();
  const changePasswordMutation = useChangePassword();

  const [activeTab, setActiveTab] = useState<ProfileTab>('general');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const passwordForm = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const handlePasswordSubmit = async (values: PasswordChangeValues) => {
    try {
      await changePasswordMutation.mutateAsync({
        ...(values.currentPassword ? { currentPassword: values.currentPassword } : {}),
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      toast.success('Password updated. All other sessions have been signed out.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      businessName: '',
      businessAddress: '',
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        fullName: user.fullName,
        phone: user.phone ?? '',
        businessName: user.ownerProfile?.businessName ?? '',
        businessAddress: user.ownerProfile?.businessAddress ?? '',
      });
    }
  }, [user, reset]);

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ACCEPTED_TYPES.has(file.type)) {
      toast.error('Please upload a JPEG, PNG, WebP, or AVIF image.');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error('Image size must be 5 MB or smaller.');
      return;
    }

    try {
      const result = await uploadAvatarMutation.mutateAsync(file);
      toast.success(
        result.previousRemoved
          ? 'Profile photo updated (previous photo removed).'
          : 'Profile photo uploaded successfully!'
      );
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleDeletePhoto = async () => {
    try {
      await deleteAvatarMutation.mutateAsync();
      toast.success('Profile photo removed.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      await updateProfileMutation.mutateAsync({
        fullName: values.fullName.trim(),
        phone: values.phone.trim() || null,
        ...(user?.role === 'STUDIO_OWNER' && values.businessName?.trim()
          ? { businessName: values.businessName.trim() }
          : {}),
        ...(user?.role === 'STUDIO_OWNER' && values.businessAddress?.trim()
          ? { businessAddress: values.businessAddress.trim() }
          : {}),
      });
      toast.success('Profile updated successfully.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleResendVerification = async () => {
    try {
      const result = await resendVerificationMutation.mutateAsync();
      if (result.alreadyVerified) {
        toast.info('Your email is already verified.');
      } else if (result.verificationEmailSent) {
        toast.success('Verification email sent! Check your inbox.');
      } else {
        toast.info('Verification token refreshed.');
      }
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleLogoutAllDevices = async () => {
    try {
      await logoutAllMutation.mutateAsync();
      toast.success('Signed out from all devices.');
      router.replace('/login');
      router.refresh();
    } catch {
      // Handled by Axios interceptor
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center gap-3 text-[#A1A1AA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#F26716]" />
        <p className="text-sm">Loading your profile...</p>
      </div>
    );
  }

  const initials = user.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const mediaBusy = uploadAvatarMutation.isPending || deleteAvatarMutation.isPending;

  return (
    <div className="max-w-4xl space-y-6">
      {/* Editorial Header + Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#F26716] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
              Account Settings
            </span>
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
            Profile &amp; Security
          </h1>
          <p className="text-sm text-[#A1A1AA]">
            Manage your personal details, avatar, studio information, and account security.
          </p>
        </div>

        {/* Profile / Security Tabs */}
        <div
          role="tablist"
          aria-label="Profile sections"
          className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#111114] border border-white/10 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'general'}
            onClick={() => setActiveTab('general')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-all cursor-pointer',
              activeTab === 'general'
                ? 'bg-[#F26716] text-[#09090B] font-semibold'
                : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
            )}
          >
            <User className="h-3.5 w-3.5" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            onClick={() => setActiveTab('security')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-all cursor-pointer',
              activeTab === 'security'
                ? 'bg-[#F26716] text-[#09090B] font-semibold'
                : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
            )}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Security</span>
          </button>
        </div>
      </div>

      {activeTab === 'general' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column: Avatar + Account Summary */}
          <div className="space-y-5">
            <div className="rounded-3xl border border-white/10 bg-[#111114]/95 p-6 flex flex-col items-center text-center space-y-5">
              <div className="relative">
                <Avatar className="h-28 w-28 ring-2 ring-[#F26716]/60 ring-offset-4 ring-offset-[#111114]">
                  {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName} />}
                  <AvatarFallback className="bg-[#F26716]/15 text-[#F9F8F6] text-2xl font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <button
                  type="button"
                  disabled={mediaBusy}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload profile photo"
                  className="absolute bottom-0 right-0 h-9 w-9 rounded-full bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] inline-flex items-center justify-center shadow-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {uploadAvatarMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div>
                <p className="text-base font-semibold text-[#F9F8F6]">{user.fullName}</p>
                <p className="text-xs text-[#8E8B94] mt-0.5">{user.email}</p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleFileSelected}
                className="hidden"
              />

              <div className="w-full space-y-2.5">
                <button
                  type="button"
                  disabled={mediaBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {uploadAvatarMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>{user.avatarUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                </button>

                {user.avatarUrl && (
                  <button
                    type="button"
                    disabled={mediaBusy}
                    onClick={handleDeletePhoto}
                    className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {deleteAvatarMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Delete Photo</span>
                  </button>
                )}
              </div>

              <p className="text-[11px] text-[#71717A] leading-relaxed">
                JPEG, PNG, WebP, or AVIF · Max 5 MB
              </p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#111114]/95 p-5 space-y-3 text-xs">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E8B94]">
                Account Status
              </p>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Role</span>
                <span className="font-semibold text-[#F9F8F6]">{user.role.replace('_', ' ')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Account</span>
                <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {user.status}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Email</span>
                {user.isEmailVerified ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Verified
                  </span>
                ) : (
                  <span className="text-amber-300 font-medium">Unverified</span>
                )}
              </div>
              {user.role === 'STUDIO_OWNER' && (
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA]">Owner Approval</span>
                  <span className="font-semibold text-[#F26716]">
                    {user.ownerProfile?.verificationStatus ?? 'PENDING'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Editable Profile Form */}
          <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-[#111114]/95 p-6 sm:p-7">
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-[#F9F8F6]">Personal Information</h2>
              <p className="text-xs text-[#8E8B94] mt-1">
                Update your display name, contact number, and studio business details.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="profile-name" className="block text-xs font-medium text-[#D4D1CB]">
                  Full name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                  <input
                    id="profile-name"
                    type="text"
                    {...register('fullName')}
                    className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
                  />
                </div>
                {errors.fullName && (
                  <p className="text-xs text-rose-400">{errors.fullName.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-email" className="block text-xs font-medium text-[#D4D1CB]">
                  Email address <span className="text-[#71717A]">(managed by auth)</span>
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                  <input
                    id="profile-email"
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full h-11 rounded-xl bg-[#09090B]/60 border border-white/8 pl-10 pr-3.5 text-sm text-[#8E8B94] cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-phone" className="block text-xs font-medium text-[#D4D1CB]">
                  Phone number <span className="text-[#71717A]">(optional)</span>
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                  <input
                    id="profile-phone"
                    type="tel"
                    placeholder="+880 17XX-XXXXXX"
                    {...register('phone')}
                    className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
                  />
                </div>
                {errors.phone && <p className="text-xs text-rose-400">{errors.phone.message}</p>}
              </div>

              {user.role === 'STUDIO_OWNER' && (
                <div className="pt-2 border-t border-white/10 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F26716]">
                    Studio Owner Details
                  </p>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-business-name"
                      className="block text-xs font-medium text-[#D4D1CB]"
                    >
                      Business / Studio name
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                      <input
                        id="profile-business-name"
                        type="text"
                        {...register('businessName')}
                        className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
                      />
                    </div>
                    {errors.businessName && (
                      <p className="text-xs text-rose-400">{errors.businessName.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-business-address"
                      className="block text-xs font-medium text-[#D4D1CB]"
                    >
                      Studio address in Dhaka
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                      <input
                        id="profile-business-address"
                        type="text"
                        {...register('businessAddress')}
                        className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/25"
                      />
                    </div>
                    {errors.businessAddress && (
                      <p className="text-xs text-rose-400">{errors.businessAddress.message}</p>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={!isDirty || updateProfileMutation.isPending}
                  className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-colors shadow-[0_12px_30px_-12px_rgba(242,103,22,0.75)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {updateProfileMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Change Password Card */}
          <div className="rounded-3xl border border-white/10 bg-[#171717] p-6 sm:p-7 space-y-5">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C] shrink-0">
                <KeyRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#FAFAFA]">Update Password</h2>
                <p className="text-xs text-[#A3A3A3] mt-1 max-w-xl leading-relaxed">
                  Updating your password immediately revokes all other active sessions across
                  browsers and devices while keeping this session signed in.
                </p>
              </div>
            </div>

            <form
              onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)}
              noValidate
              className="grid sm:grid-cols-3 gap-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="sec-current-pw"
                  className="block text-xs font-medium text-[#D4D4D4]"
                >
                  Current password{' '}
                  <span className="text-[#737373]">(if set)</span>
                </label>
                <div className="relative">
                  <input
                    id="sec-current-pw"
                    type={showCurrentPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Current password"
                    {...passwordForm.register('currentPassword')}
                    className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-3.5 pr-10 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((p) => !p)}
                    aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#FAFAFA] p-1 cursor-pointer"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sec-new-pw" className="block text-xs font-medium text-[#D4D4D4]">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="sec-new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="8+ chars, A-z, 0-9"
                    {...passwordForm.register('newPassword')}
                    className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-3.5 pr-10 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((p) => !p)}
                    aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#FAFAFA] p-1 cursor-pointer"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordForm.formState.errors.newPassword && (
                  <p className="text-xs text-rose-400">
                    {passwordForm.formState.errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sec-confirm-pw"
                  className="block text-xs font-medium text-[#D4D4D4]"
                >
                  Confirm new password
                </label>
                <input
                  id="sec-confirm-pw"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  {...passwordForm.register('confirmPassword')}
                  className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
                />
                {passwordForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-rose-400">
                    {passwordForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div className="sm:col-span-3 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {changePasswordMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  <span>Update Password</span>
                </button>
              </div>
            </form>
          </div>

          {/* Email Verification Card */}
          <div className="rounded-3xl border border-white/10 bg-[#111114]/95 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-400 shrink-0">
                <Mail className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#F9F8F6]">Email Verification</h2>
                <p className="text-xs text-[#9E9AA0] mt-1">
                  {user.isEmailVerified
                    ? `${user.email} is verified.`
                    : `${user.email} is currently unverified. Send yourself a fresh 24-hour verification link.`}
                </p>
              </div>
            </div>
            {user.isEmailVerified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 self-start sm:self-center">
                <BadgeCheck className="h-3.5 w-3.5" />
                Verified
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendVerificationMutation.isPending}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-xs font-semibold text-amber-200 transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-center"
              >
                {resendVerificationMutation.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Resend Verification Link</span>
              </button>
            )}
          </div>

          {/* Active Sessions Card */}
          <div className="rounded-3xl border border-rose-500/20 bg-[#111114]/95 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-400 shrink-0">
                <LogOut className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#F9F8F6]">Active Sessions</h2>
                <p className="text-xs text-[#9E9AA0] mt-1 max-w-md leading-relaxed">
                  Revoke all active refresh tokens and sign out from every device immediately.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogoutAllDevices}
              disabled={logoutAllMutation.isPending}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-rose-500/35 bg-rose-500/12 hover:bg-rose-500/22 text-xs font-semibold text-rose-200 transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-center"
            >
              {logoutAllMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Sign Out All Devices</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
