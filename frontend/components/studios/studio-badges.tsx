'use client';

import { Ban, CheckCircle2, Clock3, FileEdit, PauseCircle, XCircle } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';
import type { AvailabilityRuleItem, StudioStatus } from '@/types/studio';

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const STATIC_STUDIO_CATEGORIES = [
  {
    slug: 'photography-studio',
    name: 'Photography Studio',
    description: 'Cyclorama walls, portrait lighting setups, and commercial shoot spaces.',
  },
  {
    slug: 'podcast-studio',
    name: 'Podcast Studio',
    description: 'Acoustically treated rooms with multi-mic chains and video podcast rigs.',
  },
  {
    slug: 'music-recording-studio',
    name: 'Music Recording Studio',
    description: 'Vocal booths, tracking rooms, and treated control suites for music production.',
  },
  {
    slug: 'video-production-studio',
    name: 'Video Production Studio',
    description: 'Multi-camera sets, green screens, and cinema lighting grids.',
  },
  {
    slug: 'content-creation-studio',
    name: 'Content Creation Studio',
    description: 'Creator-friendly aesthetic sets for reels, YouTube, and brand campaigns.',
  },
  {
    slug: 'rehearsal-studio',
    name: 'Rehearsal Studio',
    description: 'Sound-isolated spaces equipped for bands, performers, and stage prep.',
  },
] as const;

export const DHAKA_AREAS = [
  'Banani',
  'Gulshan',
  'Dhanmondi',
  'Uttara',
  'Mirpur',
  'Mohammadpur',
  'Mohakhali',
  'Bashundhara R/A',
  'Baridhara',
  'Badda',
  'Tejgaon',
  'Panthapath',
  'Niketan',
] as const;

export const formatBdtFromMinor = (minorUnits: number, currency = 'USD'): string => {
  const major = minorUnits / 100;
  const formatted = new Intl.NumberFormat('en-BD', {
    maximumFractionDigits: major % 1 === 0 ? 0 : 2,
  }).format(major);
  return currency === 'USD' ? `$${formatted}` : currency === 'BDT' ? `৳${formatted}` : `${currency} ${formatted}`;
};

export const summarizeWeeklySchedule = (rules: AvailabilityRuleItem[]): string => {
  if (!rules || rules.length === 0) {
    return 'Schedule not configured';
  }
  const activeRules = rules.filter((r) => r.isActive);
  if (activeRules.length === 0) {
    return 'Closed all week';
  }
  const sample = activeRules[0];
  const hours = `${sample.startTime}–${sample.endTime}`;

  if (activeRules.length === 7) {
    return `All 7 days · ${hours}`;
  }

  const offDays = rules
    .filter((r) => !r.isActive)
    .map((r) => WEEKDAY_SHORT[r.dayOfWeek])
    .filter(Boolean);

  return offDays.length > 0
    ? `${activeRules.length} days · Off: ${offDays.join(', ')} · ${hours}`
    : `${activeRules.length} days · ${hours}`;
};

export function StudioStatusBadge({
  status,
  className,
}: {
  status: StudioStatus;
  className?: string;
}) {
  const config: Record<StudioStatus, { label: string; icon: typeof Clock3; classes: string }> = {
    DRAFT: {
      label: 'Draft',
      icon: FileEdit,
      classes: 'border-white/15 bg-white/[0.05] text-[#C8C4BC]',
    },
    PENDING: {
      label: 'Pending Review',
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
    SUSPENDED: {
      label: 'Suspended',
      icon: PauseCircle,
      classes: 'border-rose-500/35 bg-rose-500/15 text-rose-200',
    },
  };

  const { label, icon: Icon, classes } = config[status];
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

export function RoomStatusBadge({
  isActive,
  isBlockedByAdmin,
}: {
  isActive: boolean;
  isBlockedByAdmin: boolean;
}) {
  if (isBlockedByAdmin) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200 whitespace-nowrap">
        <Ban className="h-3 w-3 text-rose-400" />
        Blocked by Admin
      </span>
    );
  }

  if (isActive) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Active
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-[#A1A1AA] whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-[#71717A]" />
      Inactive
    </span>
  );
}
