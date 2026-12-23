'use client';

import {
  BadgeCheck,
  Banknote,
  Building2,
  CalendarCheck2,
  Camera,
  Compass,
  LayoutDashboard,
  LogOut,
  PlusSquare,
  Shield,
  UserCircle,
  Users,
  WalletCards,
  CreditCard,
  X,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { LensoraLogo } from '@/components/brand/lensora-logo';
import { useCurrentUser, useLogout } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/use-app-store';

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { mobileSidebarOpen, desktopSidebarCollapsed, setMobileSidebarOpen } = useAppStore();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  const navItems = [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard, visible: true },
    {
      name: 'Payments',
      href: '/dashboard/payments',
      icon: CreditCard,
      visible: true,
    },
    {
      name: 'Wallet & Withdrawals',
      href: '/dashboard/wallet',
      icon: WalletCards,
      visible: user?.role === 'STUDIO_OWNER',
    },
    {
      name: 'Explore Studios',
      href: '/explore',
      icon: Compass,
      visible: user?.role === 'CREATOR',
    },
    {
      name:
        user?.role === 'ADMIN'
          ? 'All Bookings'
          : user?.role === 'STUDIO_OWNER'
            ? 'Studio Bookings'
            : 'My Bookings',
      href: '/dashboard/bookings',
      icon: CalendarCheck2,
      visible: true,
    },
    {
      name: 'My Studios & Rooms',
      href: '/dashboard/studios',
      icon: Building2,
      visible: user?.role === 'STUDIO_OWNER',
    },
    {
      name: 'List New Studio',
      href: '/dashboard/studios/new',
      icon: PlusSquare,
      visible:
        user?.role === 'STUDIO_OWNER' && user.ownerProfile?.verificationStatus === 'APPROVED',
    },
    {
      name: 'User Management',
      href: '/dashboard/users',
      icon: Users,
      visible: user?.role === 'ADMIN',
    },
    {
      name: 'Studios & Rooms',
      href: '/dashboard/admin/studios',
      icon: Building2,
      visible: user?.role === 'ADMIN',
    },
    {
      name: 'Withdrawals',
      href: '/dashboard/admin/withdrawals',
      icon: Banknote,
      visible: user?.role === 'ADMIN',
    },
    { name: 'Profile & Security', href: '/dashboard/profile', icon: UserCircle, visible: true },
  ].filter((item) => item.visible);

  const RoleIcon =
    user?.role === 'ADMIN' ? Shield : user?.role === 'STUDIO_OWNER' ? Building2 : Camera;

  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Administrator'
      : user?.role === 'STUDIO_OWNER'
        ? 'Studio Owner'
        : 'Creator';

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
    <>
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace navigation"
        className={cn(
          'fixed lg:static inset-y-0 left-0 z-50 w-[264px] shrink-0 flex flex-col border-r border-[#292929] bg-[#111111] h-full transition-transform duration-200 ease-out',
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          desktopSidebarCollapsed && 'lg:hidden'
        )}
      >
        <div className="h-16 flex items-center justify-between px-6 border-b border-[#292929]">
          <LensoraLogo href="/" size="sm" />
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-[#A3A3A3] hover:text-[#FAFAFA] hover:bg-white/5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pt-5 pb-2">
          <div className="rounded-xl border border-[#292929] bg-[#171717] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#D4D4D4]">
                <RoleIcon className="h-3.5 w-3.5 text-[#FF6B2C]" />
                {roleLabel}
              </span>
              {user?.isEmailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <BadgeCheck className="h-3 w-3" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-amber-500/12 border border-amber-500/25 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                  Unverified
                </span>
              )}
            </div>
            <p className="text-xs text-[#A3A3A3] truncate">{user?.email}</p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#737373]">
            Workspace
          </p>
          {navItems.map((item) => {
            const isActive =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : item.href === '/dashboard/studios'
                  ? pathname === '/dashboard/studios'
                  : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileSidebarOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-[#FF6B2C]/14 text-[#FAFAFA] border border-[#FF6B2C]/45'
                    : 'text-[#A3A3A3] hover:text-[#FAFAFA] hover:bg-[#1C1C1C] border border-transparent'
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#FF6B2C]' : '')} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#292929] space-y-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-300 hover:text-rose-200 bg-rose-500/[0.07] hover:bg-rose-500/15 border border-rose-500/20 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {logoutMutation.isPending ? (
              <LensoraLoader size="sm" tone="current" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            <span>{logoutMutation.isPending ? 'Signing out...' : 'Sign out'}</span>
          </button>
          <p className="text-[11px] text-center text-[#737373]">Lensora Dhaka • Asia/Dhaka</p>
        </div>
      </aside>
    </>
  );
}
