'use client';

import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  Info,
  Shield,
  UserCog,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import React, { useState } from 'react';

import { RoleBadge } from '@/components/admin/users/user-badges';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { AuthUser, UserRole } from '@/types/auth';

interface ChangeRoleDialogProps {
  user: AuthUser | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  onConfirm: (userId: string, nextRole: UserRole) => Promise<void>;
}

const ROLE_OPTIONS: {
  value: UserRole;
  title: string;
  description: string;
  icon: typeof Camera;
}[] = [
  {
    value: 'CREATOR',
    title: 'Creator',
    description: 'Browse studios, hold hourly slots, manage bookings and reviews.',
    icon: Camera,
  },
  {
    value: 'STUDIO_OWNER',
    title: 'Studio Owner',
    description: 'List studio rooms & manage schedules once approved by an Admin.',
    icon: Building2,
  },
  {
    value: 'ADMIN',
    title: 'Administrator',
    description: 'Full platform governance, owner approvals, and user moderation.',
    icon: Shield,
  },
];

export function ChangeRoleDialog({
  user,
  open,
  onOpenChange,
  isSubmitting,
  onConfirm,
}: ChangeRoleDialogProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(user?.role ?? 'CREATOR');
  const [confirmed, setConfirmed] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setConfirmed(false);
    }
    onOpenChange(nextOpen);
  };

  if (!user) return null;

  const isUnchanged = selectedRole === user.role;
  const canSubmit = !isUnchanged && confirmed && !isSubmitting;

  const handleSave = async () => {
    if (!canSubmit) return;
    await onConfirm(user.id, selectedRole);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-3xl border border-white/12 bg-[#121216] p-0 text-[#F9F8F6] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F26716]/15 border border-[#F26716]/35 text-[#F26716]">
              <UserCog className="h-5 w-5" />
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold tracking-tight text-[#F9F8F6]">
                Change Account Role
              </DialogTitle>
              <DialogDescription className="text-xs text-[#9E9AA0] mt-0.5">
                Assign a new permission level for this member.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          {/* Target User Summary + Current Role */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0B0B0E] p-3.5">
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
            <div className="text-right shrink-0 space-y-1">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#71717A]">Current</p>
              <RoleBadge role={user.role} />
            </div>
          </div>

          {/* Role Option Cards */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#D4D1CB]">Select new role</p>
            <div role="radiogroup" aria-label="Select new role" className="space-y-2">
              {ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isSelected = selectedRole === option.value;
                const isCurrent = user.role === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isSubmitting}
                    onClick={() => {
                      setSelectedRole(option.value);
                      setConfirmed(false);
                    }}
                    className={cn(
                      'w-full flex items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-all cursor-pointer',
                      isSelected
                        ? 'border-[#F26716] bg-[#F26716]/[0.10] shadow-[0_0_24px_-12px_rgba(242,103,22,0.7)]'
                        : 'border-white/10 bg-[#0D0D11] hover:border-white/20 hover:bg-[#141419]'
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-xl border shrink-0',
                        isSelected
                          ? 'bg-[#F26716] border-[#F26716] text-[#09090B]'
                          : 'bg-white/[0.04] border-white/10 text-[#C8C4BC]'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#F9F8F6]">{option.title}</span>
                        {isCurrent && (
                          <span className="rounded-full bg-white/[0.06] border border-white/12 px-2 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#9E9AA0] mt-0.5 leading-relaxed">
                        {option.description}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'mt-1 inline-flex h-5 w-5 items-center justify-center rounded-full border shrink-0',
                        isSelected
                          ? 'bg-[#F26716] border-[#F26716] text-[#09090B]'
                          : 'border-white/15'
                      )}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Studio Owner Approval Governance Notice */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] px-3.5 py-3 text-xs text-amber-200/90 leading-relaxed">
            <Info className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              Role changes do <strong>not</strong> automatically approve Studio Owners. Any newly
              assigned Studio Owner remains <strong>Pending</strong> until explicitly approved by an
              Administrator.
            </span>
          </div>

          {/* Admin Elevation Extra Caution */}
          {selectedRole === 'ADMIN' && user.role !== 'ADMIN' && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/25 bg-rose-500/[0.08] px-3.5 py-3 text-xs text-rose-200 leading-relaxed">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>
                Granting <strong>Administrator</strong> gives full control over user roles, owner
                approvals, and account moderation.
              </span>
            </div>
          )}

          {/* Confirmation Checkbox */}
          {!isUnchanged && (
            <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0B0B0E] p-3.5 text-xs text-[#D4D1CB] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/25 bg-[#121216] accent-[#F26716] cursor-pointer"
              />
              <span className="leading-relaxed">
                I confirm I want to change{' '}
                <strong className="text-[#F9F8F6]">{user.fullName}</strong>
                &apos;s role from{' '}
                <strong className="text-[#F9F8F6]">{user.role.replace('_', ' ')}</strong> to{' '}
                <strong className="text-[#F26716]">{selectedRole.replace('_', ' ')}</strong>. This
                action will be recorded in the audit log.
              </span>
            </label>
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
            disabled={!canSubmit}
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-xs font-semibold transition-colors shadow-[0_10px_28px_-12px_rgba(242,103,22,0.8)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSubmitting && <LensoraLoader size="xs" tone="current" />}
            <span>Confirm Role Change</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
