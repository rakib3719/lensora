'use client';

import {
  Ban,
  CalendarCheck2,
  CalendarDays,
  CalendarX2,
  Clock3,
  Lock,
  ShieldAlert,
  Timer,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useOwnerRoomSlots, useToggleOwnerRoomDateBlock } from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { RoomSlotItem } from '@/types/studio';

type VisualSlotState = 'AVAILABLE' | 'BOOKED' | 'HELD' | 'BLOCKED' | 'UNAVAILABLE';

const getVisualState = (slot: RoomSlotItem, roomInactiveOrBlocked: boolean): VisualSlotState => {
  const nowMs = Date.now();
  if (new Date(slot.startTime).getTime() <= nowMs) return 'UNAVAILABLE';
  if (slot.status === 'BOOKED') return 'BOOKED';
  if (slot.status === 'HELD') {
    const stillActive = !slot.heldUntil || new Date(slot.heldUntil).getTime() > nowMs;
    if (stillActive) return 'HELD';
  }
  if (roomInactiveOrBlocked) return 'UNAVAILABLE';
  return slot.status === 'BLOCKED' ? 'BLOCKED' : 'AVAILABLE';
};

const STATE_LABEL: Record<VisualSlotState, string> = {
  AVAILABLE: 'Available',
  BOOKED: 'Booked',
  HELD: 'Temporarily held',
  BLOCKED: 'Blocked',
  UNAVAILABLE: 'Unavailable',
};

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
  const toggleDateBlockMutation = useToggleOwnerRoomDateBlock();

  const [selectedDate, setSelectedDate] = useState<string>('');

  const roomInactiveOrBlocked = Boolean(
    data?.room && (!data.room.isActive || data.room.isBlockedByAdmin)
  );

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

  const dayStats = useMemo(() => {
    let available = 0;
    let blocked = 0;
    let reserved = 0;

    for (const slot of currentDaySlots) {
      const state = getVisualState(slot, roomInactiveOrBlocked);
      if (state === 'AVAILABLE') available += 1;
      else if (state === 'BLOCKED') blocked += 1;
      else if (state === 'BOOKED' || state === 'HELD') reserved += 1;
    }

    return {
      available,
      blocked,
      reserved,
      isDateBlocked: available === 0 && blocked > 0,
      hasToggleableFutureSlots: available > 0 || blocked > 0,
    };
  }, [currentDaySlots, roomInactiveOrBlocked]);

  const handleToggleDateBlock = async (shouldBlock: boolean) => {
    if (!studioId || !roomId || !activeDate) return;
    try {
      const res = await toggleDateBlockMutation.mutateAsync({
        studioId,
        roomId,
        payload: { date: activeDate, blocked: shouldBlock },
      });
      if (shouldBlock) {
        toast.success(
          res.protectedCount > 0
            ? `Blocked remaining slots for ${activeDate} (${res.protectedCount} active reservation/hold protected).`
            : `Blocked full date ${activeDate}.`
        );
      } else {
        toast.success(`Opened available hourly slots for ${activeDate}.`);
      }
    } catch {
      // Error surfaced by Axios interceptor
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] rounded-2xl border border-[#292929] bg-[#171717] p-0 text-[#FAFAFA] shadow-2xl overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[#292929]">
          <div className="flex items-center gap-3 pr-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/35 text-[#FF6B2C] shrink-0">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold text-[#FAFAFA]">
                Date Availability — {roomName}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#A3A3A3] mt-0.5">
                Select a Dhaka date below to block or unblock the full day. Hourly slots below remain
                selectable by creators unless blocked or reserved.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {data?.room.isBlockedByAdmin && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/12 p-3 text-xs text-rose-200">
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>
                This room is blocked by an administrator (
                {data.room.adminBlockReason || 'policy review'}). Dates remain unavailable until
                unblocked by Admin.
              </span>
            </div>
          )}

          {isLoading ? (
            <div className="py-12 flex items-center justify-center">
              <LensoraLoader
                layout="stacked"
                size="lg"
                tone="brand"
                label="Loading calendar dates..."
                description="Checking upcoming room availability"
              />
            </div>
          ) : groupedByDate.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#FAFAFA]">No upcoming open dates generated</p>
              <p className="text-xs text-[#A3A3A3]">
                Edit this room&apos;s weekly schedule to adjust operating days and hours.
              </p>
            </div>
          ) : (
            <>
              {/* Date Selector Strip */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {groupedByDate.map(([dateStr, daySlots]) => {
                  const openCnt = daySlots.filter(
                    (s) => getVisualState(s, roomInactiveOrBlocked) === 'AVAILABLE'
                  ).length;
                  const reservedCnt = daySlots.filter((s) => {
                    const st = getVisualState(s, roomInactiveOrBlocked);
                    return st === 'BOOKED' || st === 'HELD';
                  }).length;
                  const active = activeDate === dateStr;
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => setSelectedDate(dateStr)}
                      className={cn(
                        'shrink-0 rounded-xl border px-3.5 py-2.5 text-xs text-left transition-all cursor-pointer',
                        active
                          ? 'border-[#FF6B2C] bg-[#FF6B2C]/15 text-[#FAFAFA]'
                          : 'border-[#292929] bg-[#0D0D0D] text-[#A3A3A3] hover:border-[#404040]'
                      )}
                    >
                      <div className="font-semibold tabular-nums">{dateStr}</div>
                      <div className="text-[10px] text-[#A3A3A3] mt-0.5">
                        {openCnt > 0 ? `${openCnt} open` : 'Blocked'}
                        {reservedCnt > 0 ? ` · ${reservedCnt} reserved` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Date-level Block / Unblock Control Bar */}
              {activeDate && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#292929] bg-[#0D0D0D] p-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#FAFAFA] tabular-nums">
                      {activeDate} (Asia/Dhaka)
                    </p>
                    <p className="text-xs text-[#A3A3A3]">
                      {dayStats.isDateBlocked
                        ? 'This date is currently blocked for new bookings.'
                        : `${dayStats.available} hourly slots open for creator booking.`}
                      {dayStats.reserved > 0
                        ? ` ${dayStats.reserved} reserved/held slot(s) remain protected.`
                        : ''}
                    </p>
                  </div>

                  {dayStats.hasToggleableFutureSlots && (
                    <button
                      type="button"
                      disabled={toggleDateBlockMutation.isPending}
                      onClick={() => handleToggleDateBlock(!dayStats.isDateBlocked)}
                      className={cn(
                        'inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0',
                        dayStats.isDateBlocked
                          ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200'
                          : 'bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200'
                      )}
                    >
                      {toggleDateBlockMutation.isPending ? (
                        <LensoraLoader size="xs" tone="current" />
                      ) : dayStats.isDateBlocked ? (
                        <CalendarCheck2 className="h-3.5 w-3.5" />
                      ) : (
                        <CalendarX2 className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {dayStats.isDateBlocked ? 'Unblock Entire Date' : 'Block Entire Date'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* 5-State Accessible Legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[#A3A3A3]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                  Booked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Temporarily held
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  Blocked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#525252]" />
                  Unavailable
                </span>
              </div>

              {/* Customer-Facing Hourly Slots Preview Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {currentDaySlots.map((slot) => {
                  const visualState = getVisualState(slot, roomInactiveOrBlocked);

                  return (
                    <div
                      key={slot.id}
                      aria-label={`${slot.startHour} to ${slot.endHour}, ${STATE_LABEL[visualState]}`}
                      className={cn(
                        'rounded-xl border p-3',
                        visualState === 'BOOKED'
                          ? 'border-sky-500/35 bg-sky-500/12 text-sky-200'
                          : visualState === 'HELD'
                            ? 'border-amber-400/35 bg-amber-400/12 text-amber-200'
                            : visualState === 'BLOCKED'
                              ? 'border-rose-500/40 bg-rose-500/14 text-rose-200'
                              : visualState === 'UNAVAILABLE'
                                ? 'border-[#292929] bg-[#121212] text-[#737373] opacity-70'
                                : 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-200'
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold tabular-nums text-[#FAFAFA]">
                          {slot.startHour}–{slot.endHour}
                        </span>
                        {visualState === 'BOOKED' ? (
                          <Lock className="h-3.5 w-3.5 text-sky-300" />
                        ) : visualState === 'HELD' ? (
                          <Timer className="h-3.5 w-3.5 text-amber-300" />
                        ) : visualState === 'BLOCKED' ? (
                          <Ban className="h-3.5 w-3.5 text-rose-400" />
                        ) : visualState === 'UNAVAILABLE' ? (
                          <Ban className="h-3.5 w-3.5 text-[#737373]" />
                        ) : (
                          <Clock3 className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </div>
                      <span className="block text-[10px] mt-1 font-medium uppercase tracking-[0.1em]">
                        {STATE_LABEL[visualState]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#292929] bg-[#0D0D0D]">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 rounded-xl border border-[#292929] text-xs font-medium text-[#FAFAFA] hover:bg-[#1C1C1C] cursor-pointer"
          >
            Done
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
