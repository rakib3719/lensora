const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // Asia/Dhaka is fixed UTC+06:00 (no DST)

const pad2 = (value: number): string => String(value).padStart(2, '0');

export const parseHourString = (timeStr: string): number => {
  const match = /^([01]\d|2[0-3]):00$/.exec(timeStr.trim());
  if (!match) {
    throw new Error(`Invalid hour string "${timeStr}". Expected HH:00 format (e.g. 09:00).`);
  }
  return Number(match[1]);
};

export const formatHourString = (hour: number): string => `${pad2(hour)}:00`;

export const getDhakaTodayDateStr = (now: Date = new Date()): string => {
  const shifted = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = pad2(shifted.getUTCMonth() + 1);
  const day = pad2(shifted.getUTCDate());
  return `${year}-${month}-${day}`;
};

export const addDaysToDateStr = (dateStr: string, offsetDays: number): string => {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + offsetDays);
  const year = base.getUTCFullYear();
  const month = pad2(base.getUTCMonth() + 1);
  const day = pad2(base.getUTCDate());
  return `${year}-${month}-${day}`;
};

export const getDayOfWeekFromDateStr = (dateStr: string): number => {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  return base.getUTCDay(); // 0 = Sunday .. 6 = Saturday
};

export const dhakaDateHourToUtc = (dateStr: string, hour: number): Date => {
  if (hour === 24) {
    const nextDate = addDaysToDateStr(dateStr, 1);
    return new Date(`${nextDate}T00:00:00.000+06:00`);
  }
  return new Date(`${dateStr}T${pad2(hour)}:00:00.000+06:00`);
};

export const formatUtcToDhakaDate = (date: Date): string => {
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
};

export const formatUtcToDhakaTime = (date: Date): string => {
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  return `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
};

export interface GeneratedSlotDraft {
  startTime: Date;
  endTime: Date;
  status: 'AVAILABLE' | 'BLOCKED';
}

export interface RoomScheduleInput {
  openDays: number[];
  startTime: string;
  endTime: string;
  recurringUnavailableHours?: string[];
  blockedDateSlots?: { date: string; hours: string[] }[];
  blockedDates?: string[];
  horizonDays?: number;
  now?: Date;
}

/**
 * Generates 1-hour half-open UTC slots across the upcoming Dhaka calendar horizon,
 * honoring open/off days, operating hours, full-date blocks, and any legacy date/hour rules.
 */
export const generateHourlySlotsFromSchedule = (input: RoomScheduleInput): GeneratedSlotDraft[] => {
  const startHour = parseHourString(input.startTime);
  const endHour = parseHourString(input.endTime);

  if (endHour <= startHour) {
    return [];
  }

  const openDaySet = new Set(input.openDays);
  const recurringBlockedSet = new Set(input.recurringUnavailableHours ?? []);
  const fullBlockedDatesSet = new Set(input.blockedDates ?? []);
  const dateBlockMap = new Map<string, Set<string>>();

  for (const entry of input.blockedDateSlots ?? []) {
    const set = dateBlockMap.get(entry.date) ?? new Set<string>();
    for (const h of entry.hours) {
      set.add(h);
    }
    dateBlockMap.set(entry.date, set);
  }

  const horizonDays = Math.min(Math.max(input.horizonDays ?? 184, 1), 184);
  const referenceNow = input.now ?? new Date();
  const startDateStr = getDhakaTodayDateStr(referenceNow);
  const slots: GeneratedSlotDraft[] = [];

  for (let offset = 0; offset < horizonDays; offset += 1) {
    const dateStr = addDaysToDateStr(startDateStr, offset);
    const dow = getDayOfWeekFromDateStr(dateStr);

    if (!openDaySet.has(dow)) {
      continue;
    }

    const isFullDateBlocked = fullBlockedDatesSet.has(dateStr);
    const specificBlocked = dateBlockMap.get(dateStr);

    for (let hour = startHour; hour < endHour; hour += 1) {
      const slotStartUtc = dhakaDateHourToUtc(dateStr, hour);
      // Never generate slots whose start hour has already passed in real time
      if (slotStartUtc.getTime() < referenceNow.getTime()) {
        continue;
      }

      const hourLabel = formatHourString(hour);
      const isBlocked =
        isFullDateBlocked ||
        recurringBlockedSet.has(hourLabel) ||
        Boolean(specificBlocked?.has(hourLabel));

      slots.push({
        startTime: slotStartUtc,
        endTime: dhakaDateHourToUtc(dateStr, hour + 1),
        status: isBlocked ? 'BLOCKED' : 'AVAILABLE'
      });
    }
  }

  return slots;
};

export const slugifyStudioName = (name: string, suffix: string): string => {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'studio'}-${suffix}`;
};
