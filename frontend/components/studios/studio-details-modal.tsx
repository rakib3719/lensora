'use client';

import { Building2, Images, MapPin, Users, X } from 'lucide-react';
import React, { useState } from 'react';

import {
  formatBdtFromMinor,
  RoomStatusBadge,
  StudioStatusBadge,
  summarizeWeeklySchedule,
} from '@/components/studios/studio-badges';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { StudioItem } from '@/types/studio';

interface StudioDetailsModalProps {
  studio: StudioItem | null;
  open: boolean;
  onClose: () => void;
}

export function StudioDetailsModal({ studio, open, onClose }: StudioDetailsModalProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  if (!studio) return null;

  const galleryImages = studio.images ?? [];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setLightboxUrl(null);
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-[760px] max-h-[90vh] overflow-y-auto rounded-3xl border border-white/12 bg-[#121216] p-0 text-[#F9F8F6]">
        {/* Cover Image Hero */}
        <div className="relative h-56 sm:h-64 w-full bg-[#09090B] overflow-hidden border-b border-white/10">
          {studio.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={studio.coverImage}
              alt={`${studio.name} cover`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-[#52525B]">
              <Building2 className="h-10 w-10" />
              <span className="text-xs">No cover photo uploaded</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#121216] via-[#121216]/35 to-transparent" />
          <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <StudioStatusBadge status={studio.status} />
                <span className="rounded-full border border-white/15 bg-[#09090B]/75 backdrop-blur-sm px-2.5 py-0.5 text-[11px] font-medium text-[#E4E0D8]">
                  {studio.category.name}
                </span>
              </div>
              <DialogHeader className="text-left">
                <DialogTitle className="text-2xl font-semibold text-[#F9F8F6]">
                  {studio.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#D4D1CB] flex items-center gap-1.5 mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-[#F26716] shrink-0" />
                  <span>
                    {studio.address} · {studio.area}, {studio.city}
                  </span>
                </DialogDescription>
              </DialogHeader>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Description */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8E8B94]">
              About Studio
            </p>
            <p className="text-sm text-[#D4D1CB] leading-relaxed whitespace-pre-line">
              {studio.description}
            </p>
          </div>

          {/* Facilities & Equipment */}
          {((studio.facilities && studio.facilities.length > 0) ||
            (studio.equipment && studio.equipment.length > 0)) && (
            <div className="grid sm:grid-cols-2 gap-4">
              {studio.facilities && studio.facilities.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#0A0A0D] p-4 space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8E8B94]">
                    Included Facilities ({studio.facilities.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {studio.facilities.map(({ facility }) => (
                      <span
                        key={facility.id}
                        className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#E4E0D8]"
                      >
                        {facility.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {studio.equipment && studio.equipment.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#0A0A0D] p-4 space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8E8B94]">
                    Add-On Equipment ({studio.equipment.length})
                  </p>
                  <div className="space-y-1.5">
                    {studio.equipment.map((eq) => (
                      <div
                        key={eq.id}
                        className="flex items-center justify-between text-xs text-[#D4D1CB]"
                      >
                        <span className="truncate pr-2">
                          {eq.name} (×{eq.availableQuantity})
                        </span>
                        <span className="font-semibold tabular-nums text-[#FAFAFA] shrink-0">
                          {formatBdtFromMinor(eq.price)}
                          {eq.pricingType === 'PER_HOUR' ? '/hr' : '/session'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Gallery Images Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8E8B94]">
                <Images className="h-3.5 w-3.5 text-[#F26716]" />
                <span>Studio Gallery ({galleryImages.length})</span>
              </p>
              {galleryImages.length > 0 && (
                <span className="text-[11px] text-[#71717A]">Click any photo to preview</span>
              )}
            </div>

            {galleryImages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/12 bg-[#0A0A0D] py-8 text-center text-xs text-[#71717A]">
                No gallery photos added for this studio yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {galleryImages.map((img, idx) => (
                  <button
                    key={img.id ?? img.storageKey}
                    type="button"
                    onClick={() => setLightboxUrl(img.imageUrl)}
                    className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/12 bg-[#09090B] cursor-pointer focus:outline-none focus:border-[#F26716]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.imageUrl}
                      alt={`${studio.name} gallery ${idx + 1}`}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Rooms Summary */}
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8E8B94]">
              Rooms &amp; Hourly Rates ({studio.rooms.length})
            </p>
            <div className="space-y-2.5">
              {studio.rooms.map((room) => (
                <div
                  key={room.id}
                  className="rounded-2xl border border-white/10 bg-[#0A0A0D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#F9F8F6]">{room.name}</p>
                      <RoomStatusBadge
                        isActive={room.isActive}
                        isBlockedByAdmin={room.isBlockedByAdmin}
                      />
                    </div>
                    {room.description && (
                      <p className="text-xs text-[#9E9AA0]">{room.description}</p>
                    )}
                    <p className="text-[11px] text-[#8E8B94] flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3 text-[#F26716]" />
                        Up to {room.capacity} guests
                      </span>
                      <span>{summarizeWeeklySchedule(room.availabilityRules)}</span>
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-base font-semibold tabular-nums text-[#F5F2EB]">
                      {formatBdtFromMinor(room.hourlyRate, room.currency)}
                      <span className="text-xs font-normal text-[#8E8B94]">/hr</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {lightboxUrl && (
            <div
              className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
              onClick={() => setLightboxUrl(null)}
            >
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setLightboxUrl(null)}
                className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxUrl}
                alt="Full gallery preview"
                className="max-h-[85vh] max-w-[92vw] rounded-2xl border border-white/15 object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
