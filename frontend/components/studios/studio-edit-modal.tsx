'use client';

import {
  Building2,
  Check,
  ImagePlus,
  MapPin,
  Package,
  Plus,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import React, { useRef, useState } from 'react';
import { toast } from 'sonner';

import {
  DHAKA_AREAS,
  formatBdtFromMinor,
  STATIC_STUDIO_CATEGORIES,
} from '@/components/studios/studio-badges';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useCreateOwnerEquipment,
  useDeleteOwnerEquipment,
  useDeleteStudioImage,
  useStudioCategories,
  useStudioFacilities,
  useUpdateOwnerStudio,
  useUploadStudioImage,
} from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { EquipmentPricingType, StudioImageItem, StudioItem } from '@/types/studio';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

interface StudioEditModalProps {
  studio: StudioItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StudioEditModal({ studio, open, onOpenChange }: StudioEditModalProps) {
  const { data: apiCategories = [] } = useStudioCategories();
  const { data: facilities = [] } = useStudioFacilities();
  const updateStudioMutation = useUpdateOwnerStudio();
  const uploadImageMutation = useUploadStudioImage();
  const deleteImageMutation = useDeleteStudioImage();
  const createEquipmentMutation = useCreateOwnerEquipment();
  const deleteEquipmentMutation = useDeleteOwnerEquipment();

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(studio?.name ?? '');
  const [categoryId, setCategoryId] = useState(studio?.category.id ?? '');
  const [categorySlug, setCategorySlug] = useState(
    studio?.category.slug ?? STATIC_STUDIO_CATEGORIES[0].slug
  );
  const [description, setDescription] = useState(studio?.description ?? '');
  const [area, setArea] = useState(studio?.area ?? 'Banani');
  const [address, setAddress] = useState(studio?.address ?? '');
  const [isActive, setIsActive] = useState(studio?.isActive ?? true);
  const [coverImage, setCoverImage] = useState<string | null>(studio?.coverImage ?? null);
  const [images, setImages] = useState<StudioImageItem[]>(studio?.images ?? []);
  const [selectedFacilityIds, setSelectedFacilityIds] = useState<string[]>(
    studio?.facilities?.map((f) => f.facility.id) ?? []
  );

  // Equipment add form state
  const [eqName, setEqName] = useState('');
  const [eqPriceBdt, setEqPriceBdt] = useState('5');
  const [eqType, setEqType] = useState<EquipmentPricingType>('PER_SESSION');
  const [eqQty, setEqQty] = useState('1');

  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  if (!studio) return null;

  const categoryChoices =
    apiCategories.length > 0
      ? apiCategories
      : STATIC_STUDIO_CATEGORIES.map((c) => ({ id: '', ...c }));

  const handleCoverUpload = async (file: File) => {
    if (!ACCEPTED_TYPES.has(file.type)) {
      toast.error('Only JPEG, PNG, WebP, or AVIF images are supported.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error('Cover image size must be 5 MB or smaller.');
      return;
    }
    setUploadingCover(true);
    try {
      const uploaded = await uploadImageMutation.mutateAsync(file);
      setCoverImage(uploaded.url);
      toast.success('Cover image uploaded!');
    } catch {
      // Handled by Axios interceptor
    } finally {
      setUploadingCover(false);
    }
  };

  const handleGalleryUpload = async (files: File[]) => {
    const remaining = Math.max(0, 10 - images.length);
    const valid = files
      .slice(0, remaining)
      .filter((f) => ACCEPTED_TYPES.has(f.type) && f.size <= MAX_FILE_SIZE);
    if (valid.length === 0) return;

    setUploadingGallery(true);
    try {
      for (const file of valid) {
        const uploaded = await uploadImageMutation.mutateAsync(file);
        setImages((prev) => [
          ...prev,
          { imageUrl: uploaded.url, storageKey: uploaded.key, sortOrder: prev.length },
        ]);
      }
      toast.success('Gallery updated!');
    } catch {
      // Handled by Axios interceptor
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleRemoveImage = async (img: StudioImageItem) => {
    setImages((prev) =>
      prev
        .filter((item) => item.storageKey !== img.storageKey)
        .map((item, idx) => ({ ...item, sortOrder: idx }))
    );
    if (coverImage === img.imageUrl) {
      setCoverImage(null);
    }
    await deleteImageMutation.mutateAsync(img.storageKey).catch(() => undefined);
  };

  const handleAddEquipment = async () => {
    if (eqName.trim().length < 2) {
      toast.error('Equipment name must be at least 2 characters.');
      return;
    }
    const priceNum = Number(eqPriceBdt);
    const qtyNum = Number(eqQty);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      toast.error('Equipment price must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum < 1) {
      toast.error('Quantity must be at least 1.');
      return;
    }

    try {
      await createEquipmentMutation.mutateAsync({
        studioId: studio.id,
        payload: {
          name: eqName.trim(),
          price: Math.round(priceNum * 100),
          pricingType: eqType,
          availableQuantity: Math.round(qtyNum),
          isActive: true,
        },
      });
      setEqName('');
      setEqPriceBdt('5');
      setEqQty('1');
      toast.success('Equipment added to studio.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleDeleteEquipment = async (equipmentId: string) => {
    try {
      await deleteEquipmentMutation.mutateAsync({ studioId: studio.id, equipmentId });
      toast.success('Equipment removed.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Studio name must be at least 2 characters.');
      return;
    }
    if (description.trim().length < 10) {
      toast.error('Description must be at least 10 characters.');
      return;
    }
    if (address.trim().length < 4) {
      toast.error('Street address is required.');
      return;
    }

    try {
      await updateStudioMutation.mutateAsync({
        studioId: studio.id,
        payload: {
          name: name.trim(),
          ...(categoryId ? { categoryId } : { categorySlug }),
          description: description.trim(),
          area,
          address: address.trim(),
          isActive,
          coverImage,
          images: images.map((img, idx) => ({
            imageUrl: img.imageUrl,
            storageKey: img.storageKey,
            sortOrder: idx,
          })),
          facilityIds: selectedFacilityIds,
        },
      });
      toast.success('Studio details updated!');
      onOpenChange(false);
    } catch {
      // Handled by Axios interceptor
    }
  };

  const isBusy =
    updateStudioMutation.isPending || uploadingCover || uploadingGallery;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[740px] rounded-2xl border border-[#292929] bg-[#171717] p-0 text-[#FAFAFA] shadow-2xl overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[#292929]">
          <div className="flex items-center gap-3 pr-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/35 text-[#FF6B2C]">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold text-[#FAFAFA]">
                Edit Studio — {studio.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#A3A3A3] mt-0.5">
                Update studio profile, location, R2 media, facilities, and equipment add-ons.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-6 max-h-[72vh] overflow-y-auto">
            {/* Basic & Location */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="edit-studio-name" className="block text-xs font-medium text-[#D4D4D4]">
                  Studio Name
                </label>
                <input
                  id="edit-studio-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-studio-category"
                  className="block text-xs font-medium text-[#D4D4D4]"
                >
                  Category
                </label>
                <select
                  id="edit-studio-category"
                  value={categorySlug}
                  onChange={(e) => {
                    const slug = e.target.value;
                    setCategorySlug(slug);
                    const match = apiCategories.find((c) => c.slug === slug);
                    setCategoryId(match?.id ?? '');
                  }}
                  className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
                >
                  {categoryChoices.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-studio-area" className="block text-xs font-medium text-[#D4D4D4]">
                  Area in Dhaka
                </label>
                <select
                  id="edit-studio-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
                >
                  {DHAKA_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}, Dhaka
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-studio-address"
                  className="block text-xs font-medium text-[#D4D4D4]"
                >
                  Street Address
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
                  <input
                    id="edit-studio-address"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3.5 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="edit-studio-desc" className="block text-xs font-medium text-[#D4D4D4]">
                  Description
                </label>
                <textarea
                  id="edit-studio-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl bg-[#0D0D0D] border border-[#292929] p-3 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] resize-none"
                />
              </div>
            </div>

            {/* Active toggle */}
            <label className="flex items-center justify-between rounded-xl border border-[#292929] bg-[#0D0D0D] px-4 py-3 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[#FAFAFA]">Studio Active Listing</p>
                <p className="text-[11px] text-[#A3A3A3]">
                  Paused studios remain hidden from public creator discovery.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#FF6B2C] cursor-pointer"
              />
            </label>

            {/* Cover & Gallery */}
            <div className="space-y-3 pt-2 border-t border-[#292929]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#FAFAFA]">Cover &amp; Gallery Photos</p>
                <div className="flex items-center gap-2">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleCoverUpload(f);
                    }}
                    className="hidden"
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => {
                      const list = Array.from(e.target.files ?? []);
                      e.target.value = '';
                      if (list.length > 0) void handleGalleryUpload(list);
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#292929] bg-[#0D0D0D] text-xs text-[#FAFAFA] hover:border-[#FF6B2C] cursor-pointer"
                  >
                    <UploadCloud className="h-3.5 w-3.5 text-[#FF6B2C]" />
                    <span>{uploadingCover ? 'Uploading...' : 'Change Cover'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingGallery || images.length >= 10}
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#292929] bg-[#0D0D0D] text-xs text-[#FAFAFA] hover:border-[#FF6B2C] cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#FF6B2C]" />
                    <span>{uploadingGallery ? 'Uploading...' : 'Add Photos'}</span>
                  </button>
                </div>
              </div>

              {coverImage && (
                <div className="relative h-36 w-full rounded-xl overflow-hidden border border-[#292929] bg-[#0D0D0D]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverImage} alt="Studio cover" className="h-full w-full object-cover" />
                  <span className="absolute top-2 left-2 rounded-full bg-[#0D0D0D]/85 border border-[#FF6B2C]/50 px-2.5 py-0.5 text-[10px] font-semibold text-[#FF6B2C]">
                    Current Cover
                  </span>
                </div>
              )}

              {images.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                  {images.map((img) => {
                    const isCover = coverImage === img.imageUrl;
                    return (
                      <div
                        key={img.storageKey}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#292929] bg-[#0D0D0D] group"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.imageUrl}
                          alt="Gallery item"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => setCoverImage(img.imageUrl)}
                            title="Set as cover image"
                            className={cn(
                              'h-6 px-1.5 rounded text-[10px] font-medium inline-flex items-center gap-0.5 cursor-pointer',
                              isCover
                                ? 'bg-[#FF6B2C] text-[#0D0D0D]'
                                : 'bg-black/75 text-white hover:bg-[#FF6B2C] hover:text-[#0D0D0D]'
                            )}
                          >
                            <Star className="h-2.5 w-2.5" />
                            <span>{isCover ? 'Cover' : 'Set'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(img)}
                            aria-label="Delete photo"
                            className="h-6 w-6 rounded bg-black/75 hover:bg-rose-600 text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Facilities */}
            {facilities.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#292929]">
                <p className="text-xs font-semibold text-[#FAFAFA]">Included Studio Facilities</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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
                          'flex items-center gap-2 rounded-xl border px-3 py-2 text-xs text-left cursor-pointer transition-colors',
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
              </div>
            )}

            {/* Equipment Management */}
            <div className="space-y-3 pt-2 border-t border-[#292929]">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[#FF6B2C]" />
                <p className="text-xs font-semibold text-[#FAFAFA]">
                  Rental Equipment &amp; Add-Ons ({studio.equipment?.length ?? 0})
                </p>
              </div>

              {studio.equipment && studio.equipment.length > 0 && (
                <div className="space-y-1.5">
                  {studio.equipment.map((eq) => (
                    <div
                      key={eq.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#292929] bg-[#0D0D0D] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[#FAFAFA]">{eq.name}</span>
                        <span className="text-[#A3A3A3] ml-2">
                          Qty: {eq.availableQuantity} · {formatBdtFromMinor(eq.price)}{' '}
                          {eq.pricingType === 'PER_HOUR' ? '/ hr' : '/ session'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={deleteEquipmentMutation.isPending}
                        onClick={() => handleDeleteEquipment(eq.id)}
                        aria-label={`Remove ${eq.name}`}
                        className="text-rose-300 hover:text-rose-200 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-12 gap-2 rounded-xl border border-[#292929] bg-[#0D0D0D] p-3">
                <input
                  type="text"
                  value={eqName}
                  onChange={(e) => setEqName(e.target.value)}
                  placeholder="Gear name (e.g. Sony FX3)"
                  className="sm:col-span-4 h-9 rounded-lg bg-[#171717] border border-[#292929] px-3 text-xs text-[#FAFAFA]"
                />
                <input
                  type="number"
                  min={0}
                  value={eqPriceBdt}
                  onChange={(e) => setEqPriceBdt(e.target.value)}
                  placeholder="USD"
                  className="sm:col-span-2 h-9 rounded-lg bg-[#171717] border border-[#292929] px-2.5 text-xs text-[#FAFAFA]"
                />
                <select
                  value={eqType}
                  onChange={(e) => setEqType(e.target.value as EquipmentPricingType)}
                  className="sm:col-span-3 h-9 rounded-lg bg-[#171717] border border-[#292929] px-2 text-xs text-[#FAFAFA]"
                >
                  <option value="PER_SESSION">Per Session</option>
                  <option value="PER_HOUR">Per Hour</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={eqQty}
                  onChange={(e) => setEqQty(e.target.value)}
                  placeholder="Qty"
                  className="sm:col-span-1 h-9 rounded-lg bg-[#171717] border border-[#292929] px-2 text-xs text-[#FAFAFA]"
                />
                <button
                  type="button"
                  disabled={createEquipmentMutation.isPending}
                  onClick={handleAddEquipment}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 h-9 rounded-lg bg-[#FF6B2C]/15 border border-[#FF6B2C]/40 text-xs font-semibold text-[#FF6B2C] hover:bg-[#FF6B2C]/25 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#292929] bg-[#0D0D0D]">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onOpenChange(false)}
              className="h-10 px-4 rounded-xl border border-[#292929] text-xs font-medium text-[#D4D4D4] hover:bg-[#1C1C1C] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isBusy && <LensoraLoader size="xs" tone="current" />}
              <span>Save Studio Changes</span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
