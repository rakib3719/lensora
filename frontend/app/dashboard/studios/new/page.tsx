'use client';

import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  DoorOpen,
  Image as ImageIcon,
  ImagePlus,
  Images,
  MapPin,
  Package,
  Plus,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { SlotScheduleBuilder } from '@/components/studios/slot-schedule-builder';
import {
  DHAKA_AREAS,
  formatBdtFromMinor,
  STATIC_STUDIO_CATEGORIES,
} from '@/components/studios/studio-badges';
import { useCurrentUser } from '@/hooks/use-auth';
import {
  useCreateOwnerStudio,
  useDeleteStudioImage,
  useStudioCategories,
  useStudioFacilities,
  useUploadStudioImage,
} from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type {
  CreateEquipmentPayload,
  EquipmentPricingType,
  RoomSchedulePayload,
  StudioImageItem,
} from '@/types/studio';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

type FormFieldErrors = Partial<
  Record<
    'name' | 'categorySlug' | 'address' | 'description' | 'roomName' | 'hourlyRate' | 'capacity',
    string
  >
>;

export default function NewStudioPage() {
  const router = useRouter();
  const { data: user, isLoading: meLoading } = useCurrentUser();
  const { data: apiCategories = [], isLoading: categoriesLoading } = useStudioCategories();
  const { data: facilities = [], isLoading: facilitiesLoading } = useStudioFacilities();
  const uploadImageMutation = useUploadStudioImage();
  const deleteImageMutation = useDeleteStudioImage();
  const createStudioMutation = useCreateOwnerStudio();

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // 1. Basic Info & Category/Location
  const [name, setName] = useState('');
  const [categorySlug, setCategorySlug] = useState<string>(STATIC_STUDIO_CATEGORIES[0].slug);
  const [description, setDescription] = useState('');
  const [area, setArea] = useState<string>('Banani');
  const [address, setAddress] = useState('');
  const [studioStatus, setStudioStatus] = useState<'PENDING' | 'DRAFT'>('PENDING');

  // 3. Pricing & Capacity (Primary Room)
  const [roomName, setRoomName] = useState('Main Studio Room');
  const [roomDescription, setRoomDescription] = useState('');
  const [capacity, setCapacity] = useState('8');
  const [hourlyRateBdt, setHourlyRateBdt] = useState('25');
  const [roomActive, setRoomActive] = useState(true);

  // 4. Cover Image & Gallery + Drag-and-drop states
  const [coverImage, setCoverImage] = useState<{ imageUrl: string; storageKey: string } | null>(
    null
  );
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isCoverDragging, setIsCoverDragging] = useState(false);
  const [images, setImages] = useState<StudioImageItem[]>([]);
  const [uploadingGalleryCount, setUploadingGalleryCount] = useState(0);
  const [isGalleryDragging, setIsGalleryDragging] = useState(false);

  // 5. Equipment & Facilities
  const [selectedFacilityIds, setSelectedFacilityIds] = useState<string[]>([]);
  const [equipmentDrafts, setEquipmentDrafts] = useState<CreateEquipmentPayload[]>([]);
  const [eqName, setEqName] = useState('');
  const [eqPriceBdt, setEqPriceBdt] = useState('5');
  const [eqPricingType, setEqPricingType] = useState<EquipmentPricingType>('PER_SESSION');
  const [eqQuantity, setEqQuantity] = useState('1');

  // 6. Availability Schedule
  const [schedule, setSchedule] = useState<RoomSchedulePayload>({
    allDaysOpen: true,
    offDays: [],
    startTime: '09:00',
    endTime: '22:00',
    recurringUnavailableHours: [],
    blockedDateSlots: [],
    horizonDays: 14,
  });

  // Inline Validation Errors
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});

  const isAnyUploading = isUploadingCover || uploadingGalleryCount > 0;

  const isDirty = useMemo(
    () =>
      Boolean(
        name.trim() ||
          description.trim() ||
          address.trim() ||
          coverImage ||
          images.length > 0 ||
          equipmentDrafts.length > 0 ||
          selectedFacilityIds.length > 0
      ),
    [name, description, address, coverImage, images.length, equipmentDrafts.length, selectedFacilityIds.length]
  );

  // Unsaved changes browser navigation guard
  useEffect(() => {
    if (!isDirty || createStudioMutation.isSuccess) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, createStudioMutation.isSuccess]);

  const categoryChoices = useMemo(() => {
    if (apiCategories.length > 0) {
      return apiCategories;
    }
    return STATIC_STUDIO_CATEGORIES.map((c) => ({
      id: '',
      slug: c.slug,
      name: c.name,
      description: c.description,
    }));
  }, [apiCategories]);

  const selectedCategoryObj = categoryChoices.find((c) => c.slug === categorySlug);

  const uploadCoverFile = async (file: File) => {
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

  const handleCoverSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      await uploadCoverFile(file);
    }
  };

  const handleRemoveCover = async () => {
    if (!coverImage) return;
    const keyToDelete = coverImage.storageKey;
    setCoverImage(null);
    await deleteImageMutation.mutateAsync(keyToDelete).catch(() => undefined);
  };

  const uploadGalleryFiles = async (selectedFiles: File[]) => {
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

  const handleGallerySelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = '';
    await uploadGalleryFiles(selectedFiles);
  };

  const handleRemoveImage = async (img: StudioImageItem) => {
    setImages((prev) =>
      prev
        .filter((item) => item.storageKey !== img.storageKey)
        .map((item, idx) => ({ ...item, sortOrder: idx }))
    );
    await deleteImageMutation.mutateAsync(img.storageKey).catch(() => undefined);
  };

  const handleAddEquipmentDraft = () => {
    if (eqName.trim().length < 2) {
      toast.error('Equipment name must be at least 2 characters.');
      return;
    }
    const priceBdt = Number(eqPriceBdt);
    const qty = Number(eqQuantity);
    if (!Number.isFinite(priceBdt) || priceBdt < 0) {
      toast.error('Equipment price must be $0 USD or higher.');
      return;
    }
    if (!Number.isFinite(qty) || qty < 1) {
      toast.error('Quantity must be at least 1.');
      return;
    }

    setEquipmentDrafts((prev) => [
      ...prev,
      {
        name: eqName.trim(),
        price: Math.round(priceBdt * 100),
        pricingType: eqPricingType,
        availableQuantity: Math.round(qty),
        isActive: true,
      },
    ]);
    setEqName('');
    setEqPriceBdt('5');
    setEqQuantity('1');
  };

  const validateAll = (): FormFieldErrors => {
    const next: FormFieldErrors = {};
    if (name.trim().length < 2) {
      next.name = 'Studio name must be at least 2 characters.';
    }
    if (!categorySlug) {
      next.categorySlug = 'Please select a studio category.';
    }
    if (address.trim().length < 4) {
      next.address = 'Please enter a valid Dhaka street address (at least 4 characters).';
    }
    if (description.trim().length < 10) {
      next.description = 'Description must be at least 10 characters so creators know what is included.';
    }
    if (roomName.trim().length < 2) {
      next.roomName = 'Room name must be at least 2 characters.';
    }
    const rateBdt = Number(hourlyRateBdt);
    if (!Number.isFinite(rateBdt) || rateBdt < 1) {
      next.hourlyRate = 'Hourly rate must be at least $1 USD.';
    }
    const capNum = Number(capacity);
    if (!Number.isFinite(capNum) || capNum < 1 || capNum > 200) {
      next.capacity = 'Capacity must be between 1 and 200 people.';
    }
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors = validateAll();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error('Please review the highlighted fields before submitting.');
      return;
    }

    const rateBdt = Number(hourlyRateBdt);
    const capNum = Number(capacity);

    try {
      await createStudioMutation.mutateAsync({
        name: name.trim(),
        ...(selectedCategoryObj?.id ? { categoryId: selectedCategoryObj.id } : { categorySlug }),
        description: description.trim(),
        address: address.trim(),
        city: 'Dhaka',
        area,
        status: studioStatus,
        coverImage: coverImage?.imageUrl ?? images[0]?.imageUrl ?? null,
        images,
        facilityIds: selectedFacilityIds,
        equipment: equipmentDrafts,
        room: {
          name: roomName.trim(),
          description: roomDescription.trim() || undefined,
          capacity: Math.round(capNum),
          hourlyRate: Math.round(rateBdt * 100),
          currency: 'USD',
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
        <LensoraLoader
          layout="stacked"
          size="lg"
          tone="brand"
          label="Preparing studio builder..."
          description="Loading your owner workspace"
        />
      </div>
    );
  }

  const isApprovedOwner =
    user?.role === 'STUDIO_OWNER' && user.ownerProfile?.verificationStatus === 'APPROVED';

  if (!isApprovedOwner) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-3xl border border-amber-400/30 bg-[#171717] p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-300">
          <Building2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold text-[#FAFAFA]">Approved Studio Owner Required</h1>
        <p className="text-sm text-[#A3A3A3]">
          Only approved Studio Owners can list new studios and rooms. Ask an Administrator to
          approve your Studio Owner profile first.
        </p>
        <Link
          href="/dashboard/studios"
          className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-sm font-semibold"
        >
          Back to My Studios
        </Link>
      </div>
    );
  }

  const previewRateMinor = Math.max(0, Math.round(Number(hourlyRateBdt || 0) * 100));
  const previewCover = coverImage?.imageUrl ?? images[0]?.imageUrl ?? null;

  return (
    <div className="max-w-5xl mx-auto space-y-7 pb-12">
      {/* Header */}
      <div className="space-y-3">
        <Link
          href="/dashboard/studios"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to My Studios &amp; Rooms</span>
        </Link>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#FF6B2C] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#A3A3A3]">
              Studio Listing Builder
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
            List your creative space
          </h1>
          <p className="text-sm text-[#A3A3A3] max-w-2xl">
            Complete the 7 sections below to publish a Dhaka studio with its primary room, R2 media,
            included facilities, equipment add-ons, and hourly slot schedule.
          </p>
        </div>
      </div>

      {Object.keys(fieldErrors).length > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-5 py-4 flex items-start gap-3 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-rose-100">Please fix the following before saving:</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {Object.values(fieldErrors).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* SECTION 1: Basic Information */}
        <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C]">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#FAFAFA]">1. Basic Information</h2>
              <p className="text-xs text-[#A3A3A3]">
                Give creators a clear studio name, detailed overview, and submission status.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="studio-name" className="block text-xs font-medium text-[#D4D4D4]">
                Studio Name <span className="text-[#FF6B2C]">*</span>
              </label>
              <input
                id="studio-name"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                }}
                placeholder="e.g. Daylight Loft Banani"
                className={cn(
                  'w-full h-11 rounded-xl bg-[#0D0D0D] border px-3.5 text-sm text-[#FAFAFA] placeholder:text-[#525252] focus:outline-none focus:border-[#FF6B2C]',
                  fieldErrors.name ? 'border-rose-500' : 'border-[#292929]'
                )}
              />
              {fieldErrors.name && <p className="text-xs text-rose-400">{fieldErrors.name}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="studio-desc" className="block text-xs font-medium text-[#D4D4D4]">
                Studio Description <span className="text-[#FF6B2C]">*</span>
              </label>
              <textarea
                id="studio-desc"
                required
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (fieldErrors.description)
                    setFieldErrors((p) => ({ ...p, description: undefined }));
                }}
                placeholder="Describe natural light, cyclorama walls, acoustic treatment, backdrops, parking, and creator amenities..."
                className={cn(
                  'w-full rounded-xl bg-[#0D0D0D] border p-3.5 text-sm text-[#FAFAFA] placeholder:text-[#525252] focus:outline-none focus:border-[#FF6B2C] resize-none',
                  fieldErrors.description ? 'border-rose-500' : 'border-[#292929]'
                )}
              />
              {fieldErrors.description && (
                <p className="text-xs text-rose-400">{fieldErrors.description}</p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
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
                    'rounded-xl border p-4 text-left transition-all cursor-pointer',
                    studioStatus === opt.value
                      ? 'border-[#FF6B2C] bg-[#FF6B2C]/[0.10]'
                      : 'border-[#292929] bg-[#0D0D0D] hover:border-[#404040]'
                  )}
                >
                  <p className="text-xs font-semibold text-[#FAFAFA]">{opt.title}</p>
                  <p className="text-[11px] text-[#A3A3A3] mt-1">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 2: Studio Category & Location */}
        <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C]">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#FAFAFA]">
                2. Studio Category &amp; Location
              </h2>
              <p className="text-xs text-[#A3A3A3]">
                Select the primary studio discipline and Dhaka neighborhood.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="studio-category" className="block text-xs font-medium text-[#D4D4D4]">
                Studio Category <span className="text-[#FF6B2C]">*</span>
              </label>
              <select
                id="studio-category"
                disabled={categoriesLoading}
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
              >
                {categoryChoices.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="studio-area" className="block text-xs font-medium text-[#D4D4D4]">
                Area in Dhaka <span className="text-[#FF6B2C]">*</span>
              </label>
              <select
                id="studio-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
              >
                {DHAKA_AREAS.map((item) => (
                  <option key={item} value={item}>
                    {item}, Dhaka
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="studio-address" className="block text-xs font-medium text-[#D4D4D4]">
                Full Street Address <span className="text-[#FF6B2C]">*</span>
              </label>
              <input
                id="studio-address"
                required
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (fieldErrors.address) setFieldErrors((p) => ({ ...p, address: undefined }));
                }}
                placeholder="House 14, Road 11, Block F, Banani"
                className={cn(
                  'w-full h-11 rounded-xl bg-[#0D0D0D] border px-3.5 text-sm text-[#FAFAFA] placeholder:text-[#525252] focus:outline-none focus:border-[#FF6B2C]',
                  fieldErrors.address ? 'border-rose-500' : 'border-[#292929]'
                )}
              />
              {fieldErrors.address && (
                <p className="text-xs text-rose-400">{fieldErrors.address}</p>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 3: Primary Room Pricing & Capacity */}
        <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C]">
              <DoorOpen className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#FAFAFA]">
                3. Pricing &amp; Capacity (Primary Room)
              </h2>
              <p className="text-xs text-[#A3A3A3]">
                Configure hourly USD pricing, maximum crew size, and initial room status. You can
                add more rooms anytime.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3 md:col-span-1 space-y-1.5">
              <label htmlFor="room-name" className="block text-xs font-medium text-[#D4D4D4]">
                Room Name <span className="text-[#FF6B2C]">*</span>
              </label>
              <input
                id="room-name"
                required
                value={roomName}
                onChange={(e) => {
                  setRoomName(e.target.value);
                  if (fieldErrors.roomName) setFieldErrors((p) => ({ ...p, roomName: undefined }));
                }}
                placeholder="e.g. Cyclorama Stage A"
                className={cn(
                  'w-full h-11 rounded-xl bg-[#0D0D0D] border px-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]',
                  fieldErrors.roomName ? 'border-rose-500' : 'border-[#292929]'
                )}
              />
              {fieldErrors.roomName && (
                <p className="text-xs text-rose-400">{fieldErrors.roomName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="room-rate" className="block text-xs font-medium text-[#D4D4D4]">
                Hourly Rate (USD $) <span className="text-[#FF6B2C]">*</span>
              </label>
              <input
                id="room-rate"
                type="number"
                min={1}
                required
                value={hourlyRateBdt}
                onChange={(e) => {
                  setHourlyRateBdt(e.target.value);
                  if (fieldErrors.hourlyRate)
                    setFieldErrors((p) => ({ ...p, hourlyRate: undefined }));
                }}
                className={cn(
                  'w-full h-11 rounded-xl bg-[#0D0D0D] border px-3.5 text-sm text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#FF6B2C]',
                  fieldErrors.hourlyRate ? 'border-rose-500' : 'border-[#292929]'
                )}
              />
              <p className="text-[11px] text-[#737373]">
                Preview: {formatBdtFromMinor(previewRateMinor, 'USD')}/hour
              </p>
              {fieldErrors.hourlyRate && (
                <p className="text-xs text-rose-400">{fieldErrors.hourlyRate}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="room-capacity" className="block text-xs font-medium text-[#D4D4D4]">
                Capacity (Crew / Guests) <span className="text-[#FF6B2C]">*</span>
              </label>
              <input
                id="room-capacity"
                type="number"
                min={1}
                max={200}
                required
                value={capacity}
                onChange={(e) => {
                  setCapacity(e.target.value);
                  if (fieldErrors.capacity) setFieldErrors((p) => ({ ...p, capacity: undefined }));
                }}
                className={cn(
                  'w-full h-11 rounded-xl bg-[#0D0D0D] border px-3.5 text-sm text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#FF6B2C]',
                  fieldErrors.capacity ? 'border-rose-500' : 'border-[#292929]'
                )}
              />
              {fieldErrors.capacity && (
                <p className="text-xs text-rose-400">{fieldErrors.capacity}</p>
              )}
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label htmlFor="room-desc" className="block text-xs font-medium text-[#D4D4D4]">
                Room Highlights &amp; Specs <span className="text-[#737373]">(optional)</span>
              </label>
              <textarea
                id="room-desc"
                rows={2}
                value={roomDescription}
                onChange={(e) => setRoomDescription(e.target.value)}
                placeholder="White seamless backdrop, 3x Godox strobes, C-stands, dressing vanity, AC..."
                className="w-full rounded-xl bg-[#0D0D0D] border border-[#292929] p-3.5 text-sm text-[#FAFAFA] placeholder:text-[#525252] focus:outline-none focus:border-[#FF6B2C] resize-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#292929] bg-[#0D0D0D] px-4 py-3.5">
            <div>
              <p className="text-xs font-semibold text-[#FAFAFA]">Initial Room Status</p>
              <p className="text-[11px] text-[#A3A3A3]">
                Active rooms open immediately once your studio is approved; Inactive rooms stay
                paused.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-[#171717] border border-[#292929]">
              <button
                type="button"
                onClick={() => setRoomActive(true)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all',
                  roomActive
                    ? 'bg-emerald-500 text-[#0D0D0D] font-semibold'
                    : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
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
                    ? 'bg-white/15 text-[#FAFAFA] font-semibold'
                    : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
                )}
              >
                Inactive
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 4: Images & Gallery (with Drag & Drop) */}
        <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C]">
              <ImagePlus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#FAFAFA]">4. Images &amp; Gallery</h2>
              <p className="text-xs text-[#A3A3A3]">
                Drag and drop or browse to upload your Cover Image and up to 8 Gallery Photos to
                Cloudflare R2.
              </p>
            </div>
          </div>

          {/* 4A. Cover Image */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsCoverDragging(true);
            }}
            onDragLeave={() => setIsCoverDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsCoverDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void uploadCoverFile(file);
            }}
            className={cn(
              'rounded-xl border bg-[#0D0D0D] p-5 space-y-4 transition-colors',
              isCoverDragging ? 'border-[#FF6B2C] bg-[#FF6B2C]/[0.06]' : 'border-[#292929]'
            )}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ImageIcon className="h-4 w-4 text-[#FF6B2C] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[#FAFAFA]">Cover Image</p>
                  <p className="text-xs text-[#A3A3A3] mt-0.5">
                    Primary photo displayed on search cards, owner dashboard, and studio header.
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
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-[#FF6B2C]/40 bg-[#FF6B2C]/15 hover:bg-[#FF6B2C]/25 text-xs font-semibold text-[#FF6B2C] transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
              >
                {isUploadingCover ? (
                  <>
                    <LensoraLoader size="xs" tone="current" />
                    <span>Uploading Cover...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>{coverImage ? 'Replace Cover' : 'Upload Cover'}</span>
                  </>
                )}
              </button>
            </div>

            {coverImage ? (
              <div className="relative aspect-[16/7] w-full rounded-xl overflow-hidden border border-[#292929] bg-[#0D0D0D]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverImage.imageUrl}
                  alt="Studio cover preview"
                  className={cn(
                    'h-full w-full object-cover transition-opacity',
                    isUploadingCover && 'opacity-40'
                  )}
                />
                <span className="absolute top-3 left-3 rounded-full bg-[#0D0D0D]/90 border border-[#FF6B2C]/50 px-3 py-1 text-[11px] font-semibold text-[#FF6B2C]">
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
                className="w-full rounded-xl border border-dashed border-[#38332F] hover:border-[#FF6B2C]/60 bg-[#121212] py-8 px-4 text-center space-y-2 transition-colors cursor-pointer"
              >
                {isUploadingCover ? (
                  <LensoraLoader size="md" tone="brand" className="mx-auto" />
                ) : (
                  <UploadCloud className="h-7 w-7 text-[#FF6B2C] mx-auto" />
                )}
                <p className="text-sm font-medium text-[#FAFAFA]">
                  {isUploadingCover
                    ? 'Uploading cover image to Cloudflare R2...'
                    : 'Drag & drop cover photo here, or click to browse'}
                </p>
                <p className="text-xs text-[#737373]">
                  JPEG, PNG, WebP, or AVIF · Max 5 MB
                </p>
              </button>
            )}
          </div>

          {/* 4B. Gallery Photos */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsGalleryDragging(true);
            }}
            onDragLeave={() => setIsGalleryDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsGalleryDragging(false);
              const files = Array.from(e.dataTransfer.files ?? []);
              if (files.length > 0) void uploadGalleryFiles(files);
            }}
            className={cn(
              'rounded-xl border bg-[#0D0D0D] p-5 space-y-4 transition-colors',
              isGalleryDragging ? 'border-[#FF6B2C] bg-[#FF6B2C]/[0.06]' : 'border-[#292929]'
            )}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Images className="h-4 w-4 text-[#FF6B2C] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[#FAFAFA]">
                    Gallery Photos ({images.length}/8)
                  </p>
                  <p className="text-xs text-[#A3A3A3] mt-0.5">
                    Drag &amp; drop multiple photos. You can also promote any gallery photo as your
                    Cover Image.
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
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/50 text-xs font-semibold text-[#FAFAFA] transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
              >
                <ImagePlus className="h-3.5 w-3.5 text-[#FF6B2C]" />
                <span>
                  {uploadingGalleryCount > 0
                    ? `Uploading (${uploadingGalleryCount} left)...`
                    : `Add Photos (${images.length}/8)`}
                </span>
              </button>
            </div>

            {images.length === 0 && uploadingGalleryCount === 0 ? (
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-[#38332F] hover:border-[#FF6B2C]/60 bg-[#121212] py-8 px-4 text-center space-y-1.5 transition-colors cursor-pointer"
              >
                <Images className="h-6 w-6 text-[#A3A3A3] mx-auto" />
                <p className="text-sm font-medium text-[#FAFAFA]">
                  Drag &amp; drop gallery photos, or click to select
                </p>
                <p className="text-xs text-[#737373]">Up to 8 images · Max 5 MB each</p>
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {images.map((img, index) => (
                  <div
                    key={img.storageKey}
                    className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-[#292929] bg-[#171717]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.imageUrl}
                      alt={`Gallery preview ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCoverImage({ imageUrl: img.imageUrl, storageKey: img.storageKey });
                          toast.success('Selected as studio cover photo.');
                        }}
                        className="h-6 px-2 rounded bg-black/75 hover:bg-[#FF6B2C] text-white hover:text-[#0D0D0D] text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Star className="h-2.5 w-2.5" />
                        <span>Set Cover</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(img)}
                        aria-label="Remove gallery image"
                        className="h-6 w-6 rounded bg-black/75 hover:bg-rose-600 text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}

                {Array.from({ length: uploadingGalleryCount }).map((_, idx) => (
                  <div
                    key={`uploading-${idx}`}
                    className="aspect-[4/3] rounded-xl border border-[#FF6B2C]/35 bg-[#171717] animate-pulse flex flex-col items-center justify-center gap-2"
                  >
                    <LensoraLoader size="md" tone="brand" />
                    <span className="text-[11px] text-[#FF6B2C]">Uploading...</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 5: Equipment & Facilities */}
        <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C]">
              <Package className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#FAFAFA]">
                5. Equipment &amp; Facilities
              </h2>
              <p className="text-xs text-[#A3A3A3]">
                Select included studio amenities and add optional rental gear creators can book
                with their session.
              </p>
            </div>
          </div>

          {/* Facilities */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#FAFAFA]">Included Studio Facilities</p>
            {facilitiesLoading ? (
              <div className="h-16 rounded-xl bg-[#0D0D0D] animate-pulse" />
            ) : facilities.length === 0 ? (
              <p className="text-xs text-[#737373]">No platform facilities loaded.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {facilities.map((fac) => {
                  const checked = selectedFacilityIds.includes(fac.id);
                  return (
                    <button
                      key={fac.id}
                      type="button"
                      onClick={() =>
                        setSelectedFacilityIds((prev) =>
                          prev.includes(fac.id)
                            ? prev.filter((id) => id !== fac.id)
                            : [...prev, fac.id]
                        )
                      }
                      className={cn(
                        'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs text-left cursor-pointer transition-colors',
                        checked
                          ? 'border-[#FF6B2C] bg-[#FF6B2C]/12 text-[#FAFAFA]'
                          : 'border-[#292929] bg-[#0D0D0D] text-[#A3A3A3] hover:text-[#FAFAFA]'
                      )}
                    >
                      <span
                        className={cn(
                          'h-4 w-4 rounded flex items-center justify-center border shrink-0',
                          checked
                            ? 'bg-[#FF6B2C] border-[#FF6B2C] text-[#0D0D0D]'
                            : 'border-[#404040]'
                        )}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span className="truncate">{fac.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Paid Equipment Add-Ons */}
          <div className="space-y-3 pt-4 border-t border-[#292929]">
            <p className="text-xs font-semibold text-[#FAFAFA]">
              Optional Paid Equipment Add-Ons ({equipmentDrafts.length})
            </p>
            <div className="grid sm:grid-cols-12 gap-2.5 rounded-xl border border-[#292929] bg-[#0D0D0D] p-3.5">
              <input
                type="text"
                value={eqName}
                onChange={(e) => setEqName(e.target.value)}
                placeholder="Gear name (e.g. Aputure 300d II)"
                className="sm:col-span-4 h-10 rounded-xl bg-[#171717] border border-[#292929] px-3 text-xs text-[#FAFAFA]"
              />
              <input
                type="number"
                min={0}
                value={eqPriceBdt}
                onChange={(e) => setEqPriceBdt(e.target.value)}
                placeholder="USD price"
                className="sm:col-span-2 h-10 rounded-xl bg-[#171717] border border-[#292929] px-3 text-xs text-[#FAFAFA]"
              />
              <select
                value={eqPricingType}
                onChange={(e) => setEqPricingType(e.target.value as EquipmentPricingType)}
                className="sm:col-span-3 h-10 rounded-xl bg-[#171717] border border-[#292929] px-3 text-xs text-[#FAFAFA]"
              >
                <option value="PER_SESSION">Per Session</option>
                <option value="PER_HOUR">Per Hour</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={eqQuantity}
                onChange={(e) => setEqQuantity(e.target.value)}
                placeholder="Qty"
                className="sm:col-span-1 h-10 rounded-xl bg-[#171717] border border-[#292929] px-2.5 text-xs text-[#FAFAFA]"
              />
              <button
                type="button"
                onClick={handleAddEquipmentDraft}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/40 text-xs font-semibold text-[#FF6B2C] hover:bg-[#FF6B2C]/25 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Gear</span>
              </button>
            </div>

            {equipmentDrafts.length > 0 && (
              <div className="space-y-2">
                {equipmentDrafts.map((eq, idx) => (
                  <div
                    key={`${eq.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#292929] bg-[#0D0D0D] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#FAFAFA]">{eq.name}</span>
                      <span className="text-[#A3A3A3] ml-2">
                        Qty {eq.availableQuantity} · {formatBdtFromMinor(eq.price)}{' '}
                        {eq.pricingType === 'PER_HOUR' ? '/ hour' : '/ session'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEquipmentDrafts((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${eq.name}`}
                      className="text-rose-300 hover:text-rose-200 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 6: Availability */}
        <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#FAFAFA]">
                6. Availability &amp; Maintenance Blocks
              </h2>
              <p className="text-xs text-[#A3A3A3]">
                Configure open days, weekly off-days, recurring daily breaks, and specific date
                blocks.
              </p>
            </div>
          </div>

          <SlotScheduleBuilder
            value={schedule}
            onChange={setSchedule}
            disabled={createStudioMutation.isPending}
          />
        </section>

        {/* SECTION 7: Review & Submit (with Live Room Card Preview) */}
        <section className="rounded-2xl border border-[#292929] bg-[#171717] p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 text-[#FF6B2C]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#FAFAFA]">7. Review &amp; Submit</h2>
              <p className="text-xs text-[#A3A3A3]">
                Preview how your studio &amp; primary room appear before saving.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#292929] bg-[#0D0D0D] p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
            <div className="h-32 sm:w-48 rounded-xl overflow-hidden border border-[#292929] bg-[#171717] shrink-0 flex items-center justify-center">
              {previewCover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewCover} alt="Studio preview" className="h-full w-full object-cover" />
              ) : (
                <Building2 className="h-8 w-8 text-[#525252]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold text-[#FAFAFA]">
                  {name.trim() || 'Untitled Studio'}
                </span>
                <span className="rounded-full border border-[#292929] bg-[#171717] px-2.5 py-0.5 text-[11px] text-[#A3A3A3]">
                  {selectedCategoryObj?.name || 'Photography Studio'}
                </span>
              </div>
              <p className="text-xs text-[#A3A3A3]">
                {area}, Dhaka · {address.trim() || 'Street address pending'}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#D4D4D4] pt-1">
                <span className="font-semibold text-[#FF6B2C]">
                  {formatBdtFromMinor(previewRateMinor, 'USD')}/hr
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#A3A3A3]" />
                  {roomName.trim() || 'Main Room'} (up to {capacity || 1})
                </span>
                <span>
                  {selectedFacilityIds.length} facilities · {equipmentDrafts.length} equipment
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <p className="text-xs text-[#A3A3A3]">
              Submission mode:{' '}
              <strong className="text-[#FAFAFA]">
                {studioStatus === 'PENDING' ? 'Submit for Admin Approval' : 'Save as Draft'}
              </strong>
            </p>

            <div className="flex items-center gap-3">
              <Link
                href="/dashboard/studios"
                className="inline-flex items-center justify-center h-11 px-5 rounded-xl border border-[#292929] text-xs font-medium text-[#D4D4D4] hover:bg-[#222222]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={createStudioMutation.isPending || isAnyUploading}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
              >
                {createStudioMutation.isPending ? (
                  <>
                    <LensoraLoader size="sm" tone="current" />
                    <span>Creating Studio...</span>
                  </>
                ) : isAnyUploading ? (
                  <>
                    <LensoraLoader size="sm" tone="current" />
                    <span>Uploading Images...</span>
                  </>
                ) : (
                  <>
                    <span>Create Studio &amp; Room</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      </form>
    </div>
  );
}
