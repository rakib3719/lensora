import { getPrismaClient } from '../../../lib/prisma';
import AppError from '../../errors/AppError';
import {
  addDaysToDateStr,
  dhakaDateHourToUtc,
  formatUtcToDhakaDate,
  formatUtcToDhakaTime,
  getDhakaTodayDateStr
} from '../../utils/dhakaTime';
import {
  findNextConsecutiveOpening,
  releaseExpiredBookingHolds
} from '../bookings/bookings.helpers';
import type { ListPublicStudiosQuery } from './public-studios.validation';

const PUBLIC_STUDIO_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  address: true,
  city: true,
  area: true,
  coverImage: true,
  isFeatured: true,
  createdAt: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true
    }
  },
  owner: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      ownerProfile: {
        select: {
          businessName: true
        }
      }
    }
  },
  images: {
    select: {
      id: true,
      imageUrl: true,
      sortOrder: true
    },
    orderBy: { sortOrder: 'asc' as const }
  },
  facilities: {
    select: {
      facility: {
        select: {
          id: true,
          name: true,
          icon: true
        }
      }
    }
  },
  equipment: {
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      pricingType: true,
      availableQuantity: true
    },
    orderBy: { price: 'asc' as const }
  },
  rooms: {
    where: {
      isActive: true,
      isBlockedByAdmin: false
    },
    select: {
      id: true,
      name: true,
      description: true,
      capacity: true,
      hourlyRate: true,
      currency: true
    },
    orderBy: { hourlyRate: 'asc' as const }
  },
  reviews: {
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      user: {
        select: {
          fullName: true,
          avatarUrl: true
        }
      }
    },
    orderBy: { createdAt: 'desc' as const },
    take: 10
  }
} as const;

const hasConsecutiveRunOnDay = (
  slots: { startTime: Date; endTime: Date }[],
  requiredDuration: number
): boolean => {
  if (requiredDuration <= 1) {
    return slots.length >= 1;
  }
  if (slots.length < requiredDuration) {
    return false;
  }

  for (let i = 0; i <= slots.length - requiredDuration; i += 1) {
    let contiguous = true;
    const baseDate = formatUtcToDhakaDate(slots[i].startTime);
    for (let offset = 1; offset < requiredDuration; offset += 1) {
      const prev = slots[i + offset - 1];
      const curr = slots[i + offset];
      if (
        curr.startTime.getTime() !== prev.endTime.getTime() ||
        formatUtcToDhakaDate(curr.startTime) !== baseDate
      ) {
        contiguous = false;
        break;
      }
    }
    if (contiguous) {
      return true;
    }
  }
  return false;
};

