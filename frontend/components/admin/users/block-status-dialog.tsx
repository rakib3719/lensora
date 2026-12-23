'use client';

import { Ban, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import React from 'react';

import {
  AccountStatusBadge,
  ApprovalStatusBadge,
  RoleBadge,
} from '@/components/admin/users/user-badges';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { AuthUser, UserStatus } from '@/types/auth';

interface BlockStatusDialogProps {
  user: AuthUser | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  onConfirm: (userId: string, nextStatus: UserStatus) => Promise<void>;
}

export function BlockStatusDialog({
  user,
  open,
  onOpenChange,
  isSubmitting,
  onConfirm,
}: BlockStatusDialogProps) {
  if (!user) return null;

  const isBlocking = user.status === 'ACTIVE';
  const nextStatus: UserStatus = isBlocking ? 'BLOCKED' : 'ACTIVE';

  const handleConfirm = async () => {
    if (isSubmitting) return;
    await onConfirm(user.id, nextStatus);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px] rounded-3xl border border-white/12 bg-[#121216] p-0 text-[#F9F8F6] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span
              className={
                isBlocking
                  ? 'inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400'
                  : 'inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400'
              }
            >
              {isBlocking ? <Ban className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold tracking-tight text-[#F9F8F6]">
                {isBlocking ? 'Block User Account' : 'Unblock User Account'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#9E9AA0] mt-0.5">
                {isBlocking
                  ? 'Immediately revoke access and terminate all active sessions.'
                  : 'Restore account access under existing role and approval rules.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* User Summary */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0B0E] p-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10 border border-white/12 shrink-0">
                {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName} />}
                <AvatarFallback className="bg-[#F26716]/15 text-[#F9F8F6] text-xs font-semibold">
                  {user.fullName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#F9F8F6] truncate">{user.fullName}</p>
                <p className="text-xs text-[#8E8B94] truncate">{user.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.07]">
              <RoleBadge role={user.role} />
              <AccountStatusBadge status={user.status} />
              {user.role === 'STUDIO_OWNER' && user.ownerProfile && (
                <ApprovalStatusBadge status={user.ownerProfile.verificationStatus} />
              )}
            </div>
          </div>

          {/* Impact Breakdown */}
          {isBlocking ? (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.07] p-4 space-y-2.5 text-xs text-rose-100/90">
              <div className="flex items-center gap-2 font-semibold text-rose-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>What happens when you block this user</span>
              </div>
              <ul className="space-y-1.5 text-rose-200/85 list-disc list-inside leading-relaxed">
                <li>All active access tokens are denied on the very next private API request.</li>
                <li>All refresh token sessions are permanently revoked across every device.</li>
                <li>Email/password and Google sign-in are blocked until an Admin unblocks them.</li>
              </ul>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4 space-y-2 text-xs text-emerald-100/90 leading-relaxed">
              <div className="flex items-center gap-2 font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Access restoration summary</span>
              </div>
              <p className="text-emerald-200/85">
                <strong>{user.fullName}</strong> will be able to sign in again immediately.
                {user.role === 'STUDIO_OWNER' && user.ownerProfile
                  ? ` Their Studio Owner approval status remains ${user.ownerProfile.verificationStatus} and will continue to govern studio publishing permissions.`
                  : ' Their existing role and permissions will be restored.'}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-white/10 bg-[#0D0D10]">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="h-10 px-4 rounded-xl border border-white/12 bg-transparent hover:bg-white/[0.05] text-xs font-medium text-[#D4D1CB] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className={
              isBlocking
                ? 'inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors shadow-[0_10px_28px_-12px_rgba(244,63,94,0.8)] disabled:opacity-50 cursor-pointer'
                : 'inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#09090B] text-xs font-semibold transition-colors shadow-[0_10px_28px_-12px_rgba(16,185,129,0.8)] disabled:opacity-50 cursor-pointer'
            }
          >
            {isSubmitting && <LensoraLoader size="xs" tone="current" />}
            <span>{isBlocking ? 'Confirm Block User' : 'Restore User Access'}</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
