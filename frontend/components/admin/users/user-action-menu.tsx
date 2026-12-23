'use client';

import {
  Ban,
  CheckCircle2,
  Eye,
  MoreHorizontal,
  ShieldCheck,
  UserCog,
  XCircle,
} from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { AuthUser } from '@/types/auth';

interface UserActionMenuProps {
  user: AuthUser;
  isSelf: boolean;
  isProtectedLastAdmin: boolean;
  onViewDetails: (user: AuthUser) => void;
  onChangeRole: (user: AuthUser) => void;
  onToggleBlock: (user: AuthUser) => void;
  onApproveOwner: (user: AuthUser) => void;
  onRejectOwner: (user: AuthUser) => void;
}

export function UserActionMenu({
  user,
  isSelf,
  isProtectedLastAdmin,
  onViewDetails,
  onChangeRole,
  onToggleBlock,
  onApproveOwner,
  onRejectOwner,
}: UserActionMenuProps) {
  const isOwner = user.role === 'STUDIO_OWNER';
  const canModifyGovernance = !isSelf && !isProtectedLastAdmin;
  const guardReason = isSelf
    ? 'Your account'
    : isProtectedLastAdmin
      ? 'Last active admin'
      : undefined;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Actions for ${user.fullName}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-[#B4B0A8] hover:text-[#F9F8F6] hover:border-white/25 hover:bg-white/[0.08] transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#F26716]/70 cursor-pointer"
      >
        <MoreHorizontal className="h-4 w-4" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-56 rounded-2xl border border-white/12 bg-[#141418] p-1.5 text-[#F9F8F6] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.9)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#71717A]">
            Member Actions
          </DropdownMenuLabel>

          <DropdownMenuItem
            onClick={() => onViewDetails(user)}
            className="rounded-xl px-2.5 py-2 text-xs font-medium text-[#E4E0D8] focus:bg-white/[0.08] focus:text-[#F9F8F6] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5 text-[#9E9AA0]" />
            <span>View Details</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            disabled={!canModifyGovernance}
            onClick={() => onChangeRole(user)}
            className="rounded-xl px-2.5 py-2 text-xs font-medium text-[#E4E0D8] focus:bg-white/[0.08] focus:text-[#F9F8F6] cursor-pointer"
          >
            <UserCog className="h-3.5 w-3.5 text-[#F26716]" />
            <span className="flex-1">Change Role</span>
            {guardReason && <span className="text-[10px] text-[#71717A]">{guardReason}</span>}
          </DropdownMenuItem>
        </DropdownMenuGroup>

        {isOwner && !isSelf && (
          <>
            <DropdownMenuSeparator className="my-1.5 bg-white/10" />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#71717A]">
                Studio Owner Review
              </DropdownMenuLabel>

              {user.ownerProfile?.verificationStatus !== 'APPROVED' && (
                <DropdownMenuItem
                  onClick={() => onApproveOwner(user)}
                  className="rounded-xl px-2.5 py-2 text-xs font-medium text-emerald-300 focus:bg-emerald-500/15 focus:text-emerald-200 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Approve Studio Owner</span>
                </DropdownMenuItem>
              )}

              {user.ownerProfile?.verificationStatus !== 'REJECTED' && (
                <DropdownMenuItem
                  onClick={() => onRejectOwner(user)}
                  className="rounded-xl px-2.5 py-2 text-xs font-medium text-rose-300 focus:bg-rose-500/15 focus:text-rose-200 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5 text-rose-400" />
                  <span>Reject Studio Owner</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </>
        )}

        <DropdownMenuSeparator className="my-1.5 bg-white/10" />

        <DropdownMenuGroup>
          {user.status === 'ACTIVE' ? (
            <DropdownMenuItem
              disabled={!canModifyGovernance}
              onClick={() => onToggleBlock(user)}
              className="rounded-xl px-2.5 py-2 text-xs font-medium text-rose-300 focus:bg-rose-500/15 focus:text-rose-200 cursor-pointer"
            >
              <Ban className="h-3.5 w-3.5 text-rose-400" />
              <span className="flex-1">Block User</span>
              {guardReason && <span className="text-[10px] text-[#71717A]">{guardReason}</span>}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              disabled={!canModifyGovernance}
              onClick={() => onToggleBlock(user)}
              className="rounded-xl px-2.5 py-2 text-xs font-medium text-emerald-300 focus:bg-emerald-500/15 focus:text-emerald-200 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Unblock User</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
