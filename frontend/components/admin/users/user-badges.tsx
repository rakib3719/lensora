'use client';

import {
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  Clock3,
  MailWarning,
  Shield,
  XCircle,
} from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';
import type { UserRole, UserStatus, VerificationStatus } from '@/types/auth';

export function RoleBadge({ role, className }: { role: UserRole; className?: string }) {
  const styles: Record<UserRole, { label: string; icon: typeof Shield; classes: string }> = {
    ADMIN: {
      label: 'Admin',
      icon: Shield,
      classes: 'border-[#F26716]/40 bg-[#F26716]/12 text-[#FFB07C]',
    },
    STUDIO_OWNER: {
      label: 'Studio Owner',
      icon: Building2,
      classes: 'border-[#F5F2EB]/20 bg-[#F5F2EB]/[0.07] text-[#F5F2EB]',
    },
    CREATOR: {
      label: 'Creator',
      icon: Camera,
      classes: 'border-sky-400/25 bg-sky-400/[0.08] text-sky-300',
    },
  };

  const { label, icon: Icon, classes } = styles[role];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tracking-[-0.01em] whitespace-nowrap',
        classes,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function AccountStatusBadge({
  status,
  className,
}: {
  status: UserStatus;
  className?: string;
}) {
  const isActive = status === 'ACTIVE';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        isActive
          ? 'border-emerald-500/25 bg-emerald-500/[0.09] text-emerald-300'
          : 'border-rose-500/30 bg-rose-500/12 text-rose-300',
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full shrink-0',
          isActive ? 'bg-emerald-400' : 'bg-rose-400'
        )}
      />
      <span>{isActive ? 'Active' : 'Blocked'}</span>
    </span>
  );
}

export function ApprovalStatusBadge({
  status,
  className,
}: {
  status: VerificationStatus;
  className?: string;
}) {
  const styles: Record<
    VerificationStatus,
    { label: string; icon: typeof Clock3; classes: string }
  > = {
    PENDING: {
      label: 'Pending',
      icon: Clock3,
      classes: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    },
    APPROVED: {
      label: 'Approved',
      icon: CheckCircle2,
      classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    },
    REJECTED: {
      label: 'Rejected',
      icon: XCircle,
      classes: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    },
  };

  const { label, icon: Icon, classes } = styles[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        classes,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function EmailVerifiedBadge({
  verified,
  compact = false,
}: {
  verified: boolean;
  compact?: boolean;
}) {
  if (verified) {
    return (
      <span
        title="Email verified"
        className={cn(
          'inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400/90',
          !compact && 'rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5'
        )}
      >
        <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
        <span>Verified</span>
      </span>
    );
  }

  return (
    <span
      title="Email unverified"
      className={cn(
        'inline-flex items-center gap-1 text-[11px] font-medium text-amber-300/90',
        !compact && 'rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-0.5'
      )}
    >
      <MailWarning className="h-3.5 w-3.5 shrink-0" />
      <span>Unverified</span>
    </span>
  );
}
