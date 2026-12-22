'use client';

import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  DoorOpen,
  Image as ImageIcon,
  ImagePlus,
  Images,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useRef, useState } from 'react';
import { toast } from 'sonner';

import { SlotScheduleBuilder } from '@/components/studios/slot-schedule-builder';
import { DHAKA_AREAS, STATIC_STUDIO_CATEGORIES } from '@/components/studios/studio-badges';
import { useCurrentUser } from '@/hooks/use-auth';
import {
  useCreateOwnerStudio,
  useDeleteStudioImage,
  useUploadStudioImage,
} from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { RoomSchedulePayload, StudioImageItem } from '@/types/studio';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export default function NewStudioPage() {
  const router = useRouter();
  const { data: user, isLoading: meLoading } = useCurrentUser();
  const uploadImageMutation = useUploadStudioImage();
  const deleteImageMutation = useDeleteStudioImage();
  const createStudioMutation = useCreateOwnerStudio();

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Studio fields
  const [name, setName] = useState('');
  const [categorySlug, setCategorySlug] = useState<string>(STATIC_STUDIO_CATEGORIES[0].slug);
  const [description, setDescription] = useState('');
  const [area, setArea] = useState<string>('Banani');
  const [address, setAddress] = useState('');
  const [studioStatus, setStudioStatus] = useState<'PENDING' | 'DRAFT'>('PENDING');

  // Separate Cover Image & Gallery Photos + explicit upload loading states
  const [coverImage, setCoverImage] = useState<{ imageUrl: string; storageKey: string } | null>(
    null
  );
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [images, setImages] = useState<StudioImageItem[]>([]);
  const [uploadingGalleryCount, setUploadingGalleryCount] = useState(0);

  // Primary room fields
  const [roomName, setRoomName] = useState('Main Studio Room');
  const [roomDescription, setRoomDescription] = useState('');
  const [capacity, setCapacity] = useState('8');
  const [hourlyRateBdt, setHourlyRateBdt] = useState('2500');
  const [roomActive, setRoomActive] = useState(true);

  // Slot availability schedule
  const [schedule, setSchedule] = useState<RoomSchedulePayload>({
    allDaysOpen: true,
    offDays: [],
    startTime: '09:00',
    endTime: '22:00',
    recurringUnavailableHours: [],
    blockedDateSlots: [],
    horizonDays: 14,
  });

  const isAnyUploading = isUploadingCover || uploadingGalleryCount > 0;

  const handleCoverSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ACCEPTED_TYPES.has(file.type)) {
      toast.error('Only JPEG, PNG, WebP, or AVIF images are supported.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error('Cover image maximum file size is 5 MB.');
      return;
    }

    const previousKey = coverImage?.storageKey;
    setIsUploadingCover(true);
    try {
      const uploaded = await uploadImageMutation.mutateAsync(file);
      setCoverImage({ imageUrl: uploaded.url, storageKey: uploaded.key });
      toast.success('Cover image uploaded!');
      if (previousKey) {
        await deleteImageMutation.mutateAsync(previousKey).catch(() => undefined);
      }
    } catch {
      // Handled by Axios interceptor
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleRemoveCover = async () => {
    if (!coverImage) return;
    const keyToDelete = coverImage.storageKey;
    setCoverImage(null);
    try {
      await deleteImageMutation.mutateAsync(keyToDelete);
    } catch {
      // Non-blocking cleanup
    }
  };

  const handleGallerySelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (selectedFiles.length === 0) return;

    const remainingSlots = Math.max(0, 8 - images.length);
    const validFiles: File[] = [];

    for (const file of selectedFiles.slice(0, remainingSlots)) {
      if (!ACCEPTED_TYPES.has(file.type)) {
        toast.error(`${file.name}: Only JPEG, PNG, WebP, or AVIF images are supported.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        toast.error(`${file.name}: Maximum file size is 5 MB.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    setUploadingGalleryCount((prev) => prev + validFiles.length);
    let uploadedCount = 0;

    for (const file of validFiles) {
      try {
        const uploaded = await uploadImageMutation.mutateAsync(file);
        uploadedCount += 1;
        setImages((prev) => [
          ...prev,
          {
            imageUrl: uploaded.url,
            storageKey: uploaded.key,
            sortOrder: prev.length,
          },
        ]);
      } catch {
        // Error surfaced by Axios interceptor
      } finally {
        setUploadingGalleryCount((prev) => Math.max(0, prev - 1));
      }
    }

    if (uploadedCount > 0) {
      toast.success(`${uploadedCount} gallery photo${uploadedCount === 1 ? '' : 's'} uploaded!`);
    }
  };

  const handleRemoveImage = async (img: StudioImageItem) => {
    setImages((prev) =>
      prev
        .filter((item) => item.storageKey !== img.storageKey)
        .map((item, idx) => ({ ...item, sortOrder: idx }))
    );
    try {
      await deleteImageMutation.mutateAsync(img.storageKey);
    } catch {
      // Non-blocking cleanup
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (name.trim().length < 2) {
      toast.error('Please enter a studio name (at least 2 characters).');
      return;
    }
    if (!categorySlug) {
      toast.error('Please select a studio category.');
      return;
    }
    if (description.trim().length < 10) {
      toast.error('Please write a studio description of at least 10 characters.');
      return;
    }
    if (address.trim().length < 4) {
      toast.error('Please enter the studio street address.');
      return;
    }
    if (roomName.trim().length < 2) {
      toast.error('Please enter a room name.');
      return;
    }

    const rateBdt = Number(hourlyRateBdt);
    const capNum = Number(capacity);
    if (!Number.isFinite(rateBdt) || rateBdt < 1) {
      toast.error('Hourly rate must be at least 1 BDT.');
      return;
    }
    if (!Number.isFinite(capNum) || capNum < 1) {
      toast.error('Room capacity must be at least 1 person.');
      return;
    }

    try {
      await createStudioMutation.mutateAsync({
        name: name.trim(),
        categorySlug,
        description: description.trim(),
        address: address.trim(),
        city: 'Dhaka',
        area,
        status: studioStatus,
        coverImage: coverImage?.imageUrl ?? null,
        images,
        room: {
          name: roomName.trim(),
          description: roomDescription.trim() || undefined,
          capacity: Math.round(capNum),
          hourlyRate: Math.round(rateBdt * 100),
          currency: 'BDT',
          isActive: roomActive,
          schedule,
        },
      });

      toast.success(
        studioStatus === 'PENDING'
          ? 'Studio & room created and submitted for Admin approval!'
          : 'Studio & room saved as Draft!'
      );
      router.push('/dashboard/studios');
    } catch {
      // Handled by Axios interceptor
    }
  };

  if (meLoading) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#F26716]" />
      </div>
    );
  }

  const isApprovedOwner =
    user?.role === 'STUDIO_OWNER' && user.ownerProfile?.verificationStatus === 'APPROVED';

  if (!isApprovedOwner) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-3xl border border-amber-400/30 bg-[#111114] p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-300">
          <Building2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold text-[#F9F8F6]">Approved Studio Owner Required</h1>
        <p className="text-sm text-[#A1A1AA]">
          Only approved Studio Owners can list new studios and rooms. Ask an Administrator to
          approve your Studio Owner profile first.
        </p>
        <Link
          href="/dashboard/studios"
          className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold"
        >
          Back to My Studios
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-7 pb-12">
      {/* Header */}
      <div className="space-y-3">
        <Link
          href="/dashboard/studios"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F9F8F6] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to My Studios & Rooms</span>
        </Link>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#F26716] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
              Studio Listing Builder
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#F9F8F6]">
            List your{' '}
            <span className="font-editorial italic font-normal text-[1.12em] text-[#F5F2EB]">
              creative space
            </span>
            <span className="text-[#F26716]">.</span>
          </h1>
          <p className="text-sm text-[#9E9AA0] max-w-2xl">
            Add your Dhaka studio details, upload gallery photos to Cloudflare R2, configure your
            room pricing, and define exact weekly open days and unavailable hours.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION 1: Studio Identity & Location */}
        <section className="rounded-3xl border border-white/10 bg-[#111114]/95 p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F26716]/15 border border-[#F26716]/30 text-[#F26716]">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#F9F8F6]">1. Studio Identity</h2>
              <p className="text-xs text-[#8E8B94]">
                Basic studio profile, category, and Dhaka neighborhood.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="studio-name" className="block text-xs font-medium text-[#D4D1CB]">
                Studio Name <span className="text-[#F26716]">*</span>
              </label>
              <input
                id="studio-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Daylight Loft Banani"
                className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="studio-category" className="block text-xs font-medium text-[#D4D1CB]">
                Studio Category <span className="text-[#F26716]">*</span>
              </label>
              <select
                id="studio-category"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] cursor-pointer"
              >
                {STATIC_STUDIO_CATEGORIES.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="studio-area" className="block text-xs font-medium text-[#D4D1CB]">
                Area in Dhaka <span className="text-[#F26716]">*</span>
              </label>
              <select
                id="studio-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] cursor-pointer"
              >
                {DHAKA_AREAS.map((item) => (
                  <option key={item} value={item}>
                    {item}, Dhaka
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="studio-address" className="block text-xs font-medium text-[#D4D1CB]">
                Full Street Address <span className="text-[#F26716]">*</span>
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                <input
                  id="studio-address"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House 14, Road 11, Block F, Banani"
                  className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716]"
                />
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="studio-desc" className="block text-xs font-medium text-[#D4D1CB]">
                Studio Description <span className="text-[#F26716]">*</span>
              </label>
              <textarea
                id="studio-desc"
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe natural light, cyclorama walls, acoustic treatment, backdrops, parking, and creator amenities..."
                className="w-full rounded-xl bg-[#09090B] border border-white/10 p-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716] resize-none"
              />
            </div>
          </div>

          {/* Listing Submission Mode */}
          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {[
              {
                value: 'PENDING' as const,
                title: 'Submit for Admin Approval (Pending)',
                desc: 'Sends straight to Admin moderation queue so it can go live quickly.',
              },
              {
                value: 'DRAFT' as const,
                title: 'Save as Draft',
                desc: 'Keep private while you refine photos, pricing, or room schedules.',
              },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStudioStatus(opt.value)}
                className={cn(
                  'rounded-2xl border p-4 text-left transition-all cursor-pointer',
                  studioStatus === opt.value
                    ? 'border-[#F26716] bg-[#F26716]/[0.09]'
                    : 'border-white/10 bg-[#0A0A0D] hover:border-white/20'
                )}
              >
                <p className="text-xs font-semibold text-[#F9F8F6]">{opt.title}</p>
                <p className="text-[11px] text-[#8E8B94] mt-1">{opt.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* SECTION 2: Cover Image + Gallery Photos (Cloudflare R2 Upload + Live Loading & Preview) */}
        <section className="rounded-3xl border border-white/10 bg-[#111114]/95 p-6 sm:p-7 space-y-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F26716]/15 border border-[#F26716]/30 text-[#F26716]">
              <ImagePlus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#F9F8F6]">2. Studio Media</h2>
              <p className="text-xs text-[#8E8B94]">
                Upload a primary Cover Image for cards &amp; tables, plus Gallery Photos for the
                studio details page.
              </p>
            </div>
          </div>

          {/* 2A. Cover Image */}
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0D] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ImageIcon className="h-4 w-4 text-[#F26716] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[#F9F8F6]">
                    Cover Image{' '}
                    <span className="ml-1.5 rounded-full border border-[#F26716]/40 bg-[#F26716]/12 px-2 py-0.5 text-[10px] font-medium text-[#FFB07C]">
                      Shown Everywhere
                    </span>
                  </p>
                  <p className="text-xs text-[#8E8B94] mt-0.5">
                    Displayed on studio cards, search results, owner dashboard, and admin table.
                  </p>
                </div>
              </div>

              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleCoverSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-[#F26716]/40 bg-[#F26716]/15 hover:bg-[#F26716]/25 text-xs font-semibold text-[#FFB07C] transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
              >
                {isUploadingCover ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Uploading Cover...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>{coverImage ? 'Replace Cover' : 'Upload Cover Image'}</span>
                  </>
                )}
              </button>
            </div>

            {coverImage ? (
              <div className="relative aspect-[16/7] w-full rounded-2xl overflow-hidden border border-white/12 bg-[#09090B]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverImage.imageUrl}
                  alt="Studio cover preview"
                  className={cn(
                    'h-full w-full object-cover transition-opacity',
                    isUploadingCover && 'opacity-40'
                  )}
                />
                {isUploadingCover && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 backdrop-blur-xs">
                    <Loader2 className="h-7 w-7 animate-spin text-[#F26716]" />
                    <span className="text-xs font-medium text-[#F9F8F6]">
                      Uploading new cover image...
                    </span>
                  </div>
                )}
                <span className="absolute top-3 left-3 rounded-full bg-[#09090B]/85 border border-[#F26716]/50 px-3 py-1 text-[11px] font-semibold text-[#FFB07C]">
                  Cover Photo
                </span>
                {!isUploadingCover && (
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    aria-label="Remove cover image"
                    className="absolute top-3 right-3 h-8 px-3 rounded-xl bg-black/75 hover:bg-rose-600 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={isUploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="w-full rounded-2xl border border-dashed border-white/15 hover:border-[#F26716]/50 bg-[#09090B] py-9 px-4 text-center space-y-2 transition-colors cursor-pointer disabled:cursor-wait"
              >
                {isUploadingCover ? (
                  <>
                    <Loader2 className="h-7 w-7 animate-spin text-[#F26716] mx-auto" />
                    <p className="text-sm font-medium text-[#F9F8F6]">
                      Uploading cover image to Cloudflare R2...
                    </p>
                    <p className="text-xs text-[#8E8B94]">Please wait a moment</p>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-7 w-7 text-[#F26716] mx-auto" />
                    <p className="text-sm font-medium text-[#F9F8F6]">
                      Click to upload main studio cover photo
                    </p>
                    <p className="text-xs text-[#71717A]">
                      Recommended 16:9 landscape · JPEG, PNG, WebP, or AVIF · Max 5 MB
                    </p>
                  </>
                )}
              </button>
            )}
          </div>

          {/* 2B. Gallery Photos */}
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0D] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Images className="h-4 w-4 text-[#F26716] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[#F9F8F6]">
                    Gallery Photos{' '}
                    <span className="ml-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-[#C8C4BC]">
                      Details Page ({images.length}/8)
                    </span>
                  </p>
                  <p className="text-xs text-[#8E8B94] mt-0.5">
                    Showcase interior angles, lighting rigs, backdrops, and lounge area in studio
                    details.
                  </p>
                </div>
              </div>

              <input
                ref={galleryInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleGallerySelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingGalleryCount > 0 || images.length >= 8}
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-white/15 bg-white/[0.04] hover:border-[#F26716]/45 hover:bg-[#F26716]/12 text-xs font-semibold text-[#F9F8F6] transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
              >
                {uploadingGalleryCount > 0 ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F26716]" />
                    <span>Uploading ({uploadingGalleryCount} left)...</span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-3.5 w-3.5 text-[#F26716]" />
                    <span>Add Gallery Photos ({images.length}/8)</span>
                  </>
                )}
              </button>
            </div>

            {images.length === 0 && uploadingGalleryCount === 0 ? (
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="w-full rounded-2xl border border-dashed border-white/15 hover:border-[#F26716]/50 bg-[#09090B] py-8 px-4 text-center space-y-1.5 transition-colors cursor-pointer"
              >
                <Images className="h-6 w-6 text-[#9E9AA0] mx-auto" />
                <p className="text-sm font-medium text-[#F9F8F6]">
                  Click to add multiple gallery photos
                </p>
                <p className="text-xs text-[#71717A]">
                  Up to 8 images · JPEG, PNG, WebP, or AVIF · Max 5 MB each
                </p>
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {images.map((img, index) => (
                  <div
                    key={img.storageKey}
                    className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/12 bg-[#09090B]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.imageUrl}
                      alt={`Gallery preview ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-[#E4E0D8]">
                      #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(img)}
                      aria-label="Remove gallery image"
                      className="absolute top-2 right-2 h-7 w-7 rounded-lg bg-black/75 hover:bg-rose-600 text-white inline-flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {/* Live Uploading Skeleton Cards */}
                {Array.from({ length: uploadingGalleryCount }).map((_, idx) => (
                  <div
                    key={`uploading-${idx}`}
                    className="aspect-[4/3] rounded-2xl border border-[#F26716]/35 bg-[#141418] animate-pulse flex flex-col items-center justify-center gap-2 px-2 text-center"
                  >
                    <Loader2 className="h-5 w-5 animate-spin text-[#F26716]" />
                    <span className="text-[11px] font-medium text-[#FFB07C]">Uploading...</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 3: Primary Room Details & Status */}
        <section className="rounded-3xl border border-white/10 bg-[#111114]/95 p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F26716]/15 border border-[#F26716]/30 text-[#F26716]">
              <DoorOpen className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#F9F8F6]">3. Primary Studio Room</h2>
              <p className="text-xs text-[#8E8B94]">
                Set room details, hourly BDT rate, crew capacity, and Active/Inactive status.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3 md:col-span-1 space-y-1.5">
              <label htmlFor="room-name" className="block text-xs font-medium text-[#D4D1CB]">
                Room Name <span className="text-[#F26716]">*</span>
              </label>
              <input
                id="room-name"
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="e.g. Cyclorama Stage A"
                className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="room-rate" className="block text-xs font-medium text-[#D4D1CB]">
                Hourly Rate (BDT ৳) <span className="text-[#F26716]">*</span>
              </label>
              <input
                id="room-rate"
                type="number"
                min={1}
                required
                value={hourlyRateBdt}
                onChange={(e) => setHourlyRateBdt(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] tabular-nums focus:outline-none focus:border-[#F26716]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="room-capacity" className="block text-xs font-medium text-[#D4D1CB]">
                Capacity (Crew / Guests) <span className="text-[#F26716]">*</span>
              </label>
              <input
                id="room-capacity"
                type="number"
                min={1}
                max={200}
                required
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] tabular-nums focus:outline-none focus:border-[#F26716]"
              />
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label htmlFor="room-desc" className="block text-xs font-medium text-[#D4D1CB]">
                Room Highlights & Gear <span className="text-[#71717A]">(optional)</span>
              </label>
              <textarea
                id="room-desc"
                rows={2}
                value={roomDescription}
                onChange={(e) => setRoomDescription(e.target.value)}
                placeholder="White seamless backdrop, 3x Godox strobes, C-stands, dressing vanity, AC..."
                className="w-full rounded-xl bg-[#09090B] border border-white/10 p-3.5 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716] resize-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0A0A0D] px-4 py-3.5">
            <div>
              <p className="text-xs font-semibold text-[#F9F8F6]">Initial Room Status</p>
              <p className="text-[11px] text-[#8E8B94]">
                Active rooms open immediately once your studio is approved; Inactive rooms stay
                paused.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-[#121216] border border-white/10">
              <button
                type="button"
                onClick={() => setRoomActive(true)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all',
                  roomActive
                    ? 'bg-emerald-500 text-[#09090B] font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
                )}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setRoomActive(false)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all',
                  !roomActive
                    ? 'bg-white/15 text-[#F9F8F6] font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
                )}
              >
                Inactive
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 4: Slot Availability & Unavailable Hours */}
        <section className="rounded-3xl border border-white/10 bg-[#111114]/95 p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F26716]/15 border border-[#F26716]/30 text-[#F26716]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#F9F8F6]">
                4. Slot Availability & Unavailable Hours
              </h2>
              <p className="text-xs text-[#8E8B94]">
                Configure open days, weekly off-days (e.g. Friday/Monday), and exact unavailable
                hours.
              </p>
            </div>
          </div>

          <SlotScheduleBuilder
            value={schedule}
            onChange={setSchedule}
            disabled={createStudioMutation.isPending}
          />
        </section>

        {/* Submit Footer Bar */}
        <div className="rounded-3xl border border-white/12 bg-[#141418]/95 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs text-[#C8C4BC]">
            <Sparkles className="h-4 w-4 text-[#F26716] shrink-0" />
            <span>
              <strong>৳{Number(hourlyRateBdt || 0).toLocaleString()}/hr</strong> ·{' '}
              {schedule.allDaysOpen ? '7 days open' : `${7 - schedule.offDays.length} days open`} ·{' '}
              {coverImage ? 'Cover ready' : 'No cover'} · {images.length} gallery photo
              {images.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/studios"
              className="inline-flex items-center justify-center h-11 px-5 rounded-xl border border-white/12 text-xs font-medium text-[#D4D1CB] hover:bg-white/[0.05]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={createStudioMutation.isPending || isAnyUploading}
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold transition-all shadow-[0_12px_32px_-12px_rgba(242,103,22,0.8)] disabled:opacity-50 cursor-pointer"
            >
              {createStudioMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating Studio...</span>
                </>
              ) : isAnyUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Uploading Images...</span>
                </>
              ) : (
                <>
                  <span>Create Studio & Room</span>
                  <ArrowUpRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
