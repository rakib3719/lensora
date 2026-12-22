'use client';

import { Ban, CalendarDays, Check, Clock3, Loader2, Lock } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useOwnerRoomSlots, useUpdateOwnerRoomSlots } from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { RoomSlotItem } from '@/types/studio';

interface RoomSlotsModalProps {
  studioId: string | null;
  roomId: string | null;
  roomName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RoomSlotsModal({
  studioId,
  roomId,
  roomName,
  open,
  onOpenChange,
}: RoomSlotsModalProps) {
  const { data, isLoading } = useOwnerRoomSlots(studioId, roomId, { days: 14, enabled: open });
  const updateSlotsMutation = useUpdateOwnerRoomSlots();

  const [selectedDate, setSelectedDate] = useState<string>('');
  const [draftChanges, setDraftChanges] = useState<Record<string, 'AVAILABLE' | 'BLOCKED'>>({});

  const groupedByDate = useMemo(() => {
    const map = new Map<string, RoomSlotItem[]>();
    for (const slot of data?.slots ?? []) {
      const list = map.get(slot.dhakaDate) ?? [];
      list.push(slot);
      map.set(slot.dhakaDate, list);
    }
    return Array.from(map.entries());
  }, [data?.slots]);

  const activeDate =
    selectedDate && groupedByDate.some(([d]) => d === selectedDate)
      ? selectedDate
      : (groupedByDate[0]?.[0] ?? '');

  const currentDaySlots = useMemo(
    () => groupedByDate.find(([d]) => d === activeDate)?.[1] ?? [],
    [groupedByDate, activeDate]
  );

  const pendingChangeCount = Object.keys(draftChanges).length;

  const toggleSlot = (slot: RoomSlotItem) => {
    if (slot.status === 'BOOKED' || slot.status === 'HELD') return;
    const effective = draftChanges[slot.id] ?? slot.status;
    const next: 'AVAILABLE' | 'BLOCKED' = effective === 'AVAILABLE' ? 'BLOCKED' : 'AVAILABLE';

    setDraftChanges((prev) => {
      const copy = { ...prev };
      if (next === slot.status) {
        delete copy[slot.id];
      } else {
        copy[slot.id] = next;
      }
      return copy;
    });
  };

  const handleSave = async () => {
    if (!studioId || !roomId || pendingChangeCount === 0) return;
    try {
      const updates = Object.entries(draftChanges).map(([slotId, status]) => ({ slotId, status }));
      await updateSlotsMutation.mutateAsync({ studioId, roomId, updates });
      setDraftChanges({});
      toast.success(`Updated ${updates.length} hourly slot${updates.length === 1 ? '' : 's'}.`);
    } catch {
      // Handled by Axios interceptor
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setDraftChanges({});
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[660px] rounded-3xl border border-white/12 bg-[#121216] p-0 text-[#F9F8F6] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F26716]/15 border border-[#F26716]/35 text-[#F26716]">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold text-[#F9F8F6]">
                Slot Availability — {roomName}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#9E9AA0] mt-0.5">
                Click any 1-hour slot (Asia/Dhaka) to toggle between Available and Blocked.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#9E9AA0]">
              <Loader2 className="h-6 w-6 animate-spin text-[#F26716]" />
              <p className="text-xs">Loading hourly inventory...</p>
            </div>
          ) : groupedByDate.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#F9F8F6]">No upcoming slots generated</p>
              <p className="text-xs text-[#8E8B94]">
                Edit this room&apos;s weekly schedule to generate hourly slots.
              </p>
            </div>
          ) : (
            <>
              {/* Legend */}
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  Blocked (Unavailable)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Held / Booked (Locked)
                </span>
              </div>

              {/* Date Selector Strip */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {groupedByDate.map(([dateStr, daySlots]) => {
                  const blockedCnt = daySlots.filter(
                    (s) => (draftChanges[s.id] ?? s.status) === 'BLOCKED'
                  ).length;
                  const active = activeDate === dateStr;
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => setSelectedDate(dateStr)}
                      className={cn(
                        'shrink-0 rounded-xl border px-3.5 py-2 text-xs text-left transition-all cursor-pointer',
                        active
                          ? 'border-[#F26716] bg-[#F26716]/15 text-[#F9F8F6]'
                          : 'border-white/10 bg-[#0B0B0E] text-[#A1A1AA] hover:border-white/25'
                      )}
                    >
                      <div className="font-semibold tabular-nums">{dateStr}</div>
                      <div className="text-[10px] text-[#8E8B94] mt-0.5">
                        {daySlots.length - blockedCnt} open · {blockedCnt} blocked
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Hourly Slot Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {currentDaySlots.map((slot) => {
                  const effective = draftChanges[slot.id] ?? slot.status;
                  const isLocked = slot.status === 'BOOKED' || slot.status === 'HELD';
                  const isDirty = Boolean(draftChanges[slot.id]);

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={isLocked || updateSlotsMutation.isPending}
                      onClick={() => toggleSlot(slot)}
                      className={cn(
                        'relative flex flex-col items-start rounded-2xl border p-3 text-left transition-all cursor-pointer disabled:cursor-not-allowed',
                        isLocked
                          ? 'border-amber-400/30 bg-amber-400/10 text-amber-200 opacity-80'
                          : effective === 'BLOCKED'
                            ? 'border-rose-500/40 bg-rose-500/14 text-rose-200 hover:bg-rose-500/20'
                            : 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-200 hover:border-emerald-400/50',
                        isDirty && 'ring-2 ring-[#F26716]'
                      )}
                    >
                      <div className="w-full flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold tabular-nums text-[#F9F8F6]">
                          {slot.startHour}–{slot.endHour}
                        </span>
                        {isLocked ? (
                          <Lock className="h-3.5 w-3.5 text-amber-300" />
                        ) : effective === 'BLOCKED' ? (
                          <Ban className="h-3.5 w-3.5 text-rose-400" />
                        ) : (
                          <Clock3 className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </div>
                      <span className="text-[10px] mt-1 font-medium uppercase tracking-[0.12em]">
                        {effective}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-[#0D0D10]">
          <span className="text-xs text-[#9E9AA0]">
            {pendingChangeCount > 0
              ? `${pendingChangeCount} unsaved slot change${pendingChangeCount === 1 ? '' : 's'}`
              : 'No pending changes'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 rounded-xl border border-white/12 text-xs font-medium text-[#D4D1CB] hover:bg-white/[0.05] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={pendingChangeCount === 0 || updateSlotsMutation.isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {updateSlotsMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>Save Availability</span>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
