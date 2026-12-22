'use client';

import { Loader2, LogOut, Menu, UserCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCurrentUser, useLogout } from '@/hooks/use-auth';
import { useAppStore } from '@/store/use-app-store';

const formatRoleLabel = (role?: string): string => {
  if (!role) return 'Member';
  return role
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
};

export function Header() {
  const { toggleSidebar } = useAppStore();
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  const displayName = user?.fullName || 'Lensora User';
  const displayEmail = user?.email || '';
  const roleLabel = formatRoleLabel(user?.role);
  const initials = displayName
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      toast.success('Logged out successfully.');
      router.replace('/login');
      router.refresh();
    } catch {
      router.replace('/login');
    }
  };

  return (
    <header className="h-16 border-b border-white/10 bg-[#09090B]/88 backdrop-blur-xl flex items-center justify-between px-4 sm:px-7 sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-[#D4D1CB] hover:text-[#F9F8F6] hover:border-white/20 transition-colors cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="hidden sm:flex items-center gap-2.5 pl-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F26716]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#9E9AA0]">
            Studio Workspace • Dhaka
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/profile"
          className="hidden md:inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#121216] hover:border-[#F26716]/45 px-3.5 py-1.5 text-xs text-[#E4E0D8] transition-colors"
        >
          <span className="font-medium">{displayName}</span>
          <span className="text-[#52525B]">•</span>
          <span className="text-[#F26716] font-medium">{roleLabel}</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          disabled={logoutMutation.isPending}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {logoutMutation.isPending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LogOut className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">Logout</span>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger className="relative h-9 w-9 rounded-full outline-none ring-1 ring-white/15 hover:ring-[#F26716]/60 transition-all cursor-pointer">
            <Avatar className="h-9 w-9">
              {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={displayName} />}
              <AvatarFallback className="bg-[#F26716]/18 text-[#F9F8F6] text-xs font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-60 rounded-2xl bg-[#141418] border border-white/12 text-[#F9F8F6] p-1.5 shadow-2xl"
            align="end"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal px-2.5 py-2">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none text-[#F9F8F6]">{displayName}</p>
                  {displayEmail && (
                    <p className="text-xs leading-none text-[#8E8B94] truncate">{displayEmail}</p>
                  )}
                  <p className="text-[11px] font-medium text-[#F26716] pt-0.5">{roleLabel}</p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="bg-white/10" />
            <DropdownMenuItem
              onClick={() => router.push('/dashboard/profile')}
              className="rounded-xl px-2.5 py-2 text-[#E4E0D8] focus:bg-white/10 focus:text-[#F9F8F6] cursor-pointer"
            >
              <UserCircle className="w-4 h-4 mr-2 text-[#F26716]" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/10" />
            <DropdownMenuItem
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="rounded-xl px-2.5 py-2 text-rose-300 focus:bg-rose-500/15 focus:text-rose-200 cursor-pointer"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
