'use client';

import { Building2, Camera, Check } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';
import type { PublicSignupRole } from '@/types/auth';

interface RoleSelectorProps {
  value: PublicSignupRole;
  onChange: (role: PublicSignupRole) => void;
  variant?: 'cards' | 'compact';
  disabled?: boolean;
}

const ROLES: {
  value: PublicSignupRole;
  title: string;
  shortTitle: string;
  description: string;
  icon: typeof Camera;
}[] = [
  {
    value: 'CREATOR',
    title: 'Creator',
    shortTitle: 'Creator',
    description: 'Book studios by the hour',
    icon: Camera,
  },
  {
    value: 'STUDIO_OWNER',
    title: 'Studio Owner',
    shortTitle: 'Studio Owner',
    description: 'List & manage your studio',
    icon: Building2,
  },
];

export function RoleSelector({
  value,
  onChange,
  variant = 'cards',
  disabled = false,
}: RoleSelectorProps) {
  if (variant === 'compact') {
    return (
      <div
        role="radiogroup"
        aria-label="Account role for Google sign-in"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#111114] border border-white/10"
      >
        {ROLES.map((role) => {
          const Icon = role.icon;
          const isSelected = value === role.value;
          return (
            <button
              key={role.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(role.value)}
              className={cn(
                'inline-flex items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-medium transition-all duration-200 cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26716]/70',
                isSelected
                  ? 'bg-[#F26716]/15 text-[#F9F8F6] border border-[#F26716]/50 shadow-[0_0_20px_-6px_rgba(242,103,22,0.45)]'
                  : 'text-[#A1A1AA] hover:text-[#F9F8F6] border border-transparent'
              )}
            >
              <Icon
                className={cn('h-3.5 w-3.5', isSelected ? 'text-[#F26716]' : 'text-[#71717A]')}
              />
              <span>{role.shortTitle}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label="Choose your account type" className="grid grid-cols-2 gap-3">
      {ROLES.map((role) => {
        const Icon = role.icon;
        const isSelected = value === role.value;
        return (
          <button
            key={role.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onChange(role.value)}
            className={cn(
              'relative flex flex-col items-start text-left rounded-2xl p-3.5 transition-all duration-200 cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26716]/70',
              isSelected
                ? 'bg-[#F26716]/[0.11] border border-[#F26716] shadow-[0_0_28px_-10px_rgba(242,103,22,0.55)]'
                : 'bg-[#121215] border border-white/10 hover:border-white/20 hover:bg-[#16161A]'
            )}
          >
            <div className="w-full flex items-center justify-between mb-2">
              <span
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors',
                  isSelected
                    ? 'bg-[#F26716] border-[#F26716] text-[#09090B]'
                    : 'bg-white/[0.04] border-white/10 text-[#C7C2B9]'
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span
                className={cn(
                  'inline-flex h-5 w-5 items-center justify-center rounded-full border transition-all',
                  isSelected
                    ? 'bg-[#F26716] border-[#F26716] text-[#09090B]'
                    : 'border-white/15 bg-transparent'
                )}
              >
                {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
            </div>
            <span className="text-sm font-semibold text-[#F9F8F6] leading-snug">{role.title}</span>
            <span className="text-xs text-[#9E9AA0] mt-0.5 leading-snug">{role.description}</span>
          </button>
        );
      })}
    </div>
  );
}
