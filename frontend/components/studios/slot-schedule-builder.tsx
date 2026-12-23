'use client';

import { CalendarX2, Clock3, Info, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import { WEEKDAY_SHORT } from '@/components/studios/studio-badges';
import { cn } from '@/lib/utils';
import type { RoomSchedulePayload } from '@/types/studio';

const HOUR_OPTIONS = Array.from({ length: 18 }, (_, idx) => {
  const hour = idx + 6; // 06:00 .. 23:00
  return `${String(hour).padStart(2, '0')}:00`;
});

const getDhakaTodayStr = (): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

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

  const [blockDateInput, setBlockDateInput] = useState(getDhakaTodayStr);
  const blockedDates = value.blockedDates ?? [];

  const toggleOffDay = (day: number) => {
    const exists = value.offDays.includes(day);
    if (!exists && value.offDays.length >= 6) {
      return;
    }
    const nextOffDays = exists
      ? value.offDays.filter((d) => d !== day)
      : [...value.offDays, day].sort((a, b) => a - b);

    onChange({
      ...value,
      allDaysOpen: nextOffDays.length === 0,
      offDays: nextOffDays,
      recurringUnavailableHours: [],
      blockedDateSlots: [],
    });
  };

  const handleBlockFullDate = () => {
    if (!blockDateInput || blockedDates.includes(blockDateInput)) return;
    const nextDates = [...blockedDates, blockDateInput].sort((a, b) => a.localeCompare(b));
    onChange({
      ...value,
      recurringUnavailableHours: [],
      blockedDateSlots: [],
      blockedDates: nextDates,
    });
  };

  const handleUnblockFullDate = (date: string) => {
    onChange({
      ...value,
      recurringUnavailableHours: [],
      blockedDateSlots: [],
      blockedDates: blockedDates.filter((d) => d !== date),
    });
  };

  const openDaysCount = value.allDaysOpen ? 7 : 7 - value.offDays.length;

  return (
    <div className="space-y-6">
      {/* 1. Weekly Operating Days */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#FAFAFA]">Weekly Operating Days</p>
            <p className="text-[11px] text-[#A3A3A3] mt-0.5">
              Choose whether this room is open all 7 days or closed on fixed weekly off-days.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#0D0D0D] border border-[#292929] self-start">
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                onChange({
                  ...value,
                  allDaysOpen: true,
                  offDays: [],
                  recurringUnavailableHours: [],
                  blockedDateSlots: [],
                })
              }
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                value.allDaysOpen
                  ? 'bg-[#FF6B2C] text-[#0D0D0D] font-semibold'
                  : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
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
                  offDays: value.offDays.length > 0 ? value.offDays : [5],
                  recurringUnavailableHours: [],
                  blockedDateSlots: [],
                })
              }
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                !value.allDaysOpen
                  ? 'bg-[#FF6B2C] text-[#0D0D0D] font-semibold'
                  : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
              )}
            >
              Select Off-Days
            </button>
          </div>
        </div>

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
                    ? 'border-rose-500/35 bg-rose-500/[0.08] text-rose-300'
                    : 'border-[#FF6B2C]/45 bg-[#FF6B2C]/[0.10] text-[#FAFAFA]'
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
      <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#292929]">
        <div className="space-y-1.5">
          <label
            htmlFor="schedule-open-time"
            className="flex items-center gap-1.5 text-xs font-medium text-[#D4D4D4]"
          >
            <Clock3 className="h-3.5 w-3.5 text-[#FF6B2C]" />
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
              onChange({ ...value, startTime: nextStart, endTime: safeEnd });
            }}
            className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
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
            className="flex items-center gap-1.5 text-xs font-medium text-[#D4D4D4]"
          >
            <Clock3 className="h-3.5 w-3.5 text-[#FF6B2C]" />
            Closing Hour (Asia/Dhaka)
          </label>
          <select
            id="schedule-close-time"
            disabled={disabled}
            value={value.endTime}
            onChange={(e) => onChange({ ...value, endTime: e.target.value })}
            className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
          >
            {HOUR_OPTIONS.filter((h) => Number(h.slice(0, 2)) > startHourNum).map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Blocked Full Dates */}
      <div className="space-y-3 pt-4 border-t border-[#292929]">
        <div>
          <p className="text-xs font-semibold text-[#FAFAFA] flex items-center gap-1.5">
            <CalendarX2 className="h-3.5 w-3.5 text-[#FF6B2C]" />
            <span>Blocked Dates</span>
            <span className="font-normal text-[#737373]">(optional full-day closure)</span>
          </p>
          <p className="text-[11px] text-[#A3A3A3] mt-0.5">
            Block entire calendar dates for maintenance or private shoots. Existing bookings are
            always protected.
          </p>
        </div>

        <div className="rounded-2xl border border-[#292929] bg-[#0D0D0D] p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              type="date"
              min={getDhakaTodayStr()}
              value={blockDateInput}
              disabled={disabled}
              aria-label="Block date"
              onChange={(e) => setBlockDateInput(e.target.value)}
              className="h-9 rounded-xl bg-[#171717] border border-[#292929] px-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] [color-scheme:dark]"
            />
            <button
              type="button"
              disabled={disabled || !blockDateInput || blockedDates.includes(blockDateInput)}
              onClick={handleBlockFullDate}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/40 text-xs font-semibold text-[#FF6B2C] hover:bg-[#FF6B2C]/25 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Block Entire Date</span>
            </button>
          </div>

          {blockedDates.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#292929]">
              {blockedDates.map((dateStr) => (
                <div
                  key={dateStr}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#171717] border border-[#292929] px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-[#FAFAFA] tabular-nums">{dateStr}</span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleUnblockFullDate(dateStr)}
                    aria-label={`Unblock date ${dateStr}`}
                    className="text-rose-300 hover:text-rose-200 p-0.5 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[#FF6B2C]/25 bg-[#FF6B2C]/[0.06] px-4 py-3 text-xs text-[#F5C5A3] leading-relaxed">
        <Info className="h-4 w-4 text-[#FF6B2C] shrink-0 mt-0.5" />
        <span>
          Generates 1-hour customer slots for the next <strong>{value.horizonDays ?? 14} days</strong>{' '}
          across <strong>{openDaysCount} open days/week</strong> ({value.startTime}–{value.endTime}{' '}
          Dhaka). You can block or unblock entire dates anytime from room availability.
        </span>
      </div>
    </div>
  );
}
