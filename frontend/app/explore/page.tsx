'use client';

import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';

import { PublicNavbar } from '@/components/public/public-navbar';
import { StudioCard } from '@/components/public/studio-card';
import { DHAKA_AREAS } from '@/components/studios/studio-badges';
import { usePublicStudios, useStudioCategories } from '@/hooks/use-studios';
import type { PublicStudioSort } from '@/types/studio';

const getDhakaTodayStr = (): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: categories = [] } = useStudioCategories();

  const [qInput, setQInput] = useState(searchParams.get('q') ?? '');
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get('q') ?? '');
  const [area, setArea] = useState(searchParams.get('area') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const [date, setDate] = useState(searchParams.get('date') ?? '');
  const [duration, setDuration] = useState(searchParams.get('duration') ?? '');
  const [capacity, setCapacity] = useState(searchParams.get('capacity') ?? '');
  const [maxPriceBdt, setMaxPriceBdt] = useState(searchParams.get('maxPriceBdt') ?? '');
  const [equipmentInput, setEquipmentInput] = useState(searchParams.get('equipment') ?? '');
  const [debouncedEquipment, setDebouncedEquipment] = useState(searchParams.get('equipment') ?? '');
  const [sort, setSort] = useState<PublicStudioSort>(
    (searchParams.get('sort') as PublicStudioSort) || 'featured'
  );
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page')) || 1));
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const isInitialDebounce = useRef(true);

  useEffect(() => {
    if (isInitialDebounce.current) {
      isInitialDebounce.current = false;
      return;
    }
    const t = setTimeout(() => {
      setDebouncedQ(qInput.trim());
      setDebouncedEquipment(equipmentInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [qInput, equipmentInput]);

  useEffect(() => {
    const syncPageFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const nextPage = Math.max(1, Number(params.get('page')) || 1);
      setPage((current) => (current === nextPage ? current : nextPage));
    };
    window.addEventListener('popstate', syncPageFromLocation);
    return () => window.removeEventListener('popstate', syncPageFromLocation);
  }, []);

  const maxPriceMinor =
    maxPriceBdt && Number(maxPriceBdt) > 0 ? Math.round(Number(maxPriceBdt) * 100) : undefined;

  const { data, isLoading, isFetching } = usePublicStudios({
    q: debouncedQ || undefined,
    area: area || undefined,
    category: category || undefined,
    date: date || undefined,
    duration: duration ? Number(duration) : undefined,
    capacity: capacity ? Number(capacity) : undefined,
    maxPrice: maxPriceMinor,
    equipment: debouncedEquipment || undefined,
    sort,
    page,
    limit: 12,
  });

  const studios = data?.data.studios ?? [];
  const meta = data?.meta;
  const currentPage = meta?.page ?? page;

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ) next.set('q', debouncedQ);
    if (area) next.set('area', area);
    if (category) next.set('category', category);
    if (date) next.set('date', date);
    if (duration) next.set('duration', duration);
    if (capacity) next.set('capacity', capacity);
    if (maxPriceBdt) next.set('maxPriceBdt', maxPriceBdt);
    if (debouncedEquipment) next.set('equipment', debouncedEquipment);
    if (sort !== 'featured') next.set('sort', sort);
    if (currentPage > 1) next.set('page', String(currentPage));

    const qs = next.toString();
    router.replace(qs ? `/explore?${qs}` : '/explore', { scroll: false });
  }, [
    debouncedQ,
    area,
    category,
    date,
    duration,
    capacity,
    maxPriceBdt,
    debouncedEquipment,
    sort,
    currentPage,
    router,
  ]);

  const visiblePages = useMemo(() => {
    const total = meta?.totalPages ?? 1;
    if (total <= 5) {
      return Array.from({ length: total }, (_, idx) => idx + 1);
    }
    const start = Math.max(1, Math.min(currentPage - 2, total - 4));
    return Array.from({ length: 5 }, (_, idx) => start + idx);
  }, [meta?.totalPages, currentPage]);

  const goToPage = (nextPage: number) => {
    if (!meta) return;
    const clamped = Math.max(1, Math.min(nextPage, meta.totalPages));
    if (clamped === currentPage) return;
    setPage(clamped);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const hasActiveFilters = Boolean(
    debouncedQ ||
      area ||
      category ||
      date ||
      duration ||
      capacity ||
      maxPriceBdt ||
      debouncedEquipment
  );

  const resetFilters = () => {
    setQInput('');
    setDebouncedQ('');
    setArea('');
    setCategory('');
    setDate('');
    setDuration('');
    setCapacity('');
    setMaxPriceBdt('');
    setEquipmentInput('');
    setDebouncedEquipment('');
    setSort('featured');
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-[#0D0D0D] text-[#FAFAFA] flex flex-col">
      <PublicNavbar />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-10 space-y-7">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#292929] pb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-[2px] w-7 bg-[#FF6B2C]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A3A3A3]">
                Explore Studios • Dhaka
              </span>
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
              Browse bookable creative rooms
            </h1>
            <p className="text-sm text-[#A3A3A3]">
              Live Dhaka availability, verified USD hourly pricing, and equipment add-ons. No login
              needed to explore.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMobileFilters((p) => !p)}
              className="lg:hidden inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[#292929] bg-[#171717] text-xs font-medium text-[#FAFAFA] cursor-pointer"
            >
              <Filter className="h-3.5 w-3.5 text-[#FF6B2C]" />
              <span>{showMobileFilters ? 'Hide Filters' : 'Filters'}</span>
            </button>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#A3A3A3] hidden sm:block" />
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as PublicStudioSort);
                  setPage(1);
                }}
                aria-label="Sort studios"
                className="h-10 rounded-xl border border-[#292929] bg-[#171717] px-3 text-xs font-medium text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating_desc">Top Rated</option>
                <option value="newest">Newest</option>
              </select>
            </div>
          </div>
        </div>

        {/* Search & Filters Grid */}
        <section
          aria-label="Studio search filters"
          className={`${showMobileFilters ? 'block' : 'hidden lg:block'} rounded-2xl border border-[#292929] bg-[#171717] p-4 sm:p-5 space-y-4`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
              <input
                type="text"
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Search studio, room or keyword..."
                aria-label="Search keyword"
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3 text-xs text-[#FAFAFA] placeholder:text-[#737373] focus:outline-none focus:border-[#FF6B2C]"
              />
            </div>

            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#FF6B2C]" />
              <select
                value={area}
                onChange={(e) => {
                  setArea(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by Dhaka area"
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
              >
                <option value="">All Dhaka Areas</option>
                {DHAKA_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Camera className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#FF6B2C]" />
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by studio category"
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
              >
                <option value="">All Studio Types</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#FF6B2C]" />
              <input
                type="date"
                min={getDhakaTodayStr()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by date"
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] [color-scheme:dark]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Clock3 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
              <select
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value);
                  setPage(1);
                }}
                aria-label="Consecutive hours"
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
              >
                <option value="">Any duration</option>
                {[1, 2, 3, 4, 6, 8].map((h) => (
                  <option key={h} value={String(h)}>
                    {h}+ consecutive hour{h === 1 ? '' : 's'}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Users className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
              <select
                value={capacity}
                onChange={(e) => {
                  setCapacity(e.target.value);
                  setPage(1);
                }}
                aria-label="Minimum capacity"
                className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
              >
                <option value="">Any crew size</option>
                <option value="3">3+ people</option>
                <option value="6">6+ people</option>
                <option value="10">10+ people</option>
                <option value="15">15+ people</option>
              </select>
            </div>

            <input
              type="number"
              min="1"
              step="1"
              value={maxPriceBdt}
              onChange={(e) => {
                setMaxPriceBdt(e.target.value);
                setPage(1);
              }}
              placeholder="Max rate (USD/hr)"
              aria-label="Maximum hourly price in USD"
              className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3 text-xs text-[#FAFAFA] placeholder:text-[#737373] focus:outline-none focus:border-[#FF6B2C]"
            />

            <input
              type="text"
              value={equipmentInput}
              onChange={(e) => setEquipmentInput(e.target.value)}
              placeholder="Equipment (e.g. Aputure, Shure)"
              aria-label="Filter by equipment"
              className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3 text-xs text-[#FAFAFA] placeholder:text-[#737373] focus:outline-none focus:border-[#FF6B2C]"
            />

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters && sort === 'featured'}
              className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-[#292929] bg-[#0D0D0D] hover:border-[#FF6B2C]/60 text-xs font-medium text-[#D4D4D4] disabled:opacity-40 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        </section>

        {/* Results Meta Strip */}
        <div className="flex items-center justify-between text-xs text-[#A3A3A3]">
          <span>
            {isLoading ? (
              <LensoraLoader
                size="xs"
                tone="muted"
                label="Loading verified studios..."
                labelClassName="text-xs font-normal text-[#A3A3A3]"
              />
            ) : studios.length > 0 && meta ? (
              `Showing ${(meta.page - 1) * meta.limit + 1}–${
                (meta.page - 1) * meta.limit + studios.length
              } of ${meta.total} verified studio${meta.total === 1 ? '' : 's'}`
            ) : (
              `Showing 0 of ${meta?.total ?? 0} verified studios`
            )}
          </span>
          {isFetching && !isLoading && (
            <span className="inline-flex items-center gap-1.5 text-[#FF6B2C]">
              <LensoraLoader size="xs" tone="current" />
              Updating results...
            </span>
          )}
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-80 rounded-2xl border border-[#292929] bg-[#171717] animate-pulse"
              />
            ))}
          </div>
        ) : studios.length === 0 ? (
          <div className="rounded-2xl border border-[#292929] bg-[#171717] p-12 text-center space-y-4">
            <h2 className="text-lg font-semibold text-[#FAFAFA]">
              No matching Dhaka studios found
            </h2>
            <p className="text-xs text-[#A3A3A3] max-w-md mx-auto">
              Try widening your budget, removing a date restriction, or exploring all studio
              categories.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold cursor-pointer"
            >
              Show All Studios
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {studios.map((studio) => (
              <StudioCard key={studio.id} studio={studio} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
            <button
              type="button"
              disabled={!meta.hasPrevPage || isFetching}
              onClick={() => goToPage(currentPage - 1)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#292929] bg-[#171717] text-xs font-medium text-[#FAFAFA] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            {visiblePages.map((pageNumber) => {
              const active = pageNumber === currentPage;
              return (
                <button
                  key={pageNumber}
                  type="button"
                  disabled={isFetching}
                  onClick={() => goToPage(pageNumber)}
                  aria-label={`Go to page ${pageNumber}`}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center justify-center h-9 min-w-9 px-2.5 rounded-xl border text-xs font-semibold tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? 'border-[#FF6B2C] bg-[#FF6B2C] text-[#0D0D0D]'
                      : 'border-[#292929] bg-[#171717] text-[#D4D4D4] hover:border-[#FF6B2C]/60 hover:text-[#FAFAFA]'
                  }`}
                >
                  {pageNumber}
                </button>
              );
            })}
            <button
              type="button"
              disabled={!meta.hasNextPage || isFetching}
              onClick={() => goToPage(currentPage + 1)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#292929] bg-[#171717] text-xs font-medium text-[#FAFAFA] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <span className="w-full sm:w-auto text-center text-[11px] text-[#737373] tabular-nums sm:ml-2">
              Page {currentPage} of {meta.totalPages}
            </span>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center">
          <LensoraLoader
            layout="stacked"
            size="lg"
            tone="brand"
            label="Finding Dhaka studios..."
            description="Loading approved spaces for you"
          />
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
