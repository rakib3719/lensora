'use client';

import { ChevronRight, Home, LogOut, Menu, PanelLeft, UserCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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

const BREADCRUMB_LABELS: Record<string, string> = {
  dashboard: 'Overview',
  studios: 'Studios & Rooms',
  new: 'New Studio',
  users: 'Users',
  admin: 'Admin',
  profile: 'Profile & Security',
  payments: 'Payments',
  wallet: 'Wallet & Withdrawals',
  withdrawals: 'Withdrawals',
};

export function Header() {
  const { toggleMobileSidebar, toggleDesktopSidebar } = useAppStore();
  const pathname = usePathname();
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  const displayName = user?.fullName || 'Lensora Member';
  const displayEmail = user?.email || '';
  const roleLabel = formatRoleLabel(user?.role);
  const initials = displayName
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbs = segments.map((seg, idx) => ({
    label: BREADCRUMB_LABELS[seg] ?? seg,
    href: '/' + segments.slice(0, idx + 1).join('/'),
    isLast: idx === segments.length - 1,
  }));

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
    <header className="h-16 shrink-0 border-b border-[#292929] bg-[#0D0D0D]/95 backdrop-blur-md flex items-center justify-between px-4 sm:px-7 z-30">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#292929] bg-[#171717] text-[#FAFAFA] hover:border-[#404040] transition-colors cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={toggleDesktopSidebar}
          aria-label="Toggle sidebar"
          className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#292929] bg-[#171717] text-[#A3A3A3] hover:text-[#FAFAFA] hover:border-[#404040] transition-colors cursor-pointer"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors"
            title="Lensora Home"
          >
            <Home className="h-3.5 w-3.5" />
          </Link>
          {breadcrumbs.map((crumb) => (
            <div key={crumb.href} className="flex items-center gap-1.5 min-w-0">
              <ChevronRight className="h-3.5 w-3.5 text-[#525252] shrink-0" />
              {crumb.isLast ? (
                <span className="font-medium text-[#FAFAFA] truncate">{crumb.label}</span>
              ) : (
                <Link
                  href={crumb.href}
                  className="text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors truncate"
                >
                  {crumb.label}
                </Link>
              )}
            </div>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/profile"
          className="hidden md:inline-flex items-center gap-2 rounded-full border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/50 px-3.5 py-1.5 text-xs text-[#FAFAFA] transition-colors"
        >
          <span className="font-medium">{displayName}</span>
          <span className="text-[#525252]">•</span>
          <span className="text-[#FF6B2C] font-medium">{roleLabel}</span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Open account menu"
            className="relative h-9 w-9 rounded-full outline-none ring-1 ring-[#292929] hover:ring-[#FF6B2C]/70 transition-all cursor-pointer"
          >
            <Avatar className="h-9 w-9">
              {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={displayName} />}
              <AvatarFallback className="bg-[#FF6B2C]/18 text-[#FAFAFA] text-xs font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-60 rounded-xl bg-[#171717] border border-[#292929] text-[#FAFAFA] p-1.5 shadow-2xl"
            align="end"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal px-2.5 py-2">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none text-[#FAFAFA]">{displayName}</p>
                  {displayEmail && (
                    <p className="text-xs leading-none text-[#A3A3A3] truncate">{displayEmail}</p>
                  )}
                  <p className="text-[11px] font-medium text-[#FF6B2C] pt-0.5">{roleLabel}</p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="bg-[#292929]" />
            <DropdownMenuItem
              onClick={() => router.push('/dashboard/profile')}
              className="rounded-lg px-2.5 py-2 text-[#FAFAFA] focus:bg-[#242424] focus:text-[#FAFAFA] cursor-pointer"
            >
              <UserCircle className="w-4 h-4 mr-2 text-[#FF6B2C]" />
              Profile &amp; Security
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-[#292929]" />
            <DropdownMenuItem
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="rounded-lg px-2.5 py-2 text-rose-300 focus:bg-rose-500/15 focus:text-rose-200 cursor-pointer"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
