'use client';

import { Ban, Clock3, Shield, UserCheck, Users } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';
import type { AdminUsersStats } from '@/types/auth';

export type StatQuickFilter = 'ALL' | 'ACTIVE' | 'BLOCKED' | 'ADMIN' | 'PENDING_OWNERS';

interface UserStatsCardsProps {
  stats?: AdminUsersStats;
  isLoading: boolean;
  activeQuickFilter: StatQuickFilter | null;
  onSelectQuickFilter: (filter: StatQuickFilter) => void;
}

export function UserStatsCards({
  stats,
  isLoading,
  activeQuickFilter,
  onSelectQuickFilter,
}: UserStatsCardsProps) {
  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-[118px] rounded-2xl border border-white/8 bg-[#111114] p-5 flex flex-col justify-between animate-pulse"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 rounded bg-white/10" />
              <div className="h-8 w-8 rounded-xl bg-white/8" />
            </div>
            <div className="space-y-2">
              <div className="h-7 w-14 rounded bg-white/12" />
              <div className="h-2.5 w-24 rounded bg-white/6" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const activePct =
    stats.totalUsers > 0 ? Math.round((stats.activeUsers / stats.totalUsers) * 100) : 0;

  const cards: {
    id: StatQuickFilter;
    label: string;
    value: number;
    hint: string;
    icon: typeof Users;
    iconBox: string;
    dotColor: string;
  }[] = [
    {
      id: 'ALL',
      label: 'Total Users',
      value: stats.totalUsers,
      hint: `${stats.byRole.CREATOR} creators · ${stats.byRole.STUDIO_OWNER} owners`,
      icon: Users,
      iconBox: 'bg-white/[0.05] border-white/12 text-[#F5F2EB]',
      dotColor: 'bg-[#F5F2EB]',
    },
    {
      id: 'ACTIVE',
      label: 'Active Users',
      value: stats.activeUsers,
      hint: `${activePct}% of all accounts`,
      icon: UserCheck,
      iconBox: 'bg-emerald-500/12 border-emerald-500/25 text-emerald-400',
      dotColor: 'bg-emerald-400',
    },
    {
      id: 'BLOCKED',
      label: 'Blocked Users',
      value: stats.blockedUsers,
      hint: stats.blockedUsers > 0 ? 'Sessions revoked' : 'All accounts healthy',
      icon: Ban,
      iconBox: 'bg-rose-500/12 border-rose-500/25 text-rose-400',
      dotColor: 'bg-rose-400',
    },
    {
      id: 'ADMIN',
      label: 'Admins',
      value: stats.byRole.ADMIN,
      hint: `${stats.activeAdmins} active admin${stats.activeAdmins === 1 ? '' : 's'}`,
      icon: Shield,
      iconBox: 'bg-[#F26716]/14 border-[#F26716]/30 text-[#F26716]',
      dotColor: 'bg-[#F26716]',
    },
    {
      id: 'PENDING_OWNERS',
      label: 'Pending Approvals',
      value: stats.pendingOwners,
      hint: `${stats.approvedOwners} approved owner${stats.approvedOwners === 1 ? '' : 's'}`,
      icon: Clock3,
      iconBox: 'bg-amber-400/12 border-amber-400/30 text-amber-300',
      dotColor: 'bg-amber-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
      {cards.map((card) => {
        const Icon = card.icon;
        const isSelected = activeQuickFilter === card.id;
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectQuickFilter(card.id)}
            className={cn(
              'group text-left rounded-2xl border p-4 sm:p-5 transition-all duration-200 cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26716]/70',
              isSelected
                ? 'border-[#F26716]/60 bg-[#151417] shadow-[0_14px_34px_-20px_rgba(242,103,22,0.65)]'
                : 'border-white/10 bg-[#111114]/95 hover:border-white/20 hover:bg-[#141418]'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.13em] text-[#9E9AA0] group-hover:text-[#D4D1CB] transition-colors">
                <span className={cn('h-1.5 w-1.5 rounded-full', card.dotColor)} />
                {card.label}
              </span>
              <span
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-xl border shrink-0 transition-transform duration-200 group-hover:scale-105',
                  card.iconBox
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-3.5">
              <p className="text-[1.75rem] leading-none font-semibold tracking-tight tabular-nums text-[#F9F8F6]">
                {card.value}
              </p>
              <p className="text-[11px] text-[#7E7B85] mt-2 truncate">{card.hint}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
