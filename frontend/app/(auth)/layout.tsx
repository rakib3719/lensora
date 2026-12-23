import { ArrowLeft, CheckCircle2, Clock3, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import React from 'react';

import { LensoraLogo } from '@/components/brand/lensora-logo';

const STUDIO_HIGHLIGHTS = [
  { icon: ShieldCheck, label: 'Verified Dhaka Studios' },
  { icon: Clock3, label: '10-Min Instant Slot Hold' },
  { icon: CheckCircle2, label: 'Hourly BDT Pricing' },
] as const;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-[#0D0D0D] text-[#FAFAFA] flex flex-col lg:flex-row selection:bg-[#FF6B2C]/30 selection:text-[#FAFAFA]">
      {/* Left Cinematic Studio Showcase (Desktop) */}
      <aside className="hidden lg:flex lg:w-[50%] xl:w-[52%] p-5 xl:p-6 shrink-0">
        <div className="relative w-full h-[calc(100vh-2.5rem)] xl:h-[calc(100vh-3rem)] sticky top-5 xl:top-6 rounded-2xl overflow-hidden border border-[#292929] bg-[#171717] flex flex-col justify-between p-9 xl:p-11">
          <Image
            src="/images/auth-studio.jpg"
            alt="Warm creative photography studio in Dhaka lit by an amber octagonal softbox"
            fill
            priority
            sizes="(min-width: 1024px) 52vw, 100vw"
            className="object-cover object-center"
          />

          {/* Cinematic vignette gradients for editorial legibility */}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-[#0D0D0D]/45 to-[#0D0D0D]/60"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0D0D0D]/80 via-transparent to-transparent"
            aria-hidden="true"
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <LensoraLogo size="md" />
            <span className="inline-flex items-center gap-2 rounded-full border border-[#292929] bg-[#0D0D0D]/80 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#FAFAFA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B2C]" />
              Dhaka, BD
            </span>
          </div>

          {/* Bottom Editorial Hero Copy */}
          <div className="relative z-10 max-w-lg space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-3">
                <span className="h-[2px] w-8 bg-[#FF6B2C] rounded-full" />
                <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#D4D4D4]">
                  Studio Rentals • Dhaka
                </span>
              </div>

              <h2 className="text-4xl xl:text-[3.1rem] leading-[1.03] tracking-[-0.03em] text-[#FAFAFA] font-semibold">
                Find your
                <br />
                <span className="font-editorial italic font-normal text-[1.12em] tracking-[-0.01em] text-[#FAF7F2]">
                  creative space
                </span>
                <span className="text-[#FF6B2C]">.</span>
              </h2>

              <p className="text-[15px] leading-relaxed text-[#C3BDB7] max-w-md">
                Book curated photography, podcast, video, and music studios across Dhaka by the hour
                with live slot availability.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {STUDIO_HIGHLIGHTS.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-[#292929] bg-[#0D0D0D]/80 px-3.5 py-1.5 text-xs text-[#FAFAFA]"
                >
                  <Icon className="h-3.5 w-3.5 text-[#FF6B2C] shrink-0" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Right Auth Form Column */}
      <main className="relative flex-1 flex flex-col min-h-screen overflow-x-hidden">
        {/* Top Navigation Row */}
        <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-6 pb-2">
          <div className="lg:hidden">
            <LensoraLogo size="sm" />
          </div>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors rounded-full border border-[#292929] hover:border-[#404040] bg-[#171717] px-3.5 py-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </Link>
        </header>

        {/* Centered Auth Content */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-10 py-8 sm:py-10">
          <div className="w-full max-w-[440px]">{children}</div>
        </div>

        {/* Minimal Footer */}
        <footer className="relative z-10 px-6 sm:px-10 pb-6 pt-2 text-center text-xs text-[#737373]">
          © {new Date().getFullYear()} Lensora Dhaka. All times displayed in Asia/Dhaka (BST).
        </footer>
      </main>
    </div>
  );
}