export const listPublicStudios = async (query: ListPublicStudiosQuery, currentUserId?: string) => {
  await releaseExpiredBookingHolds();
  const prisma = getPrismaClient();
  const now = new Date();

  const roomConditions: Record<string, unknown> = {
    isActive: true,
    isBlockedByAdmin: false
  };
  if (query.capacity !== undefined) {
    roomConditions.capacity = { gte: query.capacity };
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    roomConditions.hourlyRate = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {})
    };
  }

  const where: Record<string, unknown> = {
    status: 'APPROVED',
    isActive: true,
    deletedAt: null,
    owner: {
      status: 'ACTIVE',
      ownerProfile: {
        is: { verificationStatus: 'APPROVED' }
      }
    },
    rooms: {
      some: roomConditions
    }
  };

  if (query.featured === 'true') {
    where.isFeatured = true;
  }

  if (query.area && query.area !== 'Dhaka' && query.area !== 'Dhaka (All Areas)') {
    where.area = { contains: query.area, mode: 'insensitive' };
  }

  if (query.category) {
    where.category = {
      isActive: true,
      OR: [{ slug: query.category }, { id: query.category }]
    };
  }

  if (query.equipment) {
    where.equipment = {
      some: {
        isActive: true,
        name: { contains: query.equipment, mode: 'insensitive' }
      }
    };
  }

  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: 'insensitive' } },
      { area: { contains: query.q, mode: 'insensitive' } },
      { description: { contains: query.q, mode: 'insensitive' } },
      {
        rooms: {
          some: {
            isActive: true,
            isBlockedByAdmin: false,
            name: { contains: query.q, mode: 'insensitive' }
          }
        }
      },
      { equipment: { some: { isActive: true, name: { contains: query.q, mode: 'insensitive' } } } }
    ];
  }

  const [candidates, favRows] = await Promise.all([
    prisma.studio.findMany({
      where,
      select: PUBLIC_STUDIO_SELECT
    }),
    currentUserId
      ? prisma.favourite.findMany({
          where: { userId: currentUserId },
          select: { studioId: true }
        })
      : Promise.resolve([])
  ]);

  const favSet = new Set(favRows.map((f) => f.studioId));
  const candidateRoomIds = candidates.flatMap((s) => s.rooms.map((r) => r.id));

  const targetDateStr = query.date;
  const durationRequired = query.duration ?? 1;
  const rangeStart = targetDateStr ? dhakaDateHourToUtc(targetDateStr, 0) : now;
  const effectiveStart = rangeStart > now ? rangeStart : now;
  const rangeEnd = targetDateStr
    ? dhakaDateHourToUtc(addDaysToDateStr(targetDateStr, 1), 0)
    : dhakaDateHourToUtc(addDaysToDateStr(getDhakaTodayDateStr(now), 14), 0);

  const openSlots =
    candidateRoomIds.length > 0
      ? await prisma.slot.findMany({
          where: {
            roomId: { in: candidateRoomIds },
            startTime: { gt: effectiveStart, lt: rangeEnd },
            OR: [{ status: 'AVAILABLE' }, { status: 'HELD', heldUntil: { lte: now } }]
          },
          select: {
            roomId: true,
            startTime: true,
            endTime: true
          },
          orderBy: { startTime: 'asc' }
        })
      : [];

  const slotsByRoom = new Map<string, { startTime: Date; endTime: Date }[]>();
  for (const s of openSlots) {
    const arr = slotsByRoom.get(s.roomId) ?? [];
    arr.push({ startTime: s.startTime, endTime: s.endTime });
    slotsByRoom.set(s.roomId, arr);
  }

  const enriched = candidates
    .map((studio) => {
      const matchingRooms = studio.rooms.filter((room) => {
        if (query.capacity !== undefined && room.capacity < query.capacity) return false;
        if (query.minPrice !== undefined && room.hourlyRate < query.minPrice) return false;
        if (query.maxPrice !== undefined && room.hourlyRate > query.maxPrice) return false;

        if (targetDateStr || query.duration !== undefined) {
          const roomSlots = slotsByRoom.get(room.id) ?? [];
          return hasConsecutiveRunOnDay(roomSlots, durationRequired);
        }
        return true;
      });

      if (matchingRooms.length === 0) {
        return null;
      }

      const startingRate = Math.min(...studio.rooms.map((r) => r.hourlyRate));
      const maxCapacity = Math.max(...studio.rooms.map((r) => r.capacity));
      const availableSlotCount = studio.rooms.reduce(
        (sum, r) => sum + (slotsByRoom.get(r.id)?.length ?? 0),
        0
      );
      const reviewCount = studio.reviews.length;
      const averageRating =
        reviewCount > 0
          ? Number((studio.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
          : 0;

      return {
        ...studio,
        startingHourlyRate: startingRate,
        maxCapacity,
        availableSlotCount,
        reviewCount,
        averageRating,
        isFavourited: favSet.has(studio.id),
        rooms: studio.rooms.map((room) => ({
          ...room,
          availableSlotCount: slotsByRoom.get(room.id)?.length ?? 0
        }))
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  enriched.sort((a, b) => {
    switch (query.sort) {
      case 'price_asc':
        return a.startingHourlyRate - b.startingHourlyRate || a.id.localeCompare(b.id);
      case 'price_desc':
        return b.startingHourlyRate - a.startingHourlyRate || a.id.localeCompare(b.id);
      case 'rating_desc':
        return (
          b.averageRating - a.averageRating ||
          b.reviewCount - a.reviewCount ||
          a.id.localeCompare(b.id)
        );
      case 'newest':
        return b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id);
      case 'featured':
      default:
        return (
          Number(b.isFeatured) - Number(a.isFeatured) ||
          b.availableSlotCount - a.availableSlotCount ||
          a.id.localeCompare(b.id)
        );
    }
  });

  const total = enriched.length;
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const safePage = Math.min(query.page, totalPages);
  const startIdx = (safePage - 1) * query.limit;
  const paginated = enriched.slice(startIdx, startIdx + query.limit);

  const areaSet = Array.from(new Set(candidates.map((c) => c.area))).sort();

  return {
    studios: paginated,
    areas: areaSet,
    meta: {
      page: safePage,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1
    }
  };
};

export const getPublicStudioBySlug = async (slug: string, currentUserId?: string) => {
  await releaseExpiredBookingHolds();
  const prisma = getPrismaClient();

  const studio = await prisma.studio.findFirst({
    where: {
      slug,
      status: 'APPROVED',
      isActive: true,
      deletedAt: null,
      owner: {
        status: 'ACTIVE',
        ownerProfile: {
          is: { verificationStatus: 'APPROVED' }
        }
      }
    },
    select: PUBLIC_STUDIO_SELECT
  });

  if (!studio || studio.rooms.length === 0) {
    throw new AppError(404, 'Studio listing not found or unavailable.');
  }

  let isFavourited = false;
  if (currentUserId) {
    const fav = await prisma.favourite.findUnique({
      where: { userId_studioId: { userId: currentUserId, studioId: studio.id } },
      select: { id: true }
    });
    isFavourited = Boolean(fav);
  }

  const roomsWithNextOpening = await Promise.all(
    studio.rooms.map(async (room) => {
      const nextOpening = await findNextConsecutiveOpening({
        roomId: room.id,
        durationHours: 1,
        searchDays: 14
      });
      return {
        ...room,
        nextOpening
      };
    })
  );

  const reviewCount = studio.reviews.length;
  const averageRating =
    reviewCount > 0
      ? Number((studio.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
      : 0;

  return {
    ...studio,
    startingHourlyRate: Math.min(...studio.rooms.map((r) => r.hourlyRate)),
    maxCapacity: Math.max(...studio.rooms.map((r) => r.capacity)),
    reviewCount,
    averageRating,
    isFavourited,
    rooms: roomsWithNextOpening
  };
};

export const getPublicRoomAvailability = async (params: {
  slug: string;
  roomId: string;
  date?: string;
  duration: number;
}) => {
  await releaseExpiredBookingHolds(params.roomId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: {
      id: params.roomId,
      isActive: true,
      isBlockedByAdmin: false,
      studio: {
        slug: params.slug,
        status: 'APPROVED',
        isActive: true,
        deletedAt: null,
        owner: {
          status: 'ACTIVE',
          ownerProfile: { is: { verificationStatus: 'APPROVED' } }
        }
      }
    },
    select: {
      id: true,
      name: true,
      hourlyRate: true,
      currency: true,
      capacity: true
    }
  });

  if (!room) {
    throw new AppError(404, 'Room not found or unavailable for booking.');
  }

  const todayDhaka = getDhakaTodayDateStr();
  const targetDate = params.date ?? todayDhaka;
  const dayStartUtc = dhakaDateHourToUtc(targetDate, 0);
  const dayEndUtc = dhakaDateHourToUtc(addDaysToDateStr(targetDate, 1), 0);
  const now = new Date();

  const rawSlots = await prisma.slot.findMany({
    where: {
      roomId: room.id,
      startTime: { gte: dayStartUtc, lt: dayEndUtc }
    },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      status: true,
      heldUntil: true
    },
    orderBy: { startTime: 'asc' }
  });

  const sourceSlots =
    rawSlots.length > 0
      ? rawSlots
      : Array.from({ length: 24 }, (_, hour) => ({
          id: `virtual-${room.id}-${targetDate}-${hour}`,
          startTime: dhakaDateHourToUtc(targetDate, hour),
          endTime: dhakaDateHourToUtc(targetDate, hour + 1),
          status: 'AVAILABLE' as const,
          heldUntil: null
        }));

  const slots = sourceSlots.map((slot) => {
    const isPast = slot.startTime.getTime() <= now.getTime();
    const effectiveStatus = isPast
      ? 'UNAVAILABLE'
      : slot.status === 'HELD' && slot.heldUntil && slot.heldUntil <= now
        ? 'AVAILABLE'
        : slot.status;

    return {
      id: slot.id,
      startTime: slot.startTime,
      endTime: slot.endTime,
      dhakaDate: formatUtcToDhakaDate(slot.startTime),
      startHour: formatUtcToDhakaTime(slot.startTime),
      endHour: formatUtcToDhakaTime(slot.endTime),
      status: effectiveStatus
    };
  });

  const nextOpening = await findNextConsecutiveOpening({
    roomId: room.id,
    durationHours: params.duration,
    fromDateStr: targetDate,
    searchDays: 14
  });

  return {
    timezone: 'Asia/Dhaka',
    date: targetDate,
    serverTime: now.toISOString(),
    room,
    slots,
    nextOpening
  };
};

export const toggleFavouriteStudio = async (userId: string, studioId: string) => {
  const prisma = getPrismaClient();

  const studio = await prisma.studio.findFirst({
    where: { id: studioId, status: 'APPROVED', isActive: true, deletedAt: null },
    select: { id: true }
  });

  if (!studio) {
    throw new AppError(404, 'Studio not found.');
  }

  const existing = await prisma.favourite.findUnique({
    where: { userId_studioId: { userId, studioId } },
    select: { id: true }
  });

  if (existing) {
    await prisma.favourite.delete({ where: { id: existing.id } });
    return { studioId, favourited: false };
  }

  await prisma.favourite.create({
    data: { userId, studioId }
  });
  return { studioId, favourited: true };
};

export const listMyFavourites = async (userId: string) => {
  const prisma = getPrismaClient();
  const rows = await prisma.favourite.findMany({
    where: {
      userId,
      studio: {
        status: 'APPROVED',
        isActive: true,
        deletedAt: null
      }
    },
    select: {
      studio: {
        select: PUBLIC_STUDIO_SELECT
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  return rows.map((row) => ({
    ...row.studio,
    startingHourlyRate:
      row.studio.rooms.length > 0 ? Math.min(...row.studio.rooms.map((r) => r.hourlyRate)) : 0,
    maxCapacity:
      row.studio.rooms.length > 0 ? Math.max(...row.studio.rooms.map((r) => r.capacity)) : 0,
    isFavourited: true
  }));
};
