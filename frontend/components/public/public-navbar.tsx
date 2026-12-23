'use client';

import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import { LensoraLogo } from '@/components/brand/lensora-logo';
import { useCurrentUser } from '@/hooks/use-auth';

export function PublicNavbar() {
  const { data: user } = useCurrentUser();

  const dashboardHref =
    user?.role === 'ADMIN'
      ? '/dashboard/users'
      : user?.role === 'STUDIO_OWNER'
        ? '/dashboard/studios'
        : '/dashboard/bookings';

  return (
    <header className="sticky top-0 z-40 border-b border-[#292929]/80 bg-[#0D0D0D]/95 backdrop-blur-md">
      <div className="max-w-[1400px] mx-auto h-16 px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-4">
        <LensoraLogo href="/" size="md" />

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#A3A3A3]"
        >
          <Link href="/explore" className="hover:text-[#FAFAFA] transition-colors">
            Explore studios
          </Link>
          <Link href="/#how-it-works" className="hover:text-[#FAFAFA] transition-colors">
            How it works
          </Link>
          <Link
            href="/register?role=STUDIO_OWNER"
            className="hover:text-[#FAFAFA] transition-colors"
          >
            List your studio
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <Link
              href={dashboardHref}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold transition-colors"
            >
              <span>Open Dashboard</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-[#D4D4D4] hover:text-[#FAFAFA] px-3 py-1.5 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#FAF7F2] hover:bg-white text-[#0D0D0D] text-xs font-semibold transition-colors"
              >
                <span>Sign up</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
