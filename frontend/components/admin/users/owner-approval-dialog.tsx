'use client';

import { Building2, CheckCircle2, MapPin, XCircle } from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import React, { useState } from 'react';

import { ApprovalStatusBadge } from '@/components/admin/users/user-badges';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { AuthUser, VerificationStatus } from '@/types/auth';

const QUICK_REJECTION_REASONS = [
  'Studio address in Dhaka could not be verified.',
  'Incomplete business profile or missing studio details.',
  'Duplicate studio owner application detected.',
] as const;

interface OwnerApprovalDialogProps {
  user: AuthUser | null;
  mode: 'APPROVED' | 'REJECTED';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  onConfirm: (
    userId: string,
    verificationStatus: VerificationStatus,
    rejectionReason?: string
  ) => Promise<void>;
}

export function OwnerApprovalDialog({
  user,
  mode,
  open,
  onOpenChange,
  isSubmitting,
  onConfirm,
}: OwnerApprovalDialogProps) {
  const [reason, setReason] = useState(user?.ownerProfile?.rejectionReason ?? '');
  const [validationError, setValidationError] = useState('');

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setValidationError('');
    }
    onOpenChange(nextOpen);
  };

  if (!user) return null;

  const isApprove = mode === 'APPROVED';

  const handleSubmit = async () => {
    if (isSubmitting) return;

    if (!isApprove) {
      const trimmed = reason.trim();
      if (trimmed.length < 5) {
        setValidationError('Please enter a clear rejection reason (at least 5 characters).');
        return;
      }
      if (trimmed.length > 300) {
        setValidationError('Rejection reason must be 300 characters or fewer.');
        return;
      }
      setValidationError('');
      await onConfirm(user.id, 'REJECTED', trimmed);
      return;
    }

    await onConfirm(user.id, 'APPROVED');
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[480px] rounded-3xl border border-white/12 bg-[#121216] p-0 text-[#F9F8F6] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span
              className={
                isApprove
                  ? 'inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400'
                  : 'inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400'
              }
            >
              {isApprove ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold tracking-tight text-[#F9F8F6]">
                {isApprove ? 'Approve Studio Owner' : 'Reject Studio Owner'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#9E9AA0] mt-0.5">
                {isApprove
                  ? 'Verify this studio business to unlock listing and room management.'
                  : 'Provide a clear reason so the owner knows what needs attention.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* Owner & Studio Business Summary */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0B0E] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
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
              {user.ownerProfile && (
                <ApprovalStatusBadge status={user.ownerProfile.verificationStatus} />
              )}
            </div>

            {user.ownerProfile && (
              <div className="pt-2.5 border-t border-white/[0.07] space-y-1.5 text-xs text-[#C8C4BC]">
                <div className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-[#F26716] shrink-0" />
                  <span className="font-medium text-[#F9F8F6]">
                    {user.ownerProfile.businessName}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#9E9AA0]">
                  <MapPin className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                  <span>{user.ownerProfile.businessAddress}</span>
                </div>
              </div>
            )}
          </div>

          {isApprove ? (
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4 text-xs text-emerald-200/90 leading-relaxed">
              Approving <strong className="text-emerald-100">{user.fullName}</strong> marks their
              Studio Owner profile as <strong className="text-emerald-100">Approved</strong>, clears
              any prior rejection reason, and records an audit entry.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="owner-reject-reason" className="font-medium text-[#D4D1CB]">
                  Rejection reason <span className="text-rose-400">*</span>
                </label>
                <span className="text-[11px] tabular-nums text-[#71717A]">{reason.length}/300</span>
              </div>

              <textarea
                id="owner-reject-reason"
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="Explain why this studio owner application is being rejected..."
                className="w-full rounded-2xl bg-[#09090B] border border-white/12 p-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-500/20 resize-none"
              />

              {validationError && <p className="text-xs text-rose-400">{validationError}</p>}

              {/* Quick Reason Chips */}
              <div className="space-y-1.5">
                <p className="text-[11px] text-[#71717A]">Quick templates:</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REJECTION_REASONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setReason(preset);
                        setValidationError('');
                      }}
                      className="text-left rounded-full border border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06] px-3 py-1 text-[11px] text-[#C8C4BC] transition-colors cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-white/10 bg-[#0D0D10]">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleOpenChange(false)}
            className="h-10 px-4 rounded-xl border border-white/12 bg-transparent hover:bg-white/[0.05] text-xs font-medium text-[#D4D1CB] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting || (!isApprove && reason.trim().length < 5)}
            onClick={handleSubmit}
            className={
              isApprove
                ? 'inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#09090B] text-xs font-semibold transition-colors shadow-[0_10px_28px_-12px_rgba(16,185,129,0.8)] disabled:opacity-40 cursor-pointer'
                : 'inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors shadow-[0_10px_28px_-12px_rgba(244,63,94,0.8)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
            }
          >
            {isSubmitting && <LensoraLoader size="xs" tone="current" />}
            <span>{isApprove ? 'Approve Studio Owner' : 'Confirm Rejection'}</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
