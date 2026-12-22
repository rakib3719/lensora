'use client';

import { Ban, Clock3, Info } from 'lucide-react';
import React, { useMemo } from 'react';

import { WEEKDAY_SHORT } from '@/components/studios/studio-badges';
import { cn } from '@/lib/utils';
import type { RoomSchedulePayload } from '@/types/studio';

const HOUR_OPTIONS = Array.from({ length: 18 }, (_, idx) => {
  const hour = idx + 6; // 06:00 .. 23:00
  return `${String(hour).padStart(2, '0')}:00`;
});

interface SlotScheduleBuilderProps {
  value: RoomSchedulePayload;
  onChange: (next: RoomSchedulePayload) => void;
  disabled?: boolean;
}

export function SlotScheduleBuilder({
  value,
  onChange,
  disabled = false,
}: SlotScheduleBuilderProps) {
  const startHourNum = Number(value.startTime.slice(0, 2));
  const endHourNum = Number(value.endTime.slice(0, 2));

  const dailyHourSlots = useMemo(() => {
    if (endHourNum <= startHourNum) return [];
    const list: { start: string; end: string }[] = [];
    for (let h = startHourNum; h < endHourNum; h += 1) {
      list.push({
        start: `${String(h).padStart(2, '0')}:00`,
        end: `${String(h + 1).padStart(2, '0')}:00`,
      });
    }
    return list;
  }, [startHourNum, endHourNum]);

  const toggleOffDay = (day: number) => {
    const exists = value.offDays.includes(day);
    if (!exists && value.offDays.length >= 6) {
      return; // Must keep at least 1 open day
    }
    const nextOffDays = exists
      ? value.offDays.filter((d) => d !== day)
      : [...value.offDays, day].sort((a, b) => a - b);

    onChange({
      ...value,
      allDaysOpen: nextOffDays.length === 0,
      offDays: nextOffDays,
      blockedDateSlots: [],
    });
  };

  const toggleRecurringUnavailableHour = (hour: string) => {
    const exists = value.recurringUnavailableHours.includes(hour);
    const next = exists
      ? value.recurringUnavailableHours.filter((h) => h !== hour)
      : [...value.recurringUnavailableHours, hour].sort();
    onChange({ ...value, recurringUnavailableHours: next, blockedDateSlots: [] });
  };

  const openDaysCount = value.allDaysOpen ? 7 : 7 - value.offDays.length;

  return (
    <div className="space-y-6">
      {/* 1. Open Days Mode */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F9F8F6]">Weekly Operating Days</p>
            <p className="text-[11px] text-[#8E8B94] mt-0.5">
              Choose whether this room is open all 7 days or closed on specific weekly off-days.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#09090B] border border-white/10 self-start">
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                onChange({ ...value, allDaysOpen: true, offDays: [], blockedDateSlots: [] })
              }
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                value.allDaysOpen
                  ? 'bg-[#F26716] text-[#09090B] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
              )}
            >
              All Days Open
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                onChange({
                  ...value,
                  allDaysOpen: false,
                  offDays: value.offDays.length > 0 ? value.offDays : [5], // Default Friday off in Dhaka
                  blockedDateSlots: [],
                })
              }
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                !value.allDaysOpen
                  ? 'bg-[#F26716] text-[#09090B] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
              )}
            >
              Select Off-Days
            </button>
          </div>
        </div>

        {/* 7 Weekday Pills */}
        <div className="grid grid-cols-7 gap-2">
          {WEEKDAY_SHORT.map((label, dayIdx) => {
            const isOff = !value.allDaysOpen && value.offDays.includes(dayIdx);
            return (
              <button
                key={label}
                type="button"
                disabled={disabled}
                onClick={() => toggleOffDay(dayIdx)}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border py-2.5 px-1 text-xs transition-all cursor-pointer',
                  isOff
                    ? 'border-rose-500/30 bg-rose-500/[0.08] text-rose-300'
                    : 'border-[#F26716]/40 bg-[#F26716]/[0.10] text-[#F9F8F6]'
                )}
              >
                <span className={cn('font-semibold', isOff && 'line-through opacity-75')}>
                  {label}
                </span>
                <span className="text-[10px] mt-0.5 opacity-80">{isOff ? 'Off' : 'Open'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Daily Operating Hours (Asia/Dhaka) */}
      <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-white/10">
        <div className="space-y-1.5">
          <label
            htmlFor="schedule-open-time"
            className="flex items-center gap-1.5 text-xs font-medium text-[#D4D1CB]"
          >
            <Clock3 className="h-3.5 w-3.5 text-[#F26716]" />
            Opening Hour (Asia/Dhaka)
          </label>
          <select
            id="schedule-open-time"
            disabled={disabled}
            value={value.startTime}
            onChange={(e) => {
              const nextStart = e.target.value;
              const nextStartH = Number(nextStart.slice(0, 2));
              const safeEnd =
                endHourNum <= nextStartH
                  ? `${String(Math.min(23, nextStartH + 2)).padStart(2, '0')}:00`
                  : value.endTime;
              onChange({ ...value, startTime: nextStart, endTime: safeEnd, blockedDateSlots: [] });
            }}
            className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] cursor-pointer"
          >
            {HOUR_OPTIONS.slice(0, -1).map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="schedule-close-time"
            className="flex items-center gap-1.5 text-xs font-medium text-[#D4D1CB]"
          >
            <Clock3 className="h-3.5 w-3.5 text-[#F26716]" />
            Closing Hour (Asia/Dhaka)
          </label>
          <select
            id="schedule-close-time"
            disabled={disabled}
            value={value.endTime}
            onChange={(e) => onChange({ ...value, endTime: e.target.value, blockedDateSlots: [] })}
            className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 px-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716] cursor-pointer"
          >
            {HOUR_OPTIONS.filter((h) => Number(h.slice(0, 2)) > startHourNum).map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Recurring Daily Unavailable / Break Hours */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F9F8F6]">
              Daily Unavailable / Break Hours{' '}
              <span className="font-normal text-[#71717A]">(optional)</span>
            </p>
            <p className="text-[11px] text-[#8E8B94] mt-0.5">
              Click any 1-hour slot to mark it unavailable every open day (e.g., lunch or cleaning
              break).
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[11px] tabular-nums text-[#9E9AA0]">
              {value.recurringUnavailableHours.length} blocked / day
            </span>
            {value.recurringUnavailableHours.length > 0 && (
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({ ...value, recurringUnavailableHours: [], blockedDateSlots: [] })
                }
                className="text-[11px] font-medium text-[#F26716] hover:text-[#FF853D] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {dailyHourSlots.map((slot) => {
            const isBlocked = value.recurringUnavailableHours.includes(slot.start);
            return (
              <button
                key={slot.start}
                type="button"
                disabled={disabled}
                onClick={() => toggleRecurringUnavailableHour(slot.start)}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium tabular-nums transition-all cursor-pointer',
                  isBlocked
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                    : 'border-white/10 bg-[#0A0A0D] text-[#D4D1CB] hover:border-[#F26716]/45 hover:text-[#F9F8F6]'
                )}
              >
                {isBlocked && <Ban className="h-3 w-3 text-rose-400 shrink-0" />}
                <span>
                  {slot.start}–{slot.end}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Summary Banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#F26716]/25 bg-[#F26716]/[0.06] px-4 py-3 text-xs text-[#F5C5A3] leading-relaxed">
        <Info className="h-4 w-4 text-[#F26716] shrink-0 mt-0.5" />
        <span>
          Generates 1-hour slots for the next <strong>{value.horizonDays ?? 14} days</strong> across{' '}
          <strong>{openDaysCount} open days/week</strong> ({value.startTime}–{value.endTime} Dhaka).
          Off-days and unavailable hours cannot be booked by creators.
        </span>
      </div>
    </div>
  );
}
