'use client';

import {
  AlertCircle,
  ArrowUpDown,
  Building2,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { BlockStatusDialog } from '@/components/admin/users/block-status-dialog';
import { ChangeRoleDialog } from '@/components/admin/users/change-role-dialog';
import { OwnerApprovalDialog } from '@/components/admin/users/owner-approval-dialog';
import { UserActionMenu } from '@/components/admin/users/user-action-menu';
import {
  AccountStatusBadge,
  ApprovalStatusBadge,
  EmailVerifiedBadge,
  RoleBadge,
} from '@/components/admin/users/user-badges';
import { UserDetailsDrawer } from '@/components/admin/users/user-details-drawer';
import { type StatQuickFilter, UserStatsCards } from '@/components/admin/users/user-stats-cards';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  useAdminUsers,
  useUpdateOwnerVerification,
  useUpdateUserRole,
  useUpdateUserStatus,
} from '@/hooks/use-admin-users';
import { useCurrentUser } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import type {
  AdminUserSortField,
  AuthUser,
  UserRole,
  UserStatus,
  VerificationStatus,
} from '@/types/auth';

const formatDhakaDate = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
};

const getVisiblePageNumbers = (current: number, total: number): (number | 'ellipsis')[] => {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
};

export default function AdminUsersPage() {
  const { data: currentUser, isLoading: meLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';

  // Server-side query state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [approvalFilter, setApprovalFilter] = useState<VerificationStatus | ''>('');
  const [emailVerifiedFilter, setEmailVerifiedFilter] = useState<'true' | 'false' | ''>('');
  const [sortBy, setSortBy] = useState<AdminUserSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Active modal / drawer states
  const [detailsUserId, setDetailsUserId] = useState<string | null>(null);
  const [roleModalUser, setRoleModalUser] = useState<AuthUser | null>(null);
  const [blockModalUser, setBlockModalUser] = useState<AuthUser | null>(null);
  const [approvalModal, setApprovalModal] = useState<{
    user: AuthUser;
    mode: 'APPROVED' | 'REJECTED';
  } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, error, refetch } = useAdminUsers(
    {
      searchTerm: debouncedSearch || undefined,
      role: roleFilter || undefined,
      status: statusFilter || undefined,
      ownerVerificationStatus: approvalFilter || undefined,
      emailVerified: emailVerifiedFilter || undefined,
      sortBy,
      sortOrder,
      page,
      limit,
    },
    { enabled: isAdmin }
  );

  const updateRoleMutation = useUpdateUserRole();
  const updateStatusMutation = useUpdateUserStatus();
  const updateOwnerVerificationMutation = useUpdateOwnerVerification();

  const users = useMemo(() => data?.data.users ?? [], [data]);
  const stats = data?.data.stats;
  const meta = data?.meta;

  const detailsUser = useMemo(
    () => (detailsUserId ? (users.find((u) => u.id === detailsUserId) ?? null) : null),
    [detailsUserId, users]
  );

  const isUserProtectedLastAdmin = (target: AuthUser): boolean => {
    const activeAdmins = stats?.activeAdmins ?? stats?.byRole.ADMIN ?? 1;
    return target.role === 'ADMIN' && target.status === 'ACTIVE' && activeAdmins <= 1;
  };

  const activeQuickFilter: StatQuickFilter | null = useMemo(() => {
    if (!roleFilter && !statusFilter && !approvalFilter && !emailVerifiedFilter) return 'ALL';
    if (!roleFilter && statusFilter === 'ACTIVE' && !approvalFilter) return 'ACTIVE';
    if (!roleFilter && statusFilter === 'BLOCKED' && !approvalFilter) return 'BLOCKED';
    if (roleFilter === 'ADMIN' && !statusFilter && !approvalFilter) return 'ADMIN';
    if (roleFilter === 'STUDIO_OWNER' && approvalFilter === 'PENDING' && !statusFilter) {
      return 'PENDING_OWNERS';
    }
    return null;
  }, [roleFilter, statusFilter, approvalFilter, emailVerifiedFilter]);

  const handleQuickFilter = (filter: StatQuickFilter) => {
    setPage(1);
    setEmailVerifiedFilter('');
    if (filter === 'ALL') {
      setRoleFilter('');
      setStatusFilter('');
      setApprovalFilter('');
    } else if (filter === 'ACTIVE') {
      setRoleFilter('');
      setStatusFilter('ACTIVE');
      setApprovalFilter('');
    } else if (filter === 'BLOCKED') {
      setRoleFilter('');
      setStatusFilter('BLOCKED');
      setApprovalFilter('');
    } else if (filter === 'ADMIN') {
      setRoleFilter('ADMIN');
      setStatusFilter('');
      setApprovalFilter('');
    } else if (filter === 'PENDING_OWNERS') {
      setRoleFilter('STUDIO_OWNER');
      setStatusFilter('');
      setApprovalFilter('PENDING');
    }
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setApprovalFilter('');
    setEmailVerifiedFilter('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const handleRefresh = async () => {
    await refetch();
    toast.success('User directory refreshed.');
  };

  const handleConfirmRoleChange = async (userId: string, nextRole: UserRole) => {
    try {
      const updated = await updateRoleMutation.mutateAsync({ userId, role: nextRole });
      setRoleModalUser(null);
      toast.success(
        nextRole === 'STUDIO_OWNER'
          ? `${updated.fullName} is now a Studio Owner (Pending approval).`
          : `${updated.fullName}'s role updated to ${nextRole.replace('_', ' ')}.`
      );
    } catch {
      // Error toast surfaced by Axios interceptor
    }
  };

  const handleConfirmBlockStatus = async (userId: string, nextStatus: UserStatus) => {
    try {
      const updated = await updateStatusMutation.mutateAsync({ userId, status: nextStatus });
      setBlockModalUser(null);
      toast.success(
        nextStatus === 'BLOCKED'
          ? `${updated.fullName} blocked and active sessions revoked.`
          : `${updated.fullName}'s access has been restored.`
      );
    } catch {
      // Error toast surfaced by Axios interceptor
    }
  };

  const handleConfirmOwnerApproval = async (
    userId: string,
    verificationStatus: VerificationStatus,
    rejectionReason?: string
  ) => {
    try {
      const updated = await updateOwnerVerificationMutation.mutateAsync({
        userId,
        verificationStatus,
        rejectionReason,
      });
      setApprovalModal(null);
      toast.success(
        verificationStatus === 'APPROVED'
          ? `${updated.fullName} approved as a verified Studio Owner.`
          : `${updated.fullName}'s studio owner profile has been rejected.`
      );
    } catch {
      // Error toast surfaced by Axios interceptor
    }
  };

  const hasFilters = Boolean(
    debouncedSearch || roleFilter || statusFilter || approvalFilter || emailVerifiedFilter
  );

  // Loading auth state
  if (meLoading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-72 rounded-2xl bg-[#111114] animate-pulse" />
        <UserStatsCards
          isLoading
          activeQuickFilter={null}
          onSelectQuickFilter={handleQuickFilter}
        />
        <div className="h-96 rounded-3xl border border-white/10 bg-[#111114] animate-pulse" />
      </div>
    );
  }

  // Unauthorized guard
  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto mt-14 rounded-3xl border border-rose-500/25 bg-[#111114] p-8 text-center space-y-4 shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold text-[#F9F8F6]">Administrator Access Required</h1>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            This management console is restricted to authorized Lensora Administrators.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-colors"
        >
          Return to Overview
        </Link>
      </div>
    );
  }

  const rangeStart = meta && meta.total > 0 ? (meta.page - 1) * meta.limit + 1 : 0;
  const rangeEnd = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;
  const pageNumbers = meta ? getVisiblePageNumbers(meta.page, meta.totalPages) : [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#F26716] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
              Admin Directory
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl sm:text-[2.1rem] font-semibold tracking-[-0.03em] text-[#F9F8F6] leading-tight">
              User{' '}
              <span className="font-editorial italic font-normal text-[1.12em] text-[#F5F2EB]">
                Management
              </span>
              <span className="text-[#F26716]">.</span>
            </h1>
            {stats && (
              <span className="inline-flex items-center rounded-full border border-white/12 bg-[#141418] px-3 py-1 text-xs font-medium tabular-nums text-[#D4D1CB]">
                {stats.totalUsers} {stats.totalUsers === 1 ? 'user' : 'users'}
              </span>
            )}
          </div>
          <p className="text-sm text-[#9E9AA0]">
            Manage platform members, review studio owner approvals, assign roles, and enforce
            account security.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            disabled={isFetching}
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/12 bg-[#121216] hover:bg-[#17171D] hover:border-white/22 text-xs font-semibold text-[#F9F8F6] transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-[#F26716]', isFetching && 'animate-spin')} />
            <span>{isFetching ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* 5 Overview KPI Cards */}
      <UserStatsCards
        stats={stats}
        isLoading={isLoading}
        activeQuickFilter={activeQuickFilter}
        onSelectQuickFilter={handleQuickFilter}
      />

      {/* Unified Directory Card (Toolbar + Table + Pagination) */}
      <section className="rounded-3xl border border-white/10 bg-[#111114]/95 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-white/10 space-y-4 bg-[#121216]/80">
          {/* Top row: Role Segmented Tabs + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter by user role"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#0A0A0D] border border-white/10"
            >
              {[
                { label: 'All Members', value: '' as const, icon: Users },
                { label: 'Creators', value: 'CREATOR' as const, icon: Camera },
                { label: 'Studio Owners', value: 'STUDIO_OWNER' as const, icon: Building2 },
                { label: 'Admins', value: 'ADMIN' as const, icon: Shield },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = roleFilter === tab.value;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setRoleFilter(tab.value);
                      if (tab.value !== '' && tab.value !== 'STUDIO_OWNER') {
                        setApprovalFilter('');
                      }
                      setPage(1);
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all cursor-pointer',
                      active
                        ? 'bg-[#F26716] text-[#09090B] font-semibold shadow-[0_8px_22px_-10px_rgba(242,103,22,0.9)]'
                        : 'text-[#A1A1AA] hover:text-[#F9F8F6] hover:bg-white/[0.04]'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-white/10 bg-white/[0.03] hover:border-white/25 hover:text-[#F9F8F6] text-xs font-medium text-[#A1A1AA] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          {/* Second row: Search + Filter Dropdowns + Sort */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search Input */}
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, email, or studio..."
                aria-label="Search users by name or email"
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-9 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716] focus:ring-2 focus:ring-[#F26716]/20 transition-all"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#71717A] hover:text-[#F9F8F6] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Account Status */}
            <div className="lg:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as UserStatus | '');
                  setPage(1);
                }}
                aria-label="Filter by account status"
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3 text-xs font-medium text-[#E4E0D8] focus:outline-none focus:border-[#F26716] cursor-pointer"
              >
                <option value="">Status: All</option>
                <option value="ACTIVE">Status: Active</option>
                <option value="BLOCKED">Status: Blocked</option>
              </select>
            </div>

            {/* Approval Status */}
            <div className="lg:col-span-2">
              <select
                value={approvalFilter}
                disabled={roleFilter === 'CREATOR' || roleFilter === 'ADMIN'}
                onChange={(e) => {
                  setApprovalFilter(e.target.value as VerificationStatus | '');
                  setPage(1);
                }}
                aria-label="Filter by approval status"
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3 text-xs font-medium text-[#E4E0D8] focus:outline-none focus:border-[#F26716] disabled:opacity-40 cursor-pointer"
              >
                <option value="">Approval: All</option>
                <option value="PENDING">Approval: Pending</option>
                <option value="APPROVED">Approval: Approved</option>
                <option value="REJECTED">Approval: Rejected</option>
              </select>
            </div>

            {/* Email Verification */}
            <div className="lg:col-span-2">
              <select
                value={emailVerifiedFilter}
                onChange={(e) => {
                  setEmailVerifiedFilter(e.target.value as 'true' | 'false' | '');
                  setPage(1);
                }}
                aria-label="Filter by email verification"
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3 text-xs font-medium text-[#E4E0D8] focus:outline-none focus:border-[#F26716] cursor-pointer"
              >
                <option value="">Email: All</option>
                <option value="true">Email: Verified</option>
                <option value="false">Email: Unverified</option>
              </select>
            </div>

            {/* Allowlisted Sorting */}
            <div className="relative lg:col-span-2">
              <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#71717A]" />
              <select
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [nextField, nextOrder] = e.target.value.split(':') as [
                    AdminUserSortField,
                    'asc' | 'desc',
                  ];
                  setSortBy(nextField);
                  setSortOrder(nextOrder);
                  setPage(1);
                }}
                aria-label="Sort users"
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 pl-8 pr-2.5 text-xs font-medium text-[#E4E0D8] focus:outline-none focus:border-[#F26716] cursor-pointer"
              >
                <option value="createdAt:desc">Joined: Newest</option>
                <option value="createdAt:asc">Joined: Oldest</option>
                <option value="fullName:asc">Name: A → Z</option>
                <option value="fullName:desc">Name: Z → A</option>
                <option value="email:asc">Email: A → Z</option>
                <option value="email:desc">Email: Z → A</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table Content Area */}
        {isLoading ? (
          <div className="divide-y divide-white/[0.06] px-5 py-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="py-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="flex items-center gap-3.5 w-64">
                  <div className="h-10 w-10 rounded-full bg-white/10 shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-3.5 w-32 rounded bg-white/10" />
                    <div className="h-2.5 w-44 rounded bg-white/6" />
                  </div>
                </div>
                <div className="hidden md:block h-6 w-24 rounded-full bg-white/8" />
                <div className="hidden sm:block h-6 w-20 rounded-full bg-white/8" />
                <div className="hidden lg:block h-6 w-20 rounded-full bg-white/8" />
                <div className="h-8 w-8 rounded-xl bg-white/8" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-16 px-6 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#F9F8F6]">Failed to load users</h2>
              <p className="text-xs text-[#9E9AA0] max-w-sm mx-auto">
                We couldn&apos;t reach the user directory API. Check that the backend server is
                running and try again.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] border border-white/10 text-[#9E9AA0]">
              <Users className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#F9F8F6]">No matching users found</h2>
              <p className="text-xs text-[#8E8B94] max-w-sm mx-auto">
                No accounts matched your current search or filter selection.
              </p>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-white/12 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-[#F9F8F6] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset all filters</span>
              </button>
            )}
          </div>
        ) : (
          <div
            className={cn(
              'overflow-x-auto transition-opacity duration-200',
              isFetching && 'opacity-70'
            )}
          >
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[#0D0D10] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E7B85]">
                  <th className="py-3.5 pl-6 pr-4">Member</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Account Status</th>
                  <th className="py-3.5 px-4">Approval Status</th>
                  <th className="py-3.5 px-4">Registered</th>
                  <th className="py-3.5 pl-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {users.map((user) => {
                  const isSelf = currentUser?.id === user.id;
                  const protectedLastAdmin = isUserProtectedLastAdmin(user);

                  return (
                    <tr
                      key={user.id}
                      className="group hover:bg-white/[0.028] transition-colors duration-150"
                    >
                      {/* Avatar + Full Name */}
                      <td className="py-4 pl-6 pr-4">
                        <button
                          type="button"
                          onClick={() => setDetailsUserId(user.id)}
                          className="flex items-center gap-3.5 text-left min-w-[190px] group/name cursor-pointer"
                        >
                          <Avatar className="h-10 w-10 border border-white/12 shrink-0 ring-0 group-hover/name:ring-2 group-hover/name:ring-[#F26716]/40 transition-all">
                            {user.avatarUrl && (
                              <AvatarImage src={user.avatarUrl} alt={user.fullName} />
                            )}
                            <AvatarFallback className="bg-[#F26716]/16 text-[#F9F8F6] text-xs font-semibold">
                              {user.fullName.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#F9F8F6] group-hover/name:text-[#FFB07C] transition-colors truncate">
                                {user.fullName}
                              </span>
                              {isSelf && (
                                <span className="rounded-full bg-[#F26716]/18 border border-[#F26716]/35 px-2 py-0.5 text-[10px] font-semibold text-[#FFB07C]">
                                  You
                                </span>
                              )}
                            </div>
                            {user.ownerProfile?.businessName ? (
                              <p className="text-xs text-[#8E8B94] truncate mt-0.5">
                                {user.ownerProfile.businessName}
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#66646E] mt-0.5">
                                Click to view details
                              </p>
                            )}
                          </div>
                        </button>
                      </td>

                      {/* Email + Verification */}
                      <td className="py-4 px-4">
                        <div className="min-w-[180px] space-y-1">
                          <p className="text-xs font-medium text-[#D4D1CB] truncate max-w-[240px]">
                            {user.email}
                          </p>
                          <EmailVerifiedBadge verified={user.isEmailVerified} compact />
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <RoleBadge role={user.role} />
                      </td>

                      {/* Account Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <AccountStatusBadge status={user.status} />
                      </td>

                      {/* Approval Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {user.role === 'STUDIO_OWNER' ? (
                          <ApprovalStatusBadge
                            status={user.ownerProfile?.verificationStatus ?? 'PENDING'}
                          />
                        ) : (
                          <span className="text-xs text-[#52525B] select-none">—</span>
                        )}
                      </td>

                      {/* Registration Date */}
                      <td className="py-4 px-4 whitespace-nowrap text-xs text-[#9E9AA0] tabular-nums">
                        {formatDhakaDate(user.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailsUserId(user.id)}
                            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-transparent group-hover:border-white/12 group-hover:bg-white/[0.04] text-xs font-medium text-[#8E8B94] hover:text-[#F9F8F6] transition-all cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>

                          <UserActionMenu
                            user={user}
                            isSelf={isSelf}
                            isProtectedLastAdmin={protectedLastAdmin}
                            onViewDetails={(u) => setDetailsUserId(u.id)}
                            onChangeRole={(u) => setRoleModalUser(u)}
                            onToggleBlock={(u) => setBlockModalUser(u)}
                            onApproveOwner={(u) => setApprovalModal({ user: u, mode: 'APPROVED' })}
                            onRejectOwner={(u) => setApprovalModal({ user: u, mode: 'REJECTED' })}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-Side Pagination Footer */}
        {meta && !error && (
          <div className="border-t border-white/10 bg-[#0D0D10] px-5 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9E9AA0]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums">
                Showing <strong className="text-[#F9F8F6]">{rangeStart}</strong>–
                <strong className="text-[#F9F8F6]">{rangeEnd}</strong> of{' '}
                <strong className="text-[#F9F8F6]">{meta.total}</strong>{' '}
                {meta.total === 1 ? 'user' : 'users'}
              </span>

              <div className="inline-flex items-center gap-1.5">
                <span className="text-[#71717A]">Rows:</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="h-8 rounded-lg bg-[#141418] border border-white/10 px-2 text-xs text-[#E4E0D8] focus:outline-none focus:border-[#F26716] cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!meta.hasPrevPage || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/10 bg-[#141418] hover:border-white/25 text-[#E4E0D8] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Previous</span>
              </button>

              {pageNumbers.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span key={`e-${idx}`} className="px-2 text-[#71717A]">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    disabled={isFetching}
                    onClick={() => setPage(item)}
                    className={cn(
                      'h-8 min-w-8 px-2 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer',
                      item === meta.page
                        ? 'bg-[#F26716] text-[#09090B] font-semibold'
                        : 'border border-white/10 bg-[#141418] text-[#D4D1CB] hover:border-white/25 hover:text-[#F9F8F6]'
                    )}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={!meta.hasNextPage || isFetching}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/10 bg-[#141418] hover:border-white/25 text-[#E4E0D8] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modals & User Details Drawer */}
      <ChangeRoleDialog
        key={roleModalUser?.id ?? 'change-role-closed'}
        user={roleModalUser}
        open={Boolean(roleModalUser)}
        onOpenChange={(open) => {
          if (!open) setRoleModalUser(null);
        }}
        isSubmitting={updateRoleMutation.isPending}
        onConfirm={handleConfirmRoleChange}
      />

      <BlockStatusDialog
        key={blockModalUser ? `${blockModalUser.id}-${blockModalUser.status}` : 'block-closed'}
        user={blockModalUser}
        open={Boolean(blockModalUser)}
        onOpenChange={(open) => {
          if (!open) setBlockModalUser(null);
        }}
        isSubmitting={updateStatusMutation.isPending}
        onConfirm={handleConfirmBlockStatus}
      />

      <OwnerApprovalDialog
        key={approvalModal ? `${approvalModal.user.id}-${approvalModal.mode}` : 'approval-closed'}
        user={approvalModal?.user ?? null}
        mode={approvalModal?.mode ?? 'APPROVED'}
        open={Boolean(approvalModal)}
        onOpenChange={(open) => {
          if (!open) setApprovalModal(null);
        }}
        isSubmitting={updateOwnerVerificationMutation.isPending}
        onConfirm={handleConfirmOwnerApproval}
      />

      <UserDetailsDrawer
        user={detailsUser}
        open={Boolean(detailsUser)}
        onOpenChange={(open) => {
          if (!open) setDetailsUserId(null);
        }}
        isSelf={detailsUser ? currentUser?.id === detailsUser.id : false}
        isProtectedLastAdmin={detailsUser ? isUserProtectedLastAdmin(detailsUser) : false}
        onOpenChangeRole={(u) => setRoleModalUser(u)}
        onOpenBlockToggle={(u) => setBlockModalUser(u)}
        onOpenOwnerApproval={(u, mode) => setApprovalModal({ user: u, mode })}
      />
    </div>
  );
}
