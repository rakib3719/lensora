'use client';

import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Check,
  Clock3,
  DoorOpen,
  Heart,
  MapPin,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  Users,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { PublicNavbar } from '@/components/public/public-navbar';
import { formatBdtFromMinor } from '@/components/studios/studio-badges';
import { useCurrentUser } from '@/hooks/use-auth';
import { useCreateBookingHold, useCreateCheckoutSession } from '@/hooks/use-bookings';
import {
  usePublicRoomAvailability,
  usePublicStudio,
  useToggleFavouriteStudio,
} from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { BookingRecord } from '@/types/booking';
import type { PublicNextOpening } from '@/types/studio';

const getDhakaTodayStr = (): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

const addDaysStr = (dateStr: string, offset: number): string => {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + offset);
  return base.toISOString().slice(0, 10);
};

interface ConflictErrorBody {
  message?: string;
  details?: {
    nextAvailable?: PublicNextOpening | null;
  };
}

export default function PublicStudioDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug ?? '');
  const router = useRouter();

  const { data: user } = useCurrentUser();
  const { data: studio, isLoading, isError } = usePublicStudio(slug);
  const toggleFavMutation = useToggleFavouriteStudio();
  const createHoldMutation = useCreateBookingHold();
  const createCheckoutMutation = useCreateCheckoutSession();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getDhakaTodayStr);
  const [selectedHours, setSelectedHours] = useState<string[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<Record<string, number>>({});
  const [conflictSuggestion, setConflictSuggestion] = useState<PublicNextOpening | null>(null);
  // Kept null during the direct-to-checkout flow; pending bookings never create a client hold.
  const [activeHold] = useState<BookingRecord | null>(null);
  const holdSecondsLeft = 0;
  const holdMinutes = 0;
  const holdRemSeconds = 0;

  const activeRoom = useMemo(() => {
    if (!studio?.rooms.length) return null;
    if (selectedRoomId) {
      return studio.rooms.find((r) => r.id === selectedRoomId) ?? studio.rooms[0];
    }
    return studio.rooms[0];
  }, [studio, selectedRoomId]);

  const { data: availability, isLoading: availLoading } = usePublicRoomAvailability(
    slug,
    activeRoom?.id ?? null,
    {
      date: selectedDate,
      duration: Math.max(1, selectedHours.length || 2),
    }
  );

  const galleryUrls = useMemo(() => {
    if (!studio) return ['/images/auth-studio.jpg'];
    const urls: string[] = [];
    if (studio.coverImage) urls.push(studio.coverImage);
    for (const img of studio.images) {
      if (!urls.includes(img.imageUrl)) {
        urls.push(img.imageUrl);
      }
    }
    return urls.length > 0 ? urls : ['/images/auth-studio.jpg'];
  }, [studio]);

  const bookingDateBounds = useMemo(() => {
    const today = getDhakaTodayStr();
    return { min: today, max: addDaysStr(today, 183) };
  }, []);

  const handleToggleHour = (hourStr: string) => {
    setConflictSuggestion(null);
    const clickedNum = Number(hourStr.slice(0, 2));

    setSelectedHours((prev) => {
      if (prev.length === 0) return [hourStr];
      if (prev.includes(hourStr)) {
        // Deselecting from edges preserves consecutive selection; clicking middle resets to clicked hour
        const sorted = [...prev].sort();
        if (hourStr === sorted[0] || hourStr === sorted[sorted.length - 1]) {
          return sorted.filter((h) => h !== hourStr);
        }
        return [hourStr];
      }

      const sortedNums = prev.map((h) => Number(h.slice(0, 2))).sort((a, b) => a - b);
      const min = sortedNums[0];
      const max = sortedNums[sortedNums.length - 1];

      if (clickedNum === max + 1 || clickedNum === min - 1) {
        if (prev.length >= 12) {
          toast.info('Maximum 12 consecutive hours per booking.');
          return prev;
        }
        return [...prev, hourStr].sort();
      }

      // Non-adjacent click starts fresh selection cleanly
      return [hourStr];
    });
  };

  const adjustEquipmentQty = (eqId: string, delta: number, maxQty: number) => {
    setSelectedEquipment((prev) => {
      const curr = prev[eqId] ?? 0;
      const next = Math.max(0, Math.min(maxQty, curr + delta));
      const copy = { ...prev };
      if (next === 0) delete copy[eqId];
      else copy[eqId] = next;
      return copy;
    });
  };

  const durationHours = selectedHours.length;
  const roomSubtotalMinor = activeRoom ? activeRoom.hourlyRate * durationHours : 0;

  const equipmentBreakdown = useMemo(() => {
    if (!studio) return { items: [], totalMinor: 0 };
    let totalMinor = 0;
    const items: Array<{ name: string; quantity: number; lineTotalMinor: number }> = [];
    for (const eq of studio.equipment) {
      const qty = selectedEquipment[eq.id] ?? 0;
      if (qty > 0) {
        const lineTotalMinor =
          eq.pricingType === 'PER_HOUR'
            ? eq.price * qty * Math.max(1, durationHours)
            : eq.price * qty;
        totalMinor += lineTotalMinor;
        items.push({ name: eq.name, quantity: qty, lineTotalMinor });
      }
    }
    return { items, totalMinor };
  }, [studio, selectedEquipment, durationHours]);

  const totalMinor = roomSubtotalMinor + equipmentBreakdown.totalMinor;

  const createPendingBooking = async (payNow: boolean) => {
    if (!activeRoom) return;
    if (selectedHours.length === 0) {
      toast.error('Select at least 1 available hourly slot.');
      return;
    }

    if (!user) {
      toast.info('Please log in or create an account to book this studio.');
      router.push(`/login?redirect=${encodeURIComponent(`/studios/${slug}`)}`);
      return;
    }

    try {
      const booking = await createHoldMutation.mutateAsync({
        roomId: activeRoom.id,
        date: selectedDate,
        startHours: [...selectedHours].sort(),
        equipment: Object.entries(selectedEquipment).map(([equipmentId, quantity]) => ({
          equipmentId,
          quantity,
        })),
      });
      setConflictSuggestion(null);
      if (!payNow) {
        toast.success('Added to your bookings. You can complete payment later while the room is open.');
        router.push('/dashboard/bookings');
        return;
      }
      const checkout = await createCheckoutMutation.mutateAsync(booking.id);
      window.location.assign(checkout.checkoutUrl);
    } catch (err: unknown) {
      const axiosData = (err as { response?: { status?: number; data?: ConflictErrorBody } })
        ?.response;
      if (axiosData?.status === 409) {
        setSelectedHours([]);
        setConflictSuggestion(axiosData.data?.details?.nextAvailable ?? null);
        toast.error(axiosData.data?.message || 'Selected slots are no longer available.');
      } else {
        toast.error(
          axiosData?.data?.message ||
            'Unable to start checkout. Check your account role and selection.'
        );
      }
    }
  };

  const handleProceedToStripe = async () => undefined;

  const handleApplySuggestion = (suggestion: PublicNextOpening) => {
    setSelectedDate(suggestion.date);
    setSelectedHours(suggestion.hours);
    setConflictSuggestion(null);
    toast.success(
      `Selected next opening: ${suggestion.date} (${suggestion.startHour}–${suggestion.endHour})`
    );
  };

  const handleToggleFav = async () => {
    if (!studio) return;
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/studios/${slug}`)}`);
      return;
    }
    try {
      const res = await toggleFavMutation.mutateAsync(studio.id);
      toast.success(res.favourited ? 'Saved to favourites.' : 'Removed from favourites.');
    } catch {
      // Handled
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0D0D0D] text-[#FAFAFA]">
        <PublicNavbar />
        <div className="max-w-[1400px] mx-auto px-5 py-20 flex items-center justify-center">
          <LensoraLoader
            layout="stacked"
            size="lg"
            tone="brand"
            label="Loading studio details & live slots..."
            description="Checking rooms, equipment and availability"
          />
        </div>
      </div>
    );
  }

  if (isError || !studio || !activeRoom) {
    return (
      <div className="min-h-screen bg-[#0D0D0D] text-[#FAFAFA]">
        <PublicNavbar />
        <div className="max-w-lg mx-auto px-5 py-20 text-center space-y-4">
          <h1 className="text-2xl font-semibold">Studio not found</h1>
          <p className="text-sm text-[#A3A3A3]">
            This studio listing may be pending review, inactive, or removed.
          </p>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] text-[#0D0D0D] text-xs font-semibold"
          >
            Back to Explore Studios
          </Link>
        </div>
      </div>
    );
  }

  const activePhoto = galleryUrls[selectedImageIdx] ?? galleryUrls[0];
  return (
    <div className="min-h-screen bg-[#0D0D0D] text-[#FAFAFA] pb-24 lg:pb-12">
      <PublicNavbar />

      <main className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-9 space-y-8">
        {/* Back Breadcrumb + Favourite */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#FAFAFA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Explore Studios</span>
          </Link>

          <button
            type="button"
            onClick={handleToggleFav}
            className={cn(
              'inline-flex items-center gap-2 h-9 px-3.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer',
              studio.isFavourited
                ? 'border-[#FF6B2C] bg-[#FF6B2C]/15 text-[#FF6B2C]'
                : 'border-[#292929] bg-[#171717] text-[#FAFAFA] hover:border-[#FF6B2C]/60'
            )}
          >
            <Heart className={cn('h-3.5 w-3.5', studio.isFavourited && 'fill-current')} />
            <span>{studio.isFavourited ? 'Saved' : 'Save Studio'}</span>
          </button>
        </div>

        {/* Title & Gallery */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-[#FF6B2C]/35 bg-[#FF6B2C]/15 px-3 py-0.5 font-medium text-[#FF6B2C]">
                {studio.category.name}
              </span>
              <span className="inline-flex items-center gap-1 text-[#A3A3A3]">
                <MapPin className="h-3.5 w-3.5 text-[#FF6B2C]" />
                {studio.address}, {studio.area}, Dhaka
              </span>
              {studio.reviewCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[#FAFAFA]">
                  <Star className="h-3.5 w-3.5 fill-[#FF6B2C] text-[#FF6B2C]" />
                  {studio.averageRating} ({studio.reviewCount})
                </span>
              )}
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
              {studio.name}
            </h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-3">
            <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden border border-[#292929] bg-[#171717]">
              <Image
                src={activePhoto}
                alt={studio.name}
                fill
                priority
                sizes="(min-width: 1024px) 75vw, 100vw"
                className="object-cover object-center"
              />
            </div>

            {galleryUrls.length > 1 && (
              <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5">
                {galleryUrls.slice(0, 4).map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={cn(
                      'relative aspect-[16/10] w-full rounded-xl overflow-hidden border transition-all cursor-pointer',
                      selectedImageIdx === idx
                        ? 'border-[#FF6B2C] ring-2 ring-[#FF6B2C]/35'
                        : 'border-[#292929] opacity-75 hover:opacity-100'
                    )}
                  >
                    <Image
                      src={url}
                      alt={`${studio.name} gallery ${idx + 1}`}
                      fill
                      sizes="240px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Main 2-Column Booking Content */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_390px] gap-8 items-start">
          <div className="space-y-8">
            {/* Description & Owner */}
            <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-heading text-lg font-semibold">About this space</h2>
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                  <BadgeCheck className="h-4 w-4" />
                  Hosted by {studio.owner.ownerProfile?.businessName || studio.owner.fullName}
                </span>
              </div>
              <p className="text-sm text-[#C3BDB7] leading-relaxed">{studio.description}</p>

              {studio.facilities.length > 0 && (
                <div className="pt-3 border-t border-[#292929] space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A3A3A3]">
                    Included Facilities
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {studio.facilities.map(({ facility }) => (
                      <span
                        key={facility.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#292929] bg-[#0D0D0D] px-3 py-1.5 text-xs text-[#E4E0D8]"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#FF6B2C]" />
                        {facility.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Room Selector */}
            <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 space-y-4">
              <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
                <DoorOpen className="h-5 w-5 text-[#FF6B2C]" />
                <span>Select Room</span>
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {studio.rooms.map((room) => {
                  const selected = room.id === activeRoom.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        setSelectedRoomId(room.id);
                        setSelectedHours([]);
                        setConflictSuggestion(null);
                      }}
                      className={cn(
                        'rounded-xl border p-4 text-left transition-all cursor-pointer space-y-2',
                        selected
                          ? 'border-[#FF6B2C] bg-[#FF6B2C]/12'
                          : 'border-[#292929] bg-[#0D0D0D] hover:border-[#404040]'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-[#FAFAFA]">{room.name}</span>
                        <span className="text-xs font-semibold text-[#FF6B2C] tabular-nums">
                          {formatBdtFromMinor(room.hourlyRate)}/hr
                        </span>
                      </div>
                      {room.description && (
                        <p className="text-xs text-[#A3A3A3] line-clamp-2">{room.description}</p>
                      )}
                      <div className="text-[11px] text-[#A3A3A3] flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" /> Up to {room.capacity}
                        </span>
                        {room.nextOpening && (
                          <span className="text-emerald-300">
                            Next: {room.nextOpening.date} {room.nextOpening.startHour}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Date & Hourly Slots Picker */}
            <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-[#FF6B2C]" />
                    <span>Choose Date &amp; Consecutive Hours (Asia/Dhaka)</span>
                  </h2>
                  <p className="text-xs text-[#A3A3A3] mt-0.5">
                    Click contiguous hourly slots to build your session duration.
                  </p>
                </div>

                {availability?.nextOpening && (
                  <button
                    type="button"
                    onClick={() => handleApplySuggestion(availability.nextOpening!)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer shrink-0"
                  >
                    <Clock3 className="h-3.5 w-3.5" />
                    <span>
                      Next Opening: {availability.nextOpening.startHour}–
                      {availability.nextOpening.endHour}
                    </span>
                  </button>
                )}
              </div>

              {conflictSuggestion && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FF6B2C]/40 bg-[#FF6B2C]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 text-xs text-[#FAFAFA]">
                    <AlertCircle className="h-4 w-4 text-[#FF6B2C] shrink-0 mt-0.5" />
                    <span>
                      Those slots were just claimed. Earliest consecutive opening:{' '}
                      <strong>
                        {conflictSuggestion.date} ({conflictSuggestion.startHour}–
                        {conflictSuggestion.endHour})
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplySuggestion(conflictSuggestion)}
                    className="h-8 px-3 rounded-lg bg-[#FF6B2C] text-[#0D0D0D] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Select These Hours
                  </button>
                </div>
              )}

              <div className="max-w-sm">
                <label
                  htmlFor="booking-date"
                  className="mb-2 block text-xs font-medium text-[#A3A3A3]"
                >
                  Booking date
                </label>
                <input
                  id="booking-date"
                  type="date"
                  value={selectedDate}
                  min={bookingDateBounds.min}
                  max={bookingDateBounds.max}
                  onChange={(event) => {
                    setSelectedDate(event.target.value);
                    setSelectedHours([]);
                    setConflictSuggestion(null);
                  }}
                  className="h-11 w-full rounded-xl border border-[#292929] bg-[#0D0D0D] px-3 text-sm text-[#FAFAFA] outline-none [color-scheme:dark] focus:border-[#FF6B2C]"
                />
              </div>

              {/* Hourly Slot Selector */}
              {availLoading ? (
                <div className="py-8 flex items-center justify-center">
                  <LensoraLoader
                    size="sm"
                    tone="brand"
                    label="Loading live slots..."
                    labelClassName="text-xs text-[#A3A3A3]"
                  />
                </div>
              ) : (availability?.slots.length ?? 0) === 0 ? (
                <div className="rounded-xl border border-[#292929] bg-[#0D0D0D] p-6 text-center text-xs text-[#A3A3A3]">
                  No slots scheduled on {selectedDate}. Select another date above or try the Next
                  Opening shortcut.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {availability?.slots.map((slot) => {
                    const isAvailable = slot.status === 'AVAILABLE';
                    const isSelected = selectedHours.includes(slot.startHour);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => handleToggleHour(slot.startHour)}
                        className={cn(
                          'rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:cursor-not-allowed',
                          isSelected
                            ? 'border-[#FF6B2C] bg-[#FF6B2C] text-[#0D0D0D]'
                            : isAvailable
                              ? 'border-[#292929] bg-[#0D0D0D] text-[#FAFAFA] hover:border-[#FF6B2C]/60'
                              : 'border-[#292929]/60 bg-[#121212] text-[#737373] opacity-60'
                        )}
                      >
                        <div className="flex items-center justify-between gap-1 text-xs font-semibold tabular-nums">
                          <span>
                            {slot.startHour}–{slot.endHour}
                          </span>
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </div>
                        <span
                          className={cn(
                            'block text-[10px] mt-0.5 uppercase tracking-[0.1em]',
                            isSelected ? 'text-[#0D0D0D]/80 font-semibold' : 'text-[#A3A3A3]'
                          )}
                        >
                          {isSelected
                            ? 'Selected'
                            : slot.status === 'AVAILABLE'
                              ? 'Open'
                              : slot.status === 'HELD'
                                ? 'Held'
                                : slot.status === 'BOOKED'
                                  ? 'Booked'
                                  : 'Unavailable'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Equipment Add-Ons */}
            {studio.equipment.length > 0 && (
              <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 space-y-4">
                <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
                  <Package className="h-5 w-5 text-[#FF6B2C]" />
                  <span>Additional Equipment Add-Ons</span>
                </h2>
                <div className="divide-y divide-[#292929] rounded-xl border border-[#292929] bg-[#0D0D0D]">
                  {studio.equipment.map((eq) => {
                    const qty = selectedEquipment[eq.id] ?? 0;
                    return (
                      <div
                        key={eq.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium text-[#FAFAFA]">{eq.name}</p>
                          {eq.description && (
                            <p className="text-xs text-[#A3A3A3]">{eq.description}</p>
                          )}
                          <p className="text-xs font-semibold text-[#FF6B2C] tabular-nums">
                            {formatBdtFromMinor(eq.price)}{' '}
                            <span className="font-normal text-[#A3A3A3]">
                              / {eq.pricingType === 'PER_HOUR' ? 'hour' : 'session'} ·{' '}
                              {eq.availableQuantity} available
                            </span>
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-2 self-start sm:self-center">
                          <button
                            type="button"
                            disabled={qty <= 0}
                            onClick={() => adjustEquipmentQty(eq.id, -1, eq.availableQuantity)}
                            aria-label={`Decrease ${eq.name} quantity`}
                            className="h-8 w-8 rounded-lg border border-[#292929] bg-[#171717] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={qty >= eq.availableQuantity}
                            onClick={() => adjustEquipmentQty(eq.id, 1, eq.availableQuantity)}
                            aria-label={`Increase ${eq.name} quantity`}
                            className="h-8 w-8 rounded-lg border border-[#292929] bg-[#171717] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* Sticky Desktop Booking Panel */}
          <aside className="lg:sticky lg:top-24 rounded-2xl border border-[#292929] bg-[#171717] p-6 space-y-5">
            {activeHold ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6B2C]/15 border border-[#FF6B2C]/35 px-3 py-1 text-xs font-semibold text-[#FF6B2C]">
                    <Timer className="h-3.5 w-3.5" />
                    Hold Active ({String(holdMinutes).padStart(2, '0')}:
                    {String(holdRemSeconds).padStart(2, '0')})
                  </span>
                  <span className="text-xs font-mono text-[#A3A3A3]">
                    {activeHold.bookingReference}
                  </span>
                </div>

                <div>
                  <h2 className="font-heading text-lg font-semibold text-[#FAFAFA]">
                    Complete Payment
                  </h2>
                  <p className="text-xs text-[#A3A3A3] mt-1">
                    Your slots are temporarily reserved for 10 minutes. Finish verified Stripe
                    sandbox checkout before the timer expires.
                  </p>
                </div>

                <div className="rounded-xl border border-[#292929] bg-[#0D0D0D] p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#A3A3A3]">Room</span>
                    <span className="font-medium text-[#FAFAFA]">{activeHold.room.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#A3A3A3]">Schedule (Dhaka)</span>
                    <span className="font-medium text-[#FAFAFA]">
                      {activeHold.dhakaDate} · {activeHold.dhakaTimeRange}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#292929] text-sm font-semibold">
                    <span>Server Total</span>
                    <span className="text-[#FF6B2C]">{activeHold.totalFormatted}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={createCheckoutMutation.isPending || holdSecondsLeft === 0}
                  onClick={handleProceedToStripe}
                  className="w-full h-11 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {createCheckoutMutation.isPending && <LensoraLoader size="sm" tone="current" />}
                  <span>Pay with Stripe Sandbox</span>
                </button>

                <Link
                  href="/dashboard/bookings"
                  className="block text-center text-xs text-[#A3A3A3] hover:text-[#FAFAFA]"
                >
                  Manage hold in Bookings Dashboard
                </Link>
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-2 border-b border-[#292929] pb-4">
                  <div>
                    <p className="text-2xl font-bold text-[#FAFAFA] tabular-nums">
                      {formatBdtFromMinor(activeRoom.hourlyRate)}
                    </p>
                    <p className="text-xs text-[#A3A3A3]">per hour • {activeRoom.name}</p>
                  </div>
                  <span className="text-xs text-[#A3A3A3]">Cap: {activeRoom.capacity}</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#A3A3A3]">Date</span>
                    <span className="font-medium text-[#FAFAFA]">{selectedDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#A3A3A3]">Selected Hours</span>
                    <span className="font-medium text-[#FAFAFA] tabular-nums">
                      {selectedHours.length > 0
                        ? `${selectedHours[0]}–${String(Number(selectedHours[selectedHours.length - 1].slice(0, 2)) + 1).padStart(2, '0')}:00 (${durationHours} hr${durationHours === 1 ? '' : 's'})`
                        : 'None selected'}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#292929] bg-[#0D0D0D] p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#A3A3A3]">
                      Room ({durationHours} hr × {formatBdtFromMinor(activeRoom.hourlyRate)})
                    </span>
                    <span className="tabular-nums text-[#FAFAFA]">
                      {formatBdtFromMinor(roomSubtotalMinor)}
                    </span>
                  </div>
                  {equipmentBreakdown.items.map((item) => (
                    <div key={item.name} className="flex justify-between">
                      <span className="text-[#A3A3A3]">
                        {item.name} ×{item.quantity}
                      </span>
                      <span className="tabular-nums text-[#FAFAFA]">
                        {formatBdtFromMinor(item.lineTotalMinor)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2.5 border-t border-[#292929] text-sm font-semibold">
                    <span>Estimated Total</span>
                    <span className="text-[#FF6B2C] tabular-nums">
                      {formatBdtFromMinor(totalMinor)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={selectedHours.length === 0 || createHoldMutation.isPending}
                    onClick={() => void createPendingBooking(false)}
                    className="h-11 rounded-xl border border-[#FF6B2C]/60 bg-[#0D0D0D] hover:bg-[#FF6B2C]/10 text-[#FAFAFA] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer"
                  >
                    {createHoldMutation.isPending && <LensoraLoader size="sm" tone="brand" />}
                    <span>{user ? 'Add to Cart' : 'Log in to Add'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedHours.length === 0 || createHoldMutation.isPending}
                    onClick={() => void createPendingBooking(true)}
                    className="h-11 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer"
                  >
                    {createHoldMutation.isPending && <LensoraLoader size="sm" tone="current" />}
                    <span>{user ? 'Book & Pay' : 'Log in to Book'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-[#A3A3A3]">
                  <ShieldCheck className="h-4 w-4 text-[#FF6B2C] shrink-0" />
                  <span>USD total verified by the server before secure Stripe checkout.</span>
                </div>
              </>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile Sticky Bottom Booking Bar */}
      {
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#292929] bg-[#171717]/95 backdrop-blur-md px-5 py-3 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#FAFAFA] tabular-nums">
              {formatBdtFromMinor(totalMinor)}
            </p>
            <p className="text-[11px] text-[#A3A3A3]">
              {durationHours > 0
                ? `${durationHours} hr${durationHours === 1 ? '' : 's'} on ${selectedDate}`
                : 'Select open hours above'}
            </p>
          </div>
          <button
            type="button"
            disabled={selectedHours.length === 0 || createHoldMutation.isPending}
            onClick={() => void createPendingBooking(false)}
            className="h-10 px-5 rounded-xl bg-[#FF6B2C] text-[#0D0D0D] text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            {user ? 'Add to Cart' : 'Log in to Add'}
          </button>
        </div>
      }
    </div>
  );
}
