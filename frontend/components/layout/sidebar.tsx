'use client';

import {
  BadgeCheck,
  Building2,
  Camera,
  LayoutDashboard,
  Loader2,
  LogOut,
  Shield,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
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
  const { sidebarOpen, setSidebarOpen } = useAppStore();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  const navItems = [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard, visible: true },
    {
      name: 'My Studios & Rooms',
      href: '/dashboard/studios',
      icon: Building2,
      visible: user?.role === 'STUDIO_OWNER',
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
    { name: 'Profile', href: '/dashboard/profile', icon: UserCircle, visible: true },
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

  if (!sidebarOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className="fixed lg:static inset-y-0 left-0 z-50 w-[260px] shrink-0 flex flex-col border-r border-white/10 bg-[#0C0C0F]/95 backdrop-blur-xl h-full">
        <div className="h-16 flex items-center justify-between px-6 border-b border-white/10">
          <LensoraLogo href="/dashboard" size="sm" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pt-5 pb-2">
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.15em] text-[#C8C4BC]">
                <RoleIcon className="h-3.5 w-3.5 text-[#F26716]" />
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
            <p className="text-xs text-[#8E8B94] truncate">{user?.email || 'Loading account...'}</p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#71717A]">
            Workspace
          </p>
          {navItems.map((item) => {
            const isActive =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-[#F26716]/14 text-[#F9F8F6] border border-[#F26716]/40 shadow-[0_0_24px_-12px_rgba(242,103,22,0.6)]'
                    : 'text-[#A1A1AA] hover:text-[#F9F8F6] hover:bg-white/[0.04] border border-transparent'
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#F26716]' : '')} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-300 hover:text-rose-200 bg-rose-500/[0.07] hover:bg-rose-500/15 border border-rose-500/20 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {logoutMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            <span>{logoutMutation.isPending ? 'Logging out...' : 'Log out'}</span>
          </button>
          <p className="text-[11px] text-center text-[#71717A]">Lensora Dhaka • Asia/Dhaka</p>
        </div>
      </aside>
    </>
  );
}
