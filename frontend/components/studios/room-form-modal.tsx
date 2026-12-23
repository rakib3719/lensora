'use client';

import { Ban, DoorOpen } from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import React, { useState } from 'react';
import { toast } from 'sonner';

import { SlotScheduleBuilder } from '@/components/studios/slot-schedule-builder';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCreateOwnerRoom, useUpdateOwnerRoom } from '@/hooks/use-studios';
import type { RoomSchedulePayload, StudioRoomItem } from '@/types/studio';

const buildInitialSchedule = (room: StudioRoomItem | null): RoomSchedulePayload => {
  if (!room || room.availabilityRules.length === 0) {
    return {
      allDaysOpen: true,
      offDays: [],
      startTime: '09:00',
      endTime: '22:00',
      recurringUnavailableHours: [],
      blockedDateSlots: [],
      horizonDays: 14,
    };
  }
  const offDays = room.availabilityRules.filter((r) => !r.isActive).map((r) => r.dayOfWeek);
  const firstOpen = room.availabilityRules.find((r) => r.isActive) ?? room.availabilityRules[0];
  return {
    allDaysOpen: offDays.length === 0,
    offDays,
    startTime: firstOpen.startTime,
    endTime: firstOpen.endTime,
    recurringUnavailableHours: [],
    blockedDateSlots: [],
    horizonDays: 14,
  };
};

interface RoomFormModalProps {
  studioId: string | null;
  room: StudioRoomItem | null; // null = create mode, non-null = edit mode
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RoomFormModal({ studioId, room, open, onOpenChange }: RoomFormModalProps) {
  const isEdit = Boolean(room);
  const createRoomMutation = useCreateOwnerRoom();
  const updateRoomMutation = useUpdateOwnerRoom();

  const [name, setName] = useState(room?.name ?? '');
  const [description, setDescription] = useState(room?.description ?? '');
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 6));
  const [hourlyRateBdt, setHourlyRateBdt] = useState(
    room ? String(Math.round(room.hourlyRate / 100)) : '25'
  );
  const [isActive, setIsActive] = useState(room ? room.isActive : true);
  const [updateSchedule, setUpdateSchedule] = useState(!isEdit);
  const [schedule, setSchedule] = useState<RoomSchedulePayload>(() => buildInitialSchedule(room));

  const isSubmitting = createRoomMutation.isPending || updateRoomMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studioId) return;

    const rateNum = Number(hourlyRateBdt);
    const capNum = Number(capacity);
    if (name.trim().length < 2) {
      toast.error('Room name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(capNum) || capNum < 1) {
      toast.error('Capacity must be at least 1.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 1) {
      toast.error('Hourly rate must be at least $1 USD.');
      return;
    }

    const hourlyRateMinor = Math.round(rateNum * 100);

    try {
      if (isEdit && room) {
        await updateRoomMutation.mutateAsync({
          studioId,
          roomId: room.id,
          payload: {
            name: name.trim(),
            description: description.trim() || null,
            capacity: Math.round(capNum),
            hourlyRate: hourlyRateMinor,
            ...(!room.isBlockedByAdmin ? { isActive } : {}),
            ...(updateSchedule ? { schedule } : {}),
          },
        });
        toast.success('Studio room updated successfully.');
      } else {
        await createRoomMutation.mutateAsync({
          studioId,
          payload: {
            name: name.trim(),
            description: description.trim() || undefined,
            capacity: Math.round(capNum),
            hourlyRate: hourlyRateMinor,
            currency: 'USD',
            isActive,
            schedule,
          },
        });
        toast.success('New room added with hourly slots.');
      }
      onOpenChange(false);
    } catch {
      // Handled by Axios interceptor
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[660px] rounded-3xl border border-white/12 bg-[#121216] p-0 text-[#F9F8F6] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F26716]/15 border border-[#F26716]/35 text-[#F26716]">
              <DoorOpen className="h-5 w-5" />
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold text-[#F9F8F6]">
                {isEdit ? `Edit Room — ${room?.name}` : 'Add Studio Room'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#9E9AA0] mt-0.5">
                Configure room capacity, hourly USD rate, status, and weekly slot availability.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
            {room?.isBlockedByAdmin && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/12 p-3.5 text-xs text-rose-200">
                <Ban className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  This room is currently <strong>Blocked by Admin</strong>
                  {room.adminBlockReason ? `: "${room.adminBlockReason}"` : '.'} Only an
                  administrator can unblock it.
                </span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="modal-room-name"
                  className="block text-xs font-medium text-[#D4D1CB]"
                >
                  Room Name
                </label>
                <input
                  id="modal-room-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Cyclorama Stage A / Podcast Booth"
                  className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="modal-room-rate"
                  className="block text-xs font-medium text-[#D4D1CB]"
                >
                  Hourly Rate (USD $)
                </label>
                <input
                  id="modal-room-rate"
                  type="number"
                  min={1}
                  required
                  value={hourlyRateBdt}
                  onChange={(e) => setHourlyRateBdt(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="modal-room-capacity"
                  className="block text-xs font-medium text-[#D4D1CB]"
                >
                  Capacity (people)
                </label>
                <input
                  id="modal-room-capacity"
                  type="number"
                  min={1}
                  max={200}
                  required
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3.5 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716]"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="modal-room-desc"
                  className="block text-xs font-medium text-[#D4D1CB]"
                >
                  Room Description <span className="text-[#71717A]">(optional)</span>
                </label>
                <textarea
                  id="modal-room-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Lighting rigs, acoustic treatment, backdrops, dimensions..."
                  className="w-full rounded-xl bg-[#09090B] border border-white/10 p-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] resize-none"
                />
              </div>
            </div>

            {!room?.isBlockedByAdmin && (
              <label className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0B0B0E] px-4 py-3 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-[#F9F8F6]">Room Active Status</p>
                  <p className="text-[11px] text-[#8E8B94]">
                    Inactive rooms are paused and hidden from future creator bookings.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#F26716] cursor-pointer"
                />
              </label>
            )}

            {isEdit && (
              <label className="flex items-center gap-2.5 text-xs text-[#D4D1CB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateSchedule}
                  onChange={(e) => setUpdateSchedule(e.target.checked)}
                  className="h-4 w-4 accent-[#F26716] cursor-pointer"
                />
                <span>Regenerate weekly schedule & future available slots</span>
              </label>
            )}

            {updateSchedule && (
              <div className="rounded-2xl border border-white/10 bg-[#0D0D11] p-4">
                <SlotScheduleBuilder
                  value={schedule}
                  onChange={setSchedule}
                  disabled={isSubmitting}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-white/10 bg-[#0D0D10]">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className="h-10 px-4 rounded-xl border border-white/12 text-xs font-medium text-[#D4D1CB] hover:bg-white/[0.05] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting && <LensoraLoader size="xs" tone="current" />}
              <span>{isEdit ? 'Save Room Changes' : 'Create Room & Slots'}</span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
