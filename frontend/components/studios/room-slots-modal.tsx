'use client';

import {
  Ban,
  CalendarDays,
  Check,
  Clock3,
  Loader2,
  Lock,
  Plus,
  ShieldAlert,
  Timer,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useCreateOwnerRoomSlots,
  useDeleteOwnerRoomSlots,
  useOwnerRoomSlots,
  useUpdateOwnerRoomSlots,
} from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { RoomSlotItem } from '@/types/studio';

const ALL_HOURS = Array.from({ length: 18 }, (_, i) => `${String(i + 6).padStart(2, '0')}:00`);

const getDhakaTodayStr = (): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

type VisualSlotState = 'AVAILABLE' | 'BOOKED' | 'HELD' | 'BLOCKED' | 'UNAVAILABLE';

const getVisualState = (
  slot: RoomSlotItem,
  draftStatus: 'AVAILABLE' | 'BLOCKED' | undefined,
  roomInactiveOrBlocked: boolean
): VisualSlotState => {
  const nowMs = Date.now();
  const isPast = new Date(slot.startTime).getTime() <= nowMs;
  if (isPast) return 'UNAVAILABLE';
  if (slot.status === 'BOOKED') return 'BOOKED';
  if (slot.status === 'HELD') {
    const stillActive = !slot.heldUntil || new Date(slot.heldUntil).getTime() > nowMs;
    if (stillActive) return 'HELD';
  }
  if (roomInactiveOrBlocked) return 'UNAVAILABLE';
  const effective = draftStatus ?? slot.status;
  return effective === 'BLOCKED' ? 'BLOCKED' : 'AVAILABLE';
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
  const updateSlotsMutation = useUpdateOwnerRoomSlots();
  const createSlotsMutation = useCreateOwnerRoomSlots();
  const deleteSlotsMutation = useDeleteOwnerRoomSlots();

  const [selectedDate, setSelectedDate] = useState<string>('');
  const [draftChanges, setDraftChanges] = useState<Record<string, 'AVAILABLE' | 'BLOCKED'>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSlotDate, setNewSlotDate] = useState(getDhakaTodayStr);
  const [newSlotHours, setNewSlotHours] = useState<string[]>(['18:00']);
  const [newSlotStatus, setNewSlotStatus] = useState<'AVAILABLE' | 'BLOCKED'>('AVAILABLE');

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

  const pendingChangeCount = Object.keys(draftChanges).length;

  const toggleSlot = (slot: RoomSlotItem) => {
    const state = getVisualState(slot, draftChanges[slot.id], roomInactiveOrBlocked);
    if (state === 'BOOKED' || state === 'HELD' || state === 'UNAVAILABLE') return;

    const effective = draftChanges[slot.id] ?? (slot.status === 'BLOCKED' ? 'BLOCKED' : 'AVAILABLE');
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

  const handleCreateSlots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studioId || !roomId || newSlotHours.length === 0) {
      toast.error('Select at least one hour to add.');
      return;
    }
    try {
      const res = await createSlotsMutation.mutateAsync({
        studioId,
        roomId,
        payload: {
          date: newSlotDate,
          hours: newSlotHours,
          status: newSlotStatus,
        },
      });
      toast.success(`Added ${res.createdCount} hourly slot${res.createdCount === 1 ? '' : 's'}.`);
      setSelectedDate(newSlotDate);
      setShowAddForm(false);
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleDeleteSlot = async (slot: RoomSlotItem) => {
    if (!studioId || !roomId) return;
    try {
      await deleteSlotsMutation.mutateAsync({
        studioId,
        roomId,
        payload: { slotIds: [slot.id] },
      });
      toast.success(`Removed ${slot.startHour}–${slot.endHour} slot.`);
    } catch {
      // Handled by Axios interceptor
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setDraftChanges({});
          setShowAddForm(false);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[700px] rounded-2xl border border-[#292929] bg-[#171717] p-0 text-[#FAFAFA] shadow-2xl overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[#292929]">
          <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/35 text-[#FF6B2C]">
                <CalendarDays className="h-5 w-5" />
              </span>
              <div>
                <DialogTitle className="text-lg font-semibold text-[#FAFAFA]">
                  Slot Availability — {roomName}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#A3A3A3] mt-0.5">
                  All times shown in Asia/Dhaka. Click available or blocked slots to toggle.
                </DialogDescription>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#FF6B2C]/40 bg-[#FF6B2C]/12 hover:bg-[#FF6B2C]/22 text-xs font-semibold text-[#FF6B2C] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddForm ? 'Close Add Form' : 'Add Hourly Slots'}</span>
            </button>
          </div>
        </DialogHeader>

        <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {data?.room.isBlockedByAdmin && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/12 p-3 text-xs text-rose-200">
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>
                This room is blocked by an administrator (
                {data.room.adminBlockReason || 'policy review'}). All future slots appear
                unavailable until unblocked by Admin.
              </span>
            </div>
          )}

          {showAddForm && (
            <form
              onSubmit={handleCreateSlots}
              className="rounded-xl border border-[#292929] bg-[#0D0D0D] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#FAFAFA]">
                  Create Individual or Multiple Hourly Slots (Asia/Dhaka)
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    min={getDhakaTodayStr()}
                    value={newSlotDate}
                    onChange={(e) => setNewSlotDate(e.target.value)}
                    aria-label="New slot date"
                    className="h-8 rounded-lg bg-[#171717] border border-[#292929] px-2.5 text-xs text-[#FAFAFA] [color-scheme:dark]"
                  />
                  <select
                    value={newSlotStatus}
                    onChange={(e) => setNewSlotStatus(e.target.value as 'AVAILABLE' | 'BLOCKED')}
                    aria-label="Initial slot status"
                    className="h-8 rounded-lg bg-[#171717] border border-[#292929] px-2.5 text-xs text-[#FAFAFA]"
                  >
                    <option value="AVAILABLE">Available</option>
                    <option value="BLOCKED">Blocked</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ALL_HOURS.map((hour) => {
                  const selected = newSlotHours.includes(hour);
                  return (
                    <button
                      key={hour}
                      type="button"
                      onClick={() =>
                        setNewSlotHours((prev) =>
                          prev.includes(hour) ? prev.filter((h) => h !== hour) : [...prev, hour]
                        )
                      }
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-[11px] tabular-nums cursor-pointer',
                        selected
                          ? 'border-[#FF6B2C] bg-[#FF6B2C]/20 text-[#FAFAFA]'
                          : 'border-[#292929] bg-[#171717] text-[#A3A3A3]'
                      )}
                    >
                      {hour}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={createSlotsMutation.isPending || newSlotHours.length === 0}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {createSlotsMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Create {newSlotHours.length} Slot(s)</span>
                </button>
              </div>
            </form>
          )}

          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#A3A3A3]">
              <Loader2 className="h-6 w-6 animate-spin text-[#FF6B2C]" />
              <p className="text-xs">Loading hourly inventory...</p>
            </div>
          ) : groupedByDate.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#FAFAFA]">No upcoming slots generated</p>
              <p className="text-xs text-[#A3A3A3]">
                Use &ldquo;Add Hourly Slots&rdquo; above or edit this room&apos;s weekly schedule.
              </p>
            </div>
          ) : (
            <>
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

              {/* Date Selector Strip */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {groupedByDate.map(([dateStr, daySlots]) => {
                  const openCnt = daySlots.filter(
                    (s) => getVisualState(s, draftChanges[s.id], roomInactiveOrBlocked) === 'AVAILABLE'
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
                          ? 'border-[#FF6B2C] bg-[#FF6B2C]/15 text-[#FAFAFA]'
                          : 'border-[#292929] bg-[#0D0D0D] text-[#A3A3A3] hover:border-[#404040]'
                      )}
                    >
                      <div className="font-semibold tabular-nums">{dateStr}</div>
                      <div className="text-[10px] text-[#737373] mt-0.5">
                        {openCnt} open · {daySlots.length} total
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Hourly Slot Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {currentDaySlots.map((slot) => {
                  const visualState = getVisualState(
                    slot,
                    draftChanges[slot.id],
                    roomInactiveOrBlocked
                  );
                  const isLocked =
                    visualState === 'BOOKED' ||
                    visualState === 'HELD' ||
                    visualState === 'UNAVAILABLE';
                  const isDirty = Boolean(draftChanges[slot.id]);
                  const canDelete =
                    !slot.hasBookingHistory &&
                    slot.status !== 'BOOKED' &&
                    slot.status !== 'HELD' &&
                    visualState !== 'UNAVAILABLE';

                  return (
                    <div
                      key={slot.id}
                      className={cn(
                        'relative rounded-xl border p-3 transition-all',
                        visualState === 'BOOKED'
                          ? 'border-sky-500/35 bg-sky-500/12 text-sky-200'
                          : visualState === 'HELD'
                            ? 'border-amber-400/35 bg-amber-400/12 text-amber-200'
                            : visualState === 'BLOCKED'
                              ? 'border-rose-500/40 bg-rose-500/14 text-rose-200'
                              : visualState === 'UNAVAILABLE'
                                ? 'border-[#292929] bg-[#121212] text-[#737373] opacity-70'
                                : 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-200',
                        isDirty && 'ring-2 ring-[#FF6B2C]'
                      )}
                    >
                      <button
                        type="button"
                        disabled={isLocked || updateSlotsMutation.isPending}
                        onClick={() => toggleSlot(slot)}
                        aria-label={`${slot.startHour} to ${slot.endHour}, ${STATE_LABEL[visualState]}`}
                        className="w-full flex flex-col items-start text-left cursor-pointer disabled:cursor-not-allowed"
                      >
                        <div className="w-full flex items-center justify-between gap-1">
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
                        <span className="text-[10px] mt-1 font-medium uppercase tracking-[0.1em]">
                          {STATE_LABEL[visualState]}
                        </span>
                      </button>

                      {canDelete && (
                        <button
                          type="button"
                          disabled={deleteSlotsMutation.isPending}
                          onClick={() => handleDeleteSlot(slot)}
                          aria-label={`Delete slot ${slot.startHour}–${slot.endHour}`}
                          className="mt-2 inline-flex items-center gap-1 text-[10px] text-[#A3A3A3] hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#292929] bg-[#0D0D0D]">
          <span className="text-xs text-[#A3A3A3]">
            {pendingChangeCount > 0
              ? `${pendingChangeCount} unsaved slot change${pendingChangeCount === 1 ? '' : 's'}`
              : 'No pending changes'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 rounded-xl border border-[#292929] text-xs font-medium text-[#D4D4D4] hover:bg-[#1C1C1C] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={pendingChangeCount === 0 || updateSlotsMutation.isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold disabled:opacity-40 cursor-pointer"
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
