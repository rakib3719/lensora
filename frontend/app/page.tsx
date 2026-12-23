'use client';

import {
  ArrowUpRight,
  Calendar,
  Camera,
  CheckCircle2,
  Clock3,
  MapPin,
  Mic,
  Music2,
  Search,
  ShieldCheck,
  Video,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

import { PublicNavbar } from '@/components/public/public-navbar';
import { StudioCard } from '@/components/public/studio-card';
import { DHAKA_AREAS } from '@/components/studios/studio-badges';
import { usePublicStudios, useStudioCategories } from '@/hooks/use-studios';

const CATEGORY_ICONS: Record<string, typeof Camera> = {
  'photography-studio': Camera,
  'podcast-studio': Mic,
  'music-recording-studio': Music2,
  'video-production-studio': Video,
};

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose space & hours',
    description:
      'Filter verified Dhaka studios by neighborhood, room capacity, equipment, and hourly BDT rates.',
    icon: MapPin,
  },
  {
    step: '02',
    title: 'Hold slots for 10 minutes',
    description:
      'Lock consecutive Asia/Dhaka hours atomically so no other creator can double-book your session.',
    icon: Clock3,
  },
  {
    step: '03',
    title: 'Create on schedule',
    description:
      'Complete verified checkout, receive instant confirmation & PDF receipt, and arrive shoot-ready.',
    icon: CheckCircle2,
  },
] as const;

