import { getPrismaClient } from '../../../lib/prisma';
import {
  addDaysToDateStr,
  dhakaDateHourToUtc,
  formatUtcToDhakaDate,
  formatUtcToDhakaTime,
  getDhakaTodayDateStr
} from '../../utils/dhakaTime';

/**
 * Reclaims expired PENDING holds and transitions only slots still pointing at those
 * expired bookings back to AVAILABLE. Never touches active holds or booked slots.
 */
export const releaseExpiredBookingHolds = async (roomId?: string): Promise<number> => {
  const prisma = getPrismaClient();
  const now = new Date();

  const expiredBookings = await prisma.booking.findMany({
    where: {
      status: 'PENDING',
      expiresAt: { lte: now },
      ...(roomId ? { roomId } : {})
    },
    select: { id: true }
  });

  if (expiredBookings.length === 0) {
    // Also defensively release any orphaned HELD slots whose heldUntil has passed
    const orphanRes = await prisma.slot.updateMany({
      where: {
        ...(roomId ? { roomId } : {}),
        status: 'HELD',
        heldUntil: { lte: now }
      },
      data: {
        status: 'AVAILABLE',
        heldUntil: null,
        currentBookingId: null
      }
    });
    return orphanRes.count;
  }

  const expiredIds = expiredBookings.map((b) => b.id);

  await prisma.$transaction([
    prisma.booking.updateMany({
      where: {
        id: { in: expiredIds },
        status: 'PENDING'
      },
      data: {
        status: 'EXPIRED'
      }
    }),
    prisma.slot.updateMany({
      where: {
        ...(roomId ? { roomId } : {}),
        status: 'HELD',
        OR: [{ currentBookingId: { in: expiredIds } }, { heldUntil: { lte: now } }]
      },
      data: {
        status: 'AVAILABLE',
        heldUntil: null,
        currentBookingId: null
      }
    })
  ]);

  return expiredIds.length;
};

export interface NextConsecutiveOpening {
  date: string;
  startHour: string;
  endHour: string;
  hours: string[];
}

/**
 * Scans future open AVAILABLE slots in a room (in Asia/Dhaka calendar order)
 * to suggest the earliest consecutive run of `durationHours` 1-hour slots.
 */
export const findNextConsecutiveOpening = async (params: {
  roomId: string;
  durationHours: number;
  fromDateStr?: string;
  searchDays?: number;
}): Promise<NextConsecutiveOpening | null> => {
  const prisma = getPrismaClient();
  const duration = Math.max(1, Math.min(params.durationHours, 12));
  const startDate = params.fromDateStr ?? getDhakaTodayDateStr();
  const endDate = addDaysToDateStr(startDate, params.searchDays ?? 14);
  const now = new Date();
  const rangeStart = dhakaDateHourToUtc(startDate, 0);
  const effectiveStart = rangeStart > now ? rangeStart : now;
  const rangeEnd = dhakaDateHourToUtc(endDate, 0);

  const openSlots = await prisma.slot.findMany({
    where: {
      roomId: params.roomId,
      startTime: {
        gt: effectiveStart,
        lt: rangeEnd
      },
      OR: [{ status: 'AVAILABLE' }, { status: 'HELD', heldUntil: { lte: now } }]
    },
    select: {
      startTime: true,
      endTime: true
    },
    orderBy: { startTime: 'asc' }
  });

  if (openSlots.length < duration) {
    return null;
  }

  for (let i = 0; i <= openSlots.length - duration; i += 1) {
    let contiguous = true;
    const baseDate = formatUtcToDhakaDate(openSlots[i].startTime);

    for (let offset = 1; offset < duration; offset += 1) {
      const prev = openSlots[i + offset - 1];
      const curr = openSlots[i + offset];
      if (curr.startTime.getTime() !== prev.endTime.getTime()) {
        contiguous = false;
        break;
      }
      if (formatUtcToDhakaDate(curr.startTime) !== baseDate) {
        contiguous = false;
        break;
      }
    }

    if (contiguous) {
      const run = openSlots.slice(i, i + duration);
      return {
        date: baseDate,
        startHour: formatUtcToDhakaTime(run[0].startTime),
        endHour: formatUtcToDhakaTime(run[run.length - 1].endTime),
        hours: run.map((s) => formatUtcToDhakaTime(s.startTime))
      };
    }
  }

  return null;
};

export const formatMinorBdt = (minorUnits: number, currency = 'BDT'): string => {
  const major = (minorUnits / 100).toLocaleString('en-US', {
    minimumFractionDigits: minorUnits % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
  return `${currency.toUpperCase()} ${major}`;
};
