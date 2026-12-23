'use client';

import { Ban, CalendarX2, Clock3, Info, Plus, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { WEEKDAY_SHORT } from '@/components/studios/studio-badges';
import { cn } from '@/lib/utils';
import type { RoomSchedulePayload } from '@/types/studio';

const HOUR_OPTIONS = Array.from({ length: 18 }, (_, idx) => {
  const hour = idx + 6; // 06:00 .. 23:00
  return `${String(hour).padStart(2, '0')}:00`;
});

const getDhakaTodayStr = (): string => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
};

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

  const [maintenanceDate, setMaintenanceDate] = useState(getDhakaTodayStr);
  const [maintenanceHours, setMaintenanceHours] = useState<string[]>([]);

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
    });
  };

  const toggleRecurringUnavailableHour = (hour: string) => {
    const exists = value.recurringUnavailableHours.includes(hour);
    const next = exists
      ? value.recurringUnavailableHours.filter((h) => h !== hour)
      : [...value.recurringUnavailableHours, hour].sort();
    onChange({ ...value, recurringUnavailableHours: next });
  };

  const toggleMaintenanceHour = (hour: string) => {
    setMaintenanceHours((prev) =>
      prev.includes(hour) ? prev.filter((h) => h !== hour) : [...prev, hour].sort()
    );
  };

  const handleAddDateBlock = () => {
    if (!maintenanceDate || maintenanceHours.length === 0) return;
    const existing = value.blockedDateSlots.filter((entry) => entry.date !== maintenanceDate);
    const prevHours =
      value.blockedDateSlots.find((entry) => entry.date === maintenanceDate)?.hours ?? [];
    const mergedHours = Array.from(new Set([...prevHours, ...maintenanceHours])).sort();

    onChange({
      ...value,
      blockedDateSlots: [...existing, { date: maintenanceDate, hours: mergedHours }].sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    });
    setMaintenanceHours([]);
  };

  const handleRemoveDateBlock = (date: string) => {
    onChange({
      ...value,
      blockedDateSlots: value.blockedDateSlots.filter((entry) => entry.date !== date),
    });
  };

  const openDaysCount = value.allDaysOpen ? 7 : 7 - value.offDays.length;

  return (
    <div className="space-y-6">
      {/* 1. Open Days Mode */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#FAFAFA]">Weekly Operating Days</p>
            <p className="text-[11px] text-[#A3A3A3] mt-0.5">
              Choose whether this room is open all 7 days or closed on specific weekly off-days.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#0D0D0D] border border-[#292929] self-start">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...value, allDaysOpen: true, offDays: [] })}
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

      {/* 3. Recurring Daily Unavailable / Break Hours */}
      <div className="space-y-3 pt-4 border-t border-[#292929]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#FAFAFA]">
              Daily Unavailable / Break Hours{' '}
              <span className="font-normal text-[#737373]">(optional)</span>
            </p>
            <p className="text-[11px] text-[#A3A3A3] mt-0.5">
              Click any 1-hour slot to mark it unavailable every open day (e.g., lunch or cleaning
              break).
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[11px] tabular-nums text-[#A3A3A3]">
              {value.recurringUnavailableHours.length} blocked / day
            </span>
            {value.recurringUnavailableHours.length > 0 && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...value, recurringUnavailableHours: [] })}
                className="text-[11px] font-medium text-[#FF6B2C] hover:underline cursor-pointer"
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
                    : 'border-[#292929] bg-[#0D0D0D] text-[#D4D4D4] hover:border-[#FF6B2C]/50 hover:text-[#FAFAFA]'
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

      {/* 4. Date-Specific Maintenance Blocks */}
      <div className="space-y-3 pt-4 border-t border-[#292929]">
        <div>
          <p className="text-xs font-semibold text-[#FAFAFA] flex items-center gap-1.5">
            <CalendarX2 className="h-3.5 w-3.5 text-[#FF6B2C]" />
            <span>Date-Specific Maintenance Blocks</span>
            <span className="font-normal text-[#737373]">(optional)</span>
          </p>
          <p className="text-[11px] text-[#A3A3A3] mt-0.5">
            Block specific hours on a particular calendar date for maintenance or private shoots.
          </p>
        </div>

        <div className="rounded-2xl border border-[#292929] bg-[#0D0D0D] p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              type="date"
              min={getDhakaTodayStr()}
              value={maintenanceDate}
              disabled={disabled}
              aria-label="Maintenance date"
              onChange={(e) => setMaintenanceDate(e.target.value)}
              className="h-9 rounded-xl bg-[#171717] border border-[#292929] px-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] [color-scheme:dark]"
            />
            <button
              type="button"
              disabled={disabled || dailyHourSlots.length === 0}
              onClick={() => setMaintenanceHours(dailyHourSlots.map((s) => s.start))}
              className="h-9 px-3 rounded-xl border border-[#292929] text-xs text-[#A3A3A3] hover:text-[#FAFAFA] cursor-pointer"
            >
              Select Full Day
            </button>
            <button
              type="button"
              disabled={disabled || maintenanceHours.length === 0}
              onClick={handleAddDateBlock}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/40 text-xs font-semibold text-[#FF6B2C] hover:bg-[#FF6B2C]/25 disabled:opacity-40 cursor-pointer sm:ml-auto"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Date Block ({maintenanceHours.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {dailyHourSlots.map((slot) => {
              const selected = maintenanceHours.includes(slot.start);
              return (
                <button
                  key={slot.start}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleMaintenanceHour(slot.start)}
                  className={cn(
                    'rounded-lg border px-2 py-1 text-[11px] tabular-nums cursor-pointer transition-colors',
                    selected
                      ? 'border-[#FF6B2C] bg-[#FF6B2C]/20 text-[#FAFAFA]'
                      : 'border-[#292929] bg-[#171717] text-[#A3A3A3] hover:text-[#FAFAFA]'
                  )}
                >
                  {slot.start}
                </button>
              );
            })}
          </div>

          {value.blockedDateSlots.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[#292929]">
              {value.blockedDateSlots.map((entry) => (
                <div
                  key={entry.date}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#171717] border border-[#292929] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#FAFAFA] tabular-nums">{entry.date}</span>
                    <span className="text-[#A3A3A3] ml-2">
                      Blocked: {entry.hours.join(', ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveDateBlock(entry.date)}
                    aria-label={`Remove block for ${entry.date}`}
                    className="text-rose-300 hover:text-rose-200 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Summary Banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#FF6B2C]/25 bg-[#FF6B2C]/[0.06] px-4 py-3 text-xs text-[#F5C5A3] leading-relaxed">
        <Info className="h-4 w-4 text-[#FF6B2C] shrink-0 mt-0.5" />
        <span>
          Generates 1-hour slots for the next <strong>{value.horizonDays ?? 14} days</strong> across{' '}
          <strong>{openDaysCount} open days/week</strong> ({value.startTime}–{value.endTime} Dhaka).
          Off-days and unavailable hours cannot be booked by creators.
        </span>
      </div>
    </div>
  );
}