export default function HomePage() {
  const router = useRouter();
  const { data: categories = [], isLoading: categoriesLoading } = useStudioCategories();
  const { data: featuredRes, isLoading: featuredLoading } = usePublicStudios({
    sort: 'featured',
    limit: 6,
  });

  const [selectedArea, setSelectedArea] = useState('Dhaka (All Areas)');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedDate, setSelectedDate] = useState('');

  const studios = featuredRes?.data.studios ?? [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedArea && selectedArea !== 'Dhaka (All Areas)') {
      params.set('area', selectedArea);
    }
    if (selectedCategory) {
      params.set('category', selectedCategory);
    }
    if (selectedDate) {
      params.set('date', selectedDate);
    }
    const qs = params.toString();
    router.push(qs ? `/explore?${qs}` : '/explore');
  };

  return (
    <div className="min-h-screen bg-[#0D0D0D] text-[#FAFAFA] flex flex-col selection:bg-[#FF6B2C]/30 selection:text-[#FAFAFA]">
      <PublicNavbar />

      <main className="flex-1">
        {/* Full-Width Hero Section */}
        <section className="relative w-full overflow-hidden border-b border-[#292929]">
          <div className="relative max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 pt-14 pb-16 sm:pt-20 sm:pb-20 lg:pt-24 lg:pb-24">
            <div className="hidden md:block absolute inset-y-0 right-0 w-[62%] pointer-events-none">
              <Image
                src="/images/auth-studio.jpg"
                alt="Creative photography and video studio in Dhaka with warm amber cyclorama and octagonal softbox"
                fill
                priority
                sizes="(min-width: 768px) 62vw, 100vw"
                className="object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#0D0D0D] via-[#0D0D0D]/75 to-transparent"
                aria-hidden="true"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-transparent to-[#0D0D0D]/55"
                aria-hidden="true"
              />
            </div>

            {/* Mobile Hero Banner Image */}
            <div className="md:hidden relative h-48 w-full rounded-2xl overflow-hidden border border-[#292929] mb-8">
              <Image
                src="/images/auth-studio.jpg"
                alt="Creative studio in Dhaka"
                fill
                priority
                sizes="100vw"
                className="object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-transparent to-transparent"
                aria-hidden="true"
              />
            </div>

            {/* Hero Copy */}
            <div className="relative z-10 max-w-3xl space-y-6">
              <div className="inline-flex items-center gap-3">
                <span className="h-[2px] w-8 bg-[#FF6B2C]" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4D4D4]">
                  Studio Rentals • Dhaka
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-[-0.03em] leading-[1.03] text-[#FAFAFA]">
                Find your
                <br />
                <span className="font-editorial italic font-normal text-[1.12em] tracking-[-0.01em] text-[#FAF7F2]">
                  creative space
                </span>
                <span className="text-[#FF6B2C]">.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#C3BDB7] max-w-lg leading-relaxed">
                Book photo, podcast and recording studios by the hour. Verified Dhaka spaces with
                transparent BDT rates and live slot availability.
              </p>

              {/* Public Search Bar routing directly to /explore */}
              <form
                onSubmit={handleSearch}
                className="mt-8 rounded-2xl border border-[#292929] bg-[#171717]/95 p-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1.15fr_1fr_auto] gap-2 shadow-2xl"
              >
                <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#0D0D0D] border border-[#292929]/80">
                  <MapPin className="h-4 w-4 text-[#FF6B2C] shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="hero-location"
                      className="block text-[10px] uppercase tracking-[0.14em] text-[#A3A3A3]"
                    >
                      Location
                    </label>
                    <select
                      id="hero-location"
                      value={selectedArea}
                      onChange={(e) => setSelectedArea(e.target.value)}
                      className="w-full bg-transparent text-sm font-medium text-[#FAFAFA] focus:outline-none cursor-pointer"
                    >
                      <option value="Dhaka (All Areas)" className="bg-[#171717]">
                        Dhaka
                      </option>
                      {DHAKA_AREAS.map((area) => (
                        <option key={area} value={area} className="bg-[#171717]">
                          {area}, Dhaka
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#0D0D0D] border border-[#292929]/80">
                  <Camera className="h-4 w-4 text-[#FF6B2C] shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="hero-category"
                      className="block text-[10px] uppercase tracking-[0.14em] text-[#A3A3A3]"
                    >
                      Studio type
                    </label>
                    <select
                      id="hero-category"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full bg-transparent text-sm font-medium text-[#FAFAFA] focus:outline-none cursor-pointer"
                    >
                      <option value="" className="bg-[#171717]">
                        All studios
                      </option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.slug} className="bg-[#171717]">
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#0D0D0D] border border-[#292929]/80">
                  <Calendar className="h-4 w-4 text-[#FF6B2C] shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="hero-date"
                      className="block text-[10px] uppercase tracking-[0.14em] text-[#A3A3A3]"
                    >
                      Date
                    </label>
                    <input
                      id="hero-date"
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full bg-transparent text-sm font-medium text-[#FAFAFA] focus:outline-none [color-scheme:dark]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 h-full min-h-[48px] px-6 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Search className="h-4 w-4 shrink-0" />
                  <span>Search studios</span>
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Public Featured Studios Grid */}
        <section className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 pt-14 pb-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF6B2C]">
                Public Marketplace
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#FAFAFA]">
                Featured studios in Dhaka
              </h2>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FAFAFA] hover:text-[#FF6B2C] transition-colors"
            >
              <span>View all studios</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {featuredLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-80 rounded-2xl border border-[#292929] bg-[#171717] animate-pulse"
                />
              ))}
            </div>
          ) : studios.length === 0 ? (
            <div className="rounded-2xl border border-[#292929] bg-[#171717] p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-[#FAFAFA]">
                  Approved Dhaka studios will appear here once published
                </h3>
                <p className="text-xs text-[#A3A3A3] mt-1">
                  Run the database seed script or approve studio listings in Admin Governance to see
                  live bookable spaces.
                </p>
              </div>
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold shrink-0"
              >
                <span>Open Explore</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {studios.map((studio) => (
                <StudioCard key={studio.id} studio={studio} />
              ))}
            </div>
          )}
        </section>

        {/* Studio Categories Section (Routes Publicly to /explore?category=...) */}
        <section
          id="studio-types"
          className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 space-y-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF6B2C]">
                Creative Spaces
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#FAFAFA]">
                Studios built for every production
              </h2>
            </div>
            <Link
              href="/register?role=STUDIO_OWNER"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FAFAFA] hover:text-[#FF6B2C] transition-colors"
            >
              <span>List your Dhaka studio</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {categoriesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-40 rounded-2xl border border-[#292929] bg-[#171717] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {categories.map((category) => {
                const Icon = CATEGORY_ICONS[category.slug] ?? Camera;
                return (
                  <Link
                    key={category.id}
                    href={`/explore?category=${encodeURIComponent(category.slug)}`}
                    className="group rounded-2xl border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/60 p-6 flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#292929] bg-[#0D0D0D] text-[#FF6B2C]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-[#737373] group-hover:text-[#FF6B2C] transition-colors" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#FAFAFA]">{category.name}</h3>
                      <p className="text-xs text-[#A3A3A3] mt-1.5 leading-relaxed">
                        {category.description ||
                          'Verified hourly rooms across Dhaka with live slot scheduling.'}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-t border-[#292929] bg-[#111111] py-14 sm:py-16"
        >
          <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF6B2C]">
                  Workflow
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#FAFAFA]">
                  How Lensora works
                </h2>
              </div>
              <div className="inline-flex items-center gap-2 text-xs text-[#A3A3A3]">
                <ShieldCheck className="h-4 w-4 text-[#FF6B2C]" />
                <span>Asia/Dhaka local scheduling • BDT hourly pricing</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {HOW_IT_WORKS_STEPS.map(({ step, title, description, icon: Icon }) => (
                <div
                  key={step}
                  className="rounded-2xl border border-[#292929] bg-[#171717] p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-[0.16em] text-[#FF6B2C]">
                      {step}
                    </span>
                    <Icon className="h-4 w-4 text-[#A3A3A3]" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#FAFAFA]">{title}</h3>
                    <p className="text-xs text-[#A3A3A3] mt-1.5 leading-relaxed">{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#292929] bg-[#0D0D0D] py-6">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#737373]">
          <p>© {new Date().getFullYear()} Lensora Dhaka. Creative Studio Rental Marketplace.</p>
          <div className="flex items-center gap-5">
            <Link href="/explore" className="hover:text-[#FAFAFA] transition-colors">
              Explore studios
            </Link>
            <Link href="/login" className="hover:text-[#FAFAFA] transition-colors">
              Sign in
            </Link>
            <Link
              href="/register?role=STUDIO_OWNER"
              className="hover:text-[#FAFAFA] transition-colors"
            >
              For Studio Owners
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
