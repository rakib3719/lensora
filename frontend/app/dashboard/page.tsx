'use client';

import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Camera,
  Clock3,
  Loader2,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAdminUsers } from '@/hooks/use-admin-users';
import { useCurrentUser, useResendVerificationEmail } from '@/hooks/use-auth';

function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'orange',
}: {
  label: string;
  value: string | number;
  sublabel: string;
  icon: typeof Users;
  accent?: 'orange' | 'emerald' | 'amber' | 'red';
}) {
  const accentStyles = {
    orange: 'bg-[#F26716]/15 border-[#F26716]/35 text-[#F26716]',
    emerald: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    amber: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
    red: 'bg-red-500/15 border-red-500/30 text-red-400',
  }[accent];

  return (
    <div className="rounded-3xl border border-white/10 bg-[#111114]/90 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-white/20 transition-colors">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#A1A1AA]">
          {label}
        </span>
        <span
          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${accentStyles}`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div>
        <p className="text-3xl font-semibold tracking-tight text-[#F9F8F6]">{value}</p>
        <p className="text-xs text-[#8E8B94] mt-1">{sublabel}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const isAdmin = user?.role === 'ADMIN';
  const resendVerification = useResendVerificationEmail();

  const { data: adminResponse, isLoading: adminLoading } = useAdminUsers(
    { page: 1, limit: 5, sortBy: 'createdAt', sortOrder: 'desc' },
    { enabled: isAdmin }
  );

  const handleResendVerification = async () => {
    try {
      const result = await resendVerification.mutateAsync();
      if (result.alreadyVerified) {
        toast.info('Your email address is already verified.');
      } else if (result.verificationEmailSent) {
        toast.success('Verification link sent! Check your inbox.');
      } else {
        toast.info('Verification token refreshed. Configure SMTP to deliver email.');
      }
    } catch {
      // Handled by Axios interceptor
    }
  };

  if (userLoading) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center gap-3 text-[#A1A1AA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#F26716]" />
        <p className="text-sm">Loading your studio workspace...</p>
      </div>
    );
  }

  const firstName = user?.fullName.split(' ')[0] || 'Creator';
  const stats = adminResponse?.data.stats;
  const recentUsers = adminResponse?.data.users ?? [];

  return (
    <div className="space-y-8">
      {/* Editorial Greeting Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#F26716] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
              {user?.role === 'ADMIN'
                ? 'Admin Command Center'
                : user?.role === 'STUDIO_OWNER'
                  ? 'Studio Owner Console'
                  : 'Creator Workspace'}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#F9F8F6]">
            Welcome back,{' '}
            <span className="font-editorial italic font-normal text-[1.12em] text-[#F5F2EB]">
              {firstName}
            </span>
            <span className="text-[#F26716]">.</span>
          </h1>
          <p className="text-sm text-[#A1A1AA] max-w-xl">
            {isAdmin
              ? 'Monitor platform growth, verify studio owners, and manage active creator and studio accounts.'
              : user?.role === 'STUDIO_OWNER'
                ? 'Track your owner verification status, keep your studio profile sharp, and get ready for hourly bookings.'
                : 'Manage your Lensora profile, photo, and verification status to book Dhaka creative spaces seamlessly.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <>
              <Link
                href="/dashboard/users"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-colors shadow-[0_10px_28px_-12px_rgba(242,103,22,0.75)]"
              >
                <span>Manage Users</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/admin/studios"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/12 bg-[#141418] hover:border-[#F26716]/50 text-sm font-medium text-[#F9F8F6] transition-colors"
              >
                <span>Studios &amp; Rooms</span>
              </Link>
            </>
          )}
          {user?.role === 'STUDIO_OWNER' && (
            <Link
              href="/dashboard/studios"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-colors shadow-[0_10px_28px_-12px_rgba(242,103,22,0.75)]"
            >
              <span>My Studios &amp; Rooms</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          )}
          <Link
            href="/dashboard/profile"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/12 bg-[#141418] hover:border-[#F26716]/50 text-sm font-medium text-[#F9F8F6] transition-colors"
          >
            <span>Profile</span>
          </Link>
        </div>
      </div>

      {/* Email Verification Prompt Banner (Non-blocking) */}
      {user && !user.isEmailVerified && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-[#F9F8F6]">Your email is not verified yet</p>
              <p className="text-xs text-amber-200/80 mt-0.5">
                You can continue using Lensora right now. Verify{' '}
                <span className="font-medium text-amber-100">{user.email}</span> whenever
                you&apos;re ready.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResendVerification}
            disabled={resendVerification.isPending}
            className="shrink-0 inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/35 text-xs font-semibold text-amber-100 transition-colors cursor-pointer disabled:opacity-60"
          >
            {resendVerification.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Resend Verification Link</span>
          </button>
        </div>
      )}

      {/* ADMIN OVERVIEW */}
      {isAdmin && (
        <>
          {adminLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-36 rounded-3xl border border-white/10 bg-[#111114] animate-pulse"
                />
              ))}
            </div>
          ) : stats ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total Users"
                  value={stats.totalUsers}
                  sublabel={`${stats.byRole.CREATOR} creators • ${stats.byRole.STUDIO_OWNER} owners • ${stats.byRole.ADMIN} admin`}
                  icon={Users}
                  accent="orange"
                />
                <StatCard
                  label="Active Accounts"
                  value={stats.activeUsers}
                  sublabel={`${stats.blockedUsers} blocked account${stats.blockedUsers === 1 ? '' : 's'}`}
                  icon={UserCheck}
                  accent="emerald"
                />
                <StatCard
                  label="Email Verified"
                  value={stats.verifiedUsers}
                  sublabel={`${stats.unverifiedUsers} pending email verification`}
                  icon={BadgeCheck}
                  accent="amber"
                />
                <StatCard
                  label="Pending Owners"
                  value={stats.pendingOwners}
                  sublabel={`${stats.approvedOwners} approved studio owner${stats.approvedOwners === 1 ? '' : 's'}`}
                  icon={ShieldAlert}
                  accent={stats.pendingOwners > 0 ? 'orange' : 'emerald'}
                />
              </div>

              {/* Role Distribution + Recent Signups */}
              <div className="grid gap-6 lg:grid-cols-5">
                {/* Role Distribution Card */}
                <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-[#111114]/90 p-6 space-y-5">
                  <div>
                    <h2 className="text-base font-semibold text-[#F9F8F6]">Role Breakdown</h2>
                    <p className="text-xs text-[#8E8B94] mt-0.5">
                      Live user distribution from PostgreSQL
                    </p>
                  </div>

                  <div className="space-y-4">
                    {[
                      {
                        label: 'Creators',
                        count: stats.byRole.CREATOR,
                        barClass: 'bg-[#F26716]',
                      },
                      {
                        label: 'Studio Owners',
                        count: stats.byRole.STUDIO_OWNER,
                        barClass: 'bg-[#F5F2EB]',
                      },
                      {
                        label: 'Administrators',
                        count: stats.byRole.ADMIN,
                        barClass: 'bg-emerald-400',
                      },
                    ].map((row) => {
                      const pct =
                        stats.totalUsers > 0 ? Math.round((row.count / stats.totalUsers) * 100) : 0;
                      return (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#D4D1CB] font-medium">{row.label}</span>
                            <span className="text-[#A1A1AA]">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${row.barClass} transition-all duration-500`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Users Card */}
                <div className="lg:col-span-3 rounded-3xl border border-white/10 bg-[#111114]/90 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[#F9F8F6]">Recent Accounts</h2>
                      <p className="text-xs text-[#8E8B94] mt-0.5">
                        Latest registrations across Creators and Studio Owners
                      </p>
                    </div>
                    <Link
                      href="/dashboard/users"
                      className="text-xs font-semibold text-[#F26716] hover:text-[#FF853D] inline-flex items-center gap-1"
                    >
                      <span>View all</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="divide-y divide-white/[0.07]">
                    {recentUsers.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-9 w-9 border border-white/10">
                            {item.avatarUrl && (
                              <AvatarImage src={item.avatarUrl} alt={item.fullName} />
                            )}
                            <AvatarFallback className="bg-[#F26716]/15 text-[#F9F8F6] text-xs font-semibold">
                              {item.fullName.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-medium text-[#F9F8F6] truncate">{item.fullName}</p>
                            <p className="text-xs text-[#8E8B94] truncate">{item.email}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[#D4D1CB]">
                            {item.role === 'STUDIO_OWNER'
                              ? 'Owner'
                              : item.role === 'ADMIN'
                                ? 'Admin'
                                : 'Creator'}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                              item.status === 'ACTIVE'
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                : 'border-red-500/30 bg-red-500/10 text-red-300'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </>
      )}

      {/* STUDIO OWNER OVERVIEW */}
      {user?.role === 'STUDIO_OWNER' && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Owner Approval"
            value={user.ownerProfile?.verificationStatus || 'PENDING'}
            sublabel={
              user.ownerProfile?.verificationStatus === 'APPROVED'
                ? 'Approved by Lensora Admin — ready to list studios'
                : user.ownerProfile?.verificationStatus === 'REJECTED'
                  ? user.ownerProfile.rejectionReason || 'Contact admin to re-submit'
                  : 'Waiting for administrator review'
            }
            icon={ShieldCheck}
            accent={
              user.ownerProfile?.verificationStatus === 'APPROVED'
                ? 'emerald'
                : user.ownerProfile?.verificationStatus === 'REJECTED'
                  ? 'red'
                  : 'amber'
            }
          />
          <StatCard
            label="Studio Business"
            value={user.ownerProfile?.businessName || 'Not set'}
            sublabel={user.ownerProfile?.businessAddress || 'Update your Dhaka address in Profile'}
            icon={Building2}
            accent="orange"
          />
          <StatCard
            label="Email Verification"
            value={user.isEmailVerified ? 'Verified' : 'Unverified'}
            sublabel={user.email}
            icon={BadgeCheck}
            accent={user.isEmailVerified ? 'emerald' : 'amber'}
          />
        </div>
      )}

      {/* CREATOR OVERVIEW */}
      {user?.role === 'CREATOR' && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Account Role"
            value="Creator"
            sublabel="Book Dhaka photo, podcast & video studios hourly"
            icon={Camera}
            accent="orange"
          />
          <StatCard
            label="Email Status"
            value={user.isEmailVerified ? 'Verified' : 'Unverified'}
            sublabel={user.email}
            icon={BadgeCheck}
            accent={user.isEmailVerified ? 'emerald' : 'amber'}
          />
          <StatCard
            label="Profile Media"
            value={user.avatarUrl ? 'Uploaded' : 'No Photo'}
            sublabel="Upload or update your profile photo via Cloudflare R2"
            icon={Sparkles}
            accent="orange"
          />
        </div>
      )}

      {/* Quick Timezone & Policy Strip */}
      <div className="rounded-2xl border border-white/10 bg-[#111114]/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9E9AA0]">
        <div className="inline-flex items-center gap-2">
          <Clock3 className="h-4 w-4 text-[#F26716]" />
          <span>
            All booking slots and account timestamps use{' '}
            <strong className="text-[#F9F8F6]">Asia/Dhaka (BST)</strong> display with UTC storage.
          </span>
        </div>
        <span className="text-[#71717A]">Currency: BDT (৳)</span>
      </div>
    </div>
  );
}
