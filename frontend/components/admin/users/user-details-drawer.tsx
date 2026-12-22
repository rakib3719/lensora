'use client';

import {
  AlertCircle,
  Ban,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCog,
  X,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  AccountStatusBadge,
  ApprovalStatusBadge,
  EmailVerifiedBadge,
  RoleBadge,
} from '@/components/admin/users/user-badges';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { AuthUser } from '@/types/auth';

const formatDhakaDateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

interface UserDetailsDrawerProps {
  user: AuthUser | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSelf: boolean;
  isProtectedLastAdmin: boolean;
  onOpenChangeRole: (user: AuthUser) => void;
  onOpenBlockToggle: (user: AuthUser) => void;
  onOpenOwnerApproval: (user: AuthUser, mode: 'APPROVED' | 'REJECTED') => void;
}

export function UserDetailsDrawer({
  user,
  open,
  onOpenChange,
  isSelf,
  isProtectedLastAdmin,
  onOpenChangeRole,
  onOpenBlockToggle,
  onOpenOwnerApproval,
}: UserDetailsDrawerProps) {
  const [copiedId, setCopiedId] = useState(false);

  if (!user) return null;

  const canModifyGovernance = !isSelf && !isProtectedLastAdmin;
  const isOwner = user.role === 'STUDIO_OWNER';

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="fixed top-0 right-0 left-auto bottom-0 h-screen w-full max-w-[460px] translate-x-0 translate-y-0 rounded-none sm:rounded-l-3xl border-l border-white/12 bg-[#0F0F13] p-0 text-[#F9F8F6] shadow-[-24px_0_80px_-20px_rgba(0,0,0,0.95)] flex flex-col gap-0"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F26716]/15 border border-[#F26716]/30 text-[#F26716]">
              <Eye className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle className="text-base font-semibold text-[#F9F8F6]">
                User Profile Details
              </DialogTitle>
              <p className="text-[11px] text-[#8E8B94]">Account & Studio Governance Summary</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close user details"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-[#A1A1AA] hover:text-[#F9F8F6] hover:border-white/20 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Identity Hero */}
          <div className="rounded-2xl border border-white/10 bg-[#141419] p-5 space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16 ring-2 ring-[#F26716]/45 ring-offset-2 ring-offset-[#141419] shrink-0">
                {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName} />}
                <AvatarFallback className="bg-[#F26716]/18 text-[#F9F8F6] text-lg font-semibold">
                  {user.fullName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold text-[#F9F8F6] truncate">{user.fullName}</h3>
                  {isSelf && (
                    <span className="rounded-full bg-[#F26716]/20 border border-[#F26716]/40 px-2 py-0.5 text-[10px] font-semibold text-[#FFB07C]">
                      You
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9E9AA0] truncate">{user.email}</p>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#71717A] hover:text-[#D4D1CB] transition-colors cursor-pointer"
                >
                  <span>ID: {user.id.slice(0, 12)}…</span>
                  {copiedId ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.07]">
              <RoleBadge role={user.role} />
              <AccountStatusBadge status={user.status} />
              <EmailVerifiedBadge verified={user.isEmailVerified} />
              {isOwner && user.ownerProfile && (
                <ApprovalStatusBadge status={user.ownerProfile.verificationStatus} />
              )}
            </div>
          </div>

          {/* Account Metadata */}
          <div className="rounded-2xl border border-white/10 bg-[#141419] p-5 space-y-3.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E8B94]">
              Account Information
            </h4>
            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-[#8E8B94]">
                  <Mail className="h-3.5 w-3.5 text-[#71717A]" />
                  Email Address
                </dt>
                <dd className="text-[#F9F8F6] font-medium truncate">{user.email}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-[#8E8B94]">
                  <Phone className="h-3.5 w-3.5 text-[#71717A]" />
                  Phone
                </dt>
                <dd className="text-[#E4E0D8]">{user.phone || 'Not provided'}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-[#8E8B94]">
                  <Calendar className="h-3.5 w-3.5 text-[#71717A]" />
                  Registered (Dhaka)
                </dt>
                <dd className="text-[#E4E0D8] tabular-nums">
                  {formatDhakaDateTime(user.createdAt)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-[#8E8B94]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#71717A]" />
                  Email Verified At
                </dt>
                <dd className="text-[#E4E0D8] tabular-nums">
                  {user.emailVerifiedAt
                    ? formatDhakaDateTime(user.emailVerifiedAt)
                    : 'Not verified'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Studio Owner Profile & Rejection Reason */}
          {isOwner && (
            <div className="rounded-2xl border border-white/10 bg-[#141419] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E8B94]">
                  Studio Owner Verification
                </h4>
                {user.ownerProfile && (
                  <ApprovalStatusBadge status={user.ownerProfile.verificationStatus} />
                )}
              </div>

              {user.ownerProfile ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <Building2 className="h-4 w-4 text-[#F26716] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[#8E8B94] text-[11px]">Business Name</p>
                      <p className="text-sm font-medium text-[#F9F8F6] mt-0.5">
                        {user.ownerProfile.businessName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <MapPin className="h-4 w-4 text-[#71717A] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[#8E8B94] text-[11px]">Studio Address</p>
                      <p className="text-xs text-[#E4E0D8] mt-0.5">
                        {user.ownerProfile.businessAddress}
                      </p>
                    </div>
                  </div>

                  {user.ownerProfile.verifiedAt && (
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
                      <span className="text-[#8E8B94]">Approved At</span>
                      <span className="text-emerald-300 tabular-nums">
                        {formatDhakaDateTime(user.ownerProfile.verifiedAt)}
                      </span>
                    </div>
                  )}

                  {/* Rejection Reason Callout */}
                  {user.ownerProfile.verificationStatus === 'REJECTED' &&
                    user.ownerProfile.rejectionReason && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-rose-300">
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span>Rejection Reason</span>
                        </div>
                        <p className="text-xs text-rose-100 leading-relaxed">
                          {user.ownerProfile.rejectionReason}
                        </p>
                      </div>
                    )}
                </div>
              ) : (
                <p className="text-xs text-[#8E8B94]">
                  No studio owner profile has been initialized yet.
                </p>
              )}
            </div>
          )}

          {/* Guard Notice */}
          {(isSelf || isProtectedLastAdmin) && (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] px-4 py-3 text-xs text-amber-200/90 leading-relaxed">
              {isSelf
                ? 'Self-protection active: you cannot change your own role, approval, or account status.'
                : 'Last active admin guard: this administrator cannot be demoted or blocked until another active Admin exists.'}
            </div>
          )}
        </div>

        {/* Sticky Action Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#0B0B0E] space-y-2.5 shrink-0">
          {isOwner && !isSelf && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={user.ownerProfile?.verificationStatus === 'APPROVED'}
                onClick={() => onOpenOwnerApproval(user, 'APPROVED')}
                className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Approve Owner</span>
              </button>
              <button
                type="button"
                disabled={user.ownerProfile?.verificationStatus === 'REJECTED'}
                onClick={() => onOpenOwnerApproval(user, 'REJECTED')}
                className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-rose-500/12 hover:bg-rose-500/22 border border-rose-500/30 text-xs font-semibold text-rose-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Reject Owner</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!canModifyGovernance}
              onClick={() => onOpenChangeRole(user)}
              className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-white/12 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-[#F9F8F6] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <UserCog className="h-3.5 w-3.5 text-[#F26716]" />
              <span>Change Role</span>
            </button>

            <button
              type="button"
              disabled={!canModifyGovernance}
              onClick={() => onOpenBlockToggle(user)}
              className={
                user.status === 'ACTIVE'
                  ? 'inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-rose-500/35 bg-rose-500/12 hover:bg-rose-500/22 text-xs font-semibold text-rose-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
                  : 'inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
              }
            >
              {user.status === 'ACTIVE' ? (
                <>
                  <Ban className="h-3.5 w-3.5" />
                  <span>Block User</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Unblock User</span>
                </>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
