import crypto from 'node:crypto';

import { getPrismaClient } from '../../../lib/prisma';
import { DEFAULT_STUDIO_CATEGORIES } from '../../constants';
import AppError from '../../errors/AppError';
import {
  addDaysToDateStr,
  dhakaDateHourToUtc,
  formatUtcToDhakaDate,
  formatUtcToDhakaTime,
  generateHourlySlotsFromSchedule,
  getDhakaTodayDateStr,
  parseHourString,
  slugifyStudioName
} from '../../utils/dhakaTime';
import { r2Storage } from '../../utils/r2Storage';
import { sendStudioStatusEmail } from '../../utils/email';
import type {
  CreateEquipmentInput,
  CreateOwnerStudioInput,
  CreateRoomInput,
  CreateRoomSlotsInput,
  ListAdminStudiosQuery,
  ListOwnerStudiosQuery,
  UpdateEquipmentInput,
  UpdateOwnerStudioInput,
  UpdateRoomInput
} from './studios.validation';

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

const STUDIO_WITH_RELATIONS_SELECT = {
  id: true,
  ownerId: true,
  categoryId: true,
  name: true,
  slug: true,
  description: true,
  address: true,
  city: true,
  area: true,
  coverImage: true,
  status: true,
  isFeatured: true,
  isActive: true,
  rejectionReason: true,
  createdAt: true,
  updatedAt: true,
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
      email: true,
      avatarUrl: true
    }
  },
  images: {
    select: {
      id: true,
      imageUrl: true,
      storageKey: true,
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
    select: {
      id: true,
      studioId: true,
      name: true,
      description: true,
      price: true,
      pricingType: true,
      availableQuantity: true,
      isActive: true,
      createdAt: true,
      updatedAt: true
    },
    orderBy: { createdAt: 'asc' as const }
  },
  rooms: {
    select: {
      id: true,
      studioId: true,
      name: true,
      description: true,
      capacity: true,
      hourlyRate: true,
      currency: true,
      isActive: true,
      isBlockedByAdmin: true,
      adminBlockReason: true,
      blockedAt: true,
      createdAt: true,
      updatedAt: true,
      availabilityRules: {
        select: {
          id: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          isActive: true
        },
        orderBy: { dayOfWeek: 'asc' as const }
      },
      _count: {
        select: {
          slots: true,
          bookings: true
        }
      }
    },
    orderBy: { createdAt: 'asc' as const }
  }
} as const;

const computeOpenDays = (allDaysOpen: boolean, offDays: number[]): number[] => {
  if (allDaysOpen) {
    return [...ALL_WEEKDAYS];
  }
  const offSet = new Set(offDays);
  return ALL_WEEKDAYS.filter((day) => !offSet.has(day));
};

export const listActiveCategories = async () => {
  const prisma = getPrismaClient();
  return prisma.category.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true
    },
    orderBy: { name: 'asc' }
  });
};

export const listActiveFacilities = async () => {
  const prisma = getPrismaClient();
  return prisma.facility.findMany({
    select: {
      id: true,
      name: true,
      icon: true
    },
    orderBy: { name: 'asc' }
  });
};

export const listOwnerStudios = async (ownerId: string, query: ListOwnerStudiosQuery) => {
  const prisma = getPrismaClient();
  const page = Number(query.page) > 0 ? Number(query.page) : 1;
  const limit = Number(query.limit) > 0 ? Math.min(Number(query.limit), 50) : 10;
  const skip = (page - 1) * limit;
  const now = new Date();

  const baseOwnerWhere = { ownerId, deletedAt: null };
  const where: Record<string, unknown> = { ...baseOwnerWhere };

  if (query.status) {
    where.status = query.status;
  }

  if (query.searchTerm && query.searchTerm.trim().length > 0) {
    const term = query.searchTerm.trim();
    where.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { area: { contains: term, mode: 'insensitive' } },
      { rooms: { some: { name: { contains: term, mode: 'insensitive' } } } }
    ];
  }

  const [
    studios,
    filteredTotal,
    totalStudios,
    pendingStudios,
    approvedStudios,
    totalRooms,
    activeRooms,
    blockedRooms,
    availableSlots,
    upcomingBookings
  ] = await Promise.all([
    prisma.studio.findMany({
      where,
      select: STUDIO_WITH_RELATIONS_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    }),
    prisma.studio.count({ where }),
    prisma.studio.count({ where: baseOwnerWhere }),
    prisma.studio.count({ where: { ...baseOwnerWhere, status: 'PENDING' } }),
    prisma.studio.count({ where: { ...baseOwnerWhere, status: 'APPROVED' } }),
    prisma.studioRoom.count({ where: { studio: baseOwnerWhere } }),
    prisma.studioRoom.count({
      where: { studio: baseOwnerWhere, isActive: true, isBlockedByAdmin: false }
    }),
    prisma.studioRoom.count({ where: { studio: baseOwnerWhere, isBlockedByAdmin: true } }),
    prisma.slot.count({
      where: {
        status: 'AVAILABLE',
        startTime: { gte: now },
        room: {
          isActive: true,
          isBlockedByAdmin: false,
          studio: baseOwnerWhere
        }
      }
    }),
    prisma.booking.count({
      where: {
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
        startTime: { gte: now },
        room: { studio: baseOwnerWhere }
      }
    })
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTotal / limit));

  return {
    studios,
    stats: {
      totalStudios,
      pendingStudios,
      approvedStudios,
      totalRooms,
      activeRooms,
      blockedRooms,
      availableSlots,
      upcomingBookings
    },
    meta: {
      page,
      limit,
      total: filteredTotal,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  };
};

const resolveStudioCategoryId = async (
  categoryId?: string,
  categorySlug?: string
): Promise<string> => {
  const prisma = getPrismaClient();

  if (categorySlug) {
    const preset = DEFAULT_STUDIO_CATEGORIES.find((item) => item.slug === categorySlug);
    if (!preset) {
      throw new AppError(400, 'Selected studio category is invalid.');
    }

    if (typeof prisma.category.upsert === 'function') {
      const ensured = await prisma.category.upsert({
        where: { slug: preset.slug },
        update: {
          name: preset.name,
          description: preset.description,
          isActive: true
        },
        create: {
          name: preset.name,
          slug: preset.slug,
          description: preset.description,
          isActive: true
        },
        select: { id: true }
      });
      return ensured.id;
    }

    const foundBySlug = await prisma.category.findUnique({
      where: { slug: preset.slug },
      select: { id: true, isActive: true }
    });
    if (!foundBySlug || !foundBySlug.isActive) {
      throw new AppError(400, 'Selected studio category does not exist or is inactive.');
    }
    return foundBySlug.id;
  }

  if (categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true, isActive: true }
    });
    if (!category || !category.isActive) {
      throw new AppError(400, 'Selected studio category does not exist or is inactive.');
    }
    return category.id;
  }

  throw new AppError(400, 'Please select a studio category.');
};

const validateFacilityIds = async (facilityIds: string[]): Promise<string[]> => {
  const uniqueIds = Array.from(new Set(facilityIds));
  if (uniqueIds.length === 0) {
    return [];
  }
  const prisma = getPrismaClient();
  const found = await prisma.facility.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true }
  });
  if (found.length !== uniqueIds.length) {
    throw new AppError(400, 'One or more selected studio facilities are invalid.');
  }
  return uniqueIds;
};

export const createOwnerStudio = async (ownerId: string, input: CreateOwnerStudioInput) => {
  const prisma = getPrismaClient();

  const resolvedCategoryId = await resolveStudioCategoryId(input.categoryId, input.categorySlug);
  const validFacilityIds = await validateFacilityIds(input.facilityIds ?? []);

  const slug = slugifyStudioName(input.name, crypto.randomBytes(3).toString('hex'));
  const openDays = computeOpenDays(input.room.schedule.allDaysOpen, input.room.schedule.offDays);
  const generatedSlots = generateHourlySlotsFromSchedule({
    openDays,
    startTime: input.room.schedule.startTime,
    endTime: input.room.schedule.endTime,
    recurringUnavailableHours: input.room.schedule.recurringUnavailableHours,
    blockedDateSlots: input.room.schedule.blockedDateSlots,
    blockedDates: input.room.schedule.blockedDates,
    horizonDays: input.room.schedule.horizonDays
  });

  const sortedImages = input.images.map((img, index) => ({
    imageUrl: img.imageUrl,
    storageKey: img.storageKey,
    sortOrder: img.sortOrder ?? index
  }));

  const coverImage = input.coverImage ?? sortedImages[0]?.imageUrl ?? null;

  const created = await prisma.studio.create({
    data: {
      ownerId,
      categoryId: resolvedCategoryId,
      name: input.name,
      slug,
      description: input.description,
      address: input.address,
      city: input.city,
      area: input.area,
      coverImage,
      status: input.status,
      isActive: true,
      ...(sortedImages.length > 0
        ? {
            images: {
              createMany: {
                data: sortedImages
              }
            }
          }
        : {}),
      ...(validFacilityIds.length > 0
        ? {
            facilities: {
              createMany: {
                data: validFacilityIds.map((facilityId) => ({ facilityId }))
              }
            }
          }
        : {}),
      ...(input.equipment && input.equipment.length > 0
        ? {
            equipment: {
              createMany: {
                data: input.equipment.map((eq) => ({
                  name: eq.name,
                  description: eq.description ?? null,
                  price: eq.price,
                  pricingType: eq.pricingType,
                  availableQuantity: eq.availableQuantity,
                  isActive: eq.isActive
                }))
              }
            }
          }
        : {}),
      rooms: {
        create: {
          name: input.room.name,
          description: input.room.description ?? null,
          capacity: input.room.capacity,
          hourlyRate: input.room.hourlyRate,
          currency: input.room.currency.toUpperCase(),
          isActive: input.room.isActive,
          availabilityRules: {
            createMany: {
              data: ALL_WEEKDAYS.map((dayOfWeek) => ({
                dayOfWeek,
                startTime: input.room.schedule.startTime,
                endTime: input.room.schedule.endTime,
                isActive: openDays.includes(dayOfWeek)
              }))
            }
          },
          ...(generatedSlots.length > 0
            ? {
                slots: {
                  createMany: {
                    data: generatedSlots.map((slot) => ({
                      startTime: slot.startTime,
                      endTime: slot.endTime,
                      status: slot.status
                    })),
                    skipDuplicates: true
                  }
                }
              }
            : {})
        }
      }
    },
    select: STUDIO_WITH_RELATIONS_SELECT
  });

  return created;
};

const assertOwnedStudio = async (ownerId: string, studioId: string) => {
  const prisma = getPrismaClient();
  const studio = await prisma.studio.findUnique({
    where: { id: studioId },
    select: {
      id: true,
      ownerId: true,
      status: true,
      coverImage: true,
      deletedAt: true,
      images: {
        select: { id: true, storageKey: true, imageUrl: true }
      }
    }
  });

  if (!studio || studio.deletedAt !== null) {
    throw new AppError(404, 'Studio not found.');
  }

  if (studio.ownerId !== ownerId) {
    throw new AppError(403, 'Forbidden: you can only manage your own studios.');
  }

  return studio;
};

export const getOwnerStudioById = async (ownerId: string, studioId: string) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();
  const studio = await prisma.studio.findUnique({
    where: { id: studioId },
    select: STUDIO_WITH_RELATIONS_SELECT
  });
  if (!studio) {
    throw new AppError(404, 'Studio not found.');
  }
  return studio;
};

export const updateOwnerStudio = async (
  ownerId: string,
  studioId: string,
  input: UpdateOwnerStudioInput
) => {
  const existing = await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  if (existing.status === 'SUSPENDED' && input.status) {
    throw new AppError(403, 'Suspended studios can only be reactivated by an administrator.');
  }

  let resolvedCategoryId: string | undefined;
  if (input.categoryId || input.categorySlug) {
    resolvedCategoryId = await resolveStudioCategoryId(input.categoryId, input.categorySlug);
  }

  const removedStorageKeys: string[] = [];
  let imageUpdateClause: Record<string, unknown> = {};
  let nextCoverImage: string | null | undefined =
    input.coverImage !== undefined ? input.coverImage : undefined;

  if (input.images !== undefined) {
    const nextKeys = new Set(input.images.map((i) => i.storageKey));
    for (const oldImg of existing.images) {
      if (!nextKeys.has(oldImg.storageKey)) {
        removedStorageKeys.push(oldImg.storageKey);
      }
    }

    const sortedImages = input.images.map((img, index) => ({
      imageUrl: img.imageUrl,
      storageKey: img.storageKey,
      sortOrder: img.sortOrder ?? index
    }));

    if (nextCoverImage === undefined && !existing.coverImage) {
      nextCoverImage = sortedImages[0]?.imageUrl ?? null;
    }

    imageUpdateClause = {
      images: {
        deleteMany: {},
        createMany: {
          data: sortedImages
        }
      }
    };
  }

  let facilityUpdateClause: Record<string, unknown> = {};
  if (input.facilityIds !== undefined) {
    const validFacilityIds = await validateFacilityIds(input.facilityIds);
    facilityUpdateClause = {
      facilities: {
        deleteMany: {},
        ...(validFacilityIds.length > 0
          ? {
              createMany: {
                data: validFacilityIds.map((facilityId) => ({ facilityId }))
              }
            }
          : {})
      }
    };
  }

  const updated = await prisma.studio.update({
    where: { id: studioId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(resolvedCategoryId !== undefined ? { categoryId: resolvedCategoryId } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.area !== undefined ? { area: input.area } : {}),
      ...(input.status !== undefined ? { status: input.status, rejectionReason: null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(nextCoverImage !== undefined ? { coverImage: nextCoverImage } : {}),
      ...imageUpdateClause,
      ...facilityUpdateClause
    },
    select: STUDIO_WITH_RELATIONS_SELECT
  });

  // Clean up removed R2 gallery images after DB commit
  for (const key of removedStorageKeys) {
    await r2Storage.deleteObjectFromR2({ key, visibility: 'public' }).catch(() => undefined);
  }

  return updated;
};

export const deleteOwnerStudio = async (ownerId: string, studioId: string) => {
  const existing = await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const [activeBookingsCount, totalBookingsCount] = await Promise.all([
    prisma.booking.count({
      where: {
        room: { studioId },
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] }
      }
    }),
    prisma.booking.count({
      where: {
        room: { studioId }
      }
    })
  ]);

  if (activeBookingsCount > 0) {
    throw new AppError(409, 'Cannot delete studio while active or pending bookings exist.');
  }

  await prisma.$transaction([
    prisma.studio.update({
      where: { id: studioId },
      data: {
        deletedAt: new Date(),
        isActive: false
      }
    }),
    prisma.studioRoom.updateMany({
      where: { studioId },
      data: { isActive: false }
    })
  ]);

  // Only remove R2 image assets when no historical bookings reference the studio
  if (totalBookingsCount === 0) {
    for (const img of existing.images) {
      await r2Storage
        .deleteObjectFromR2({ key: img.storageKey, visibility: 'public' })
        .catch(() => undefined);
    }
  }

  return { deleted: true, archivedWithHistory: totalBookingsCount > 0, studioId };
};

export const createOwnerEquipment = async (
  ownerId: string,
  studioId: string,
  input: CreateEquipmentInput
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  return prisma.equipment.create({
    data: {
      studioId,
      name: input.name,
      description: input.description ?? null,
      price: input.price,
      pricingType: input.pricingType,
      availableQuantity: input.availableQuantity,
      isActive: input.isActive
    }
  });
};

export const updateOwnerEquipment = async (
  ownerId: string,
  studioId: string,
  equipmentId: string,
  input: UpdateEquipmentInput
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const existing = await prisma.equipment.findFirst({
    where: { id: equipmentId, studioId },
    select: { id: true }
  });

  if (!existing) {
    throw new AppError(404, 'Equipment item not found.');
  }

  return prisma.equipment.update({
    where: { id: equipmentId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.price !== undefined ? { price: input.price } : {}),
      ...(input.pricingType !== undefined ? { pricingType: input.pricingType } : {}),
      ...(input.availableQuantity !== undefined
        ? { availableQuantity: input.availableQuantity }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
    }
  });
};

export const deleteOwnerEquipment = async (
  ownerId: string,
  studioId: string,
  equipmentId: string
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const existing = await prisma.equipment.findFirst({
    where: { id: equipmentId, studioId },
    select: {
      id: true,
      _count: { select: { bookingEquipments: true } }
    }
  });

  if (!existing) {
    throw new AppError(404, 'Equipment item not found.');
  }

  if (existing._count.bookingEquipments > 0) {
    throw new AppError(
      409,
      'This equipment has booking history and cannot be permanently deleted. Mark it Inactive instead.'
    );
  }

  await prisma.equipment.delete({ where: { id: equipmentId } });
  return { deleted: true, equipmentId };
};

export const createOwnerRoom = async (
  ownerId: string,
  studioId: string,
  input: CreateRoomInput
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const openDays = computeOpenDays(input.schedule.allDaysOpen, input.schedule.offDays);
  const generatedSlots = generateHourlySlotsFromSchedule({
    openDays,
    startTime: input.schedule.startTime,
    endTime: input.schedule.endTime,
    recurringUnavailableHours: input.schedule.recurringUnavailableHours,
    blockedDateSlots: input.schedule.blockedDateSlots,
    blockedDates: input.schedule.blockedDates,
    horizonDays: input.schedule.horizonDays
  });

  return prisma.studioRoom.create({
    data: {
      studioId,
      name: input.name,
      description: input.description ?? null,
      capacity: input.capacity,
      hourlyRate: input.hourlyRate,
      currency: input.currency.toUpperCase(),
      isActive: input.isActive,
      availabilityRules: {
        createMany: {
          data: ALL_WEEKDAYS.map((dayOfWeek) => ({
            dayOfWeek,
            startTime: input.schedule.startTime,
            endTime: input.schedule.endTime,
            isActive: openDays.includes(dayOfWeek)
          }))
        }
      },
      ...(generatedSlots.length > 0
        ? {
            slots: {
              createMany: {
                data: generatedSlots.map((slot) => ({
                  startTime: slot.startTime,
                  endTime: slot.endTime,
                  status: slot.status
                })),
                skipDuplicates: true
              }
            }
          }
        : {})
    },
    include: {
      availabilityRules: { orderBy: { dayOfWeek: 'asc' } },
      _count: { select: { slots: true, bookings: true } }
    }
  });
};

export const updateOwnerRoom = async (
  ownerId: string,
  studioId: string,
  roomId: string,
  input: UpdateRoomInput
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: { id: roomId, studioId },
    select: { id: true, isBlockedByAdmin: true, adminBlockReason: true }
  });

  if (!room) {
    throw new AppError(404, 'Studio room not found.');
  }

  if (room.isBlockedByAdmin && input.isActive === true) {
    throw new AppError(
      403,
      `This room is blocked by an administrator (${room.adminBlockReason || 'policy review'}) and cannot be activated by the owner.`
    );
  }

  let ruleUpdateData: Record<string, unknown> = {};
  let nextSlots: ReturnType<typeof generateHourlySlotsFromSchedule> | null = null;

  if (input.schedule) {
    const openDays = computeOpenDays(input.schedule.allDaysOpen, input.schedule.offDays);
    ruleUpdateData = {
      availabilityRules: {
        deleteMany: {},
        createMany: {
          data: ALL_WEEKDAYS.map((dayOfWeek) => ({
            dayOfWeek,
            startTime: input.schedule!.startTime,
            endTime: input.schedule!.endTime,
            isActive: openDays.includes(dayOfWeek)
          }))
        }
      }
    };
    nextSlots = generateHourlySlotsFromSchedule({
      openDays,
      startTime: input.schedule.startTime,
      endTime: input.schedule.endTime,
      recurringUnavailableHours: input.schedule.recurringUnavailableHours,
      blockedDateSlots: input.schedule.blockedDateSlots,
      blockedDates: input.schedule.blockedDates,
      horizonDays: input.schedule.horizonDays
    });
  }

  const updated = await prisma.studioRoom.update({
    where: { id: roomId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.hourlyRate !== undefined ? { hourlyRate: input.hourlyRate } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...ruleUpdateData
    },
    include: {
      availabilityRules: { orderBy: { dayOfWeek: 'asc' } },
      _count: { select: { slots: true, bookings: true } }
    }
  });

  if (nextSlots) {
    const now = new Date();
    // Remove only future unreferenced AVAILABLE/BLOCKED slots (preserve HELD, BOOKED, and BookingSlot history)
    await prisma.slot.deleteMany({
      where: {
        roomId,
        startTime: { gte: now },
        status: { in: ['AVAILABLE', 'BLOCKED'] },
        bookingSlots: { none: {} }
      }
    });

    if (nextSlots.length > 0) {
      await prisma.slot.createMany({
        data: nextSlots.map((slot) => ({
          roomId,
          startTime: slot.startTime,
          endTime: slot.endTime,
          status: slot.status
        })),
        skipDuplicates: true
      });
    }
  }

  return updated;
};

export const deleteOwnerRoom = async (ownerId: string, studioId: string, roomId: string) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: { id: roomId, studioId },
    select: {
      id: true,
      _count: { select: { bookings: true } }
    }
  });

  if (!room) {
    throw new AppError(404, 'Studio room not found.');
  }

  if (room._count.bookings > 0) {
    throw new AppError(
      409,
      'This room has booking history and cannot be permanently deleted. Mark it Inactive instead.'
    );
  }

  await prisma.studioRoom.delete({ where: { id: roomId } });
  return { deleted: true, roomId };
};

export const getOwnerRoomSlots = async (
  ownerId: string,
  studioId: string,
  roomId: string,
  options: { date?: string; days: number }
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: { id: roomId, studioId },
    select: {
      id: true,
      name: true,
      isActive: true,
      isBlockedByAdmin: true,
      adminBlockReason: true,
      availabilityRules: { orderBy: { dayOfWeek: 'asc' } }
    }
  });

  if (!room) {
    throw new AppError(404, 'Studio room not found.');
  }

  const startDateStr = options.date ?? getDhakaTodayDateStr();
  const endDateStr = addDaysToDateStr(startDateStr, options.date ? 1 : options.days);
  const rangeStartUtc = dhakaDateHourToUtc(startDateStr, 0);
  const rangeEndUtc = dhakaDateHourToUtc(endDateStr, 0);

  const slots = await prisma.slot.findMany({
    where: {
      roomId,
      startTime: {
        gte: rangeStartUtc,
        lt: rangeEndUtc
      }
    },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      status: true,
      heldUntil: true,
      _count: {
        select: { bookingSlots: true }
      }
    },
    orderBy: { startTime: 'asc' }
  });

  return {
    room,
    timezone: 'Asia/Dhaka',
    slots: slots.map((s) => ({
      id: s.id,
      startTime: s.startTime,
      endTime: s.endTime,
      dhakaDate: formatUtcToDhakaDate(s.startTime),
      startHour: formatUtcToDhakaTime(s.startTime),
      endHour: formatUtcToDhakaTime(s.endTime),
      status: s.status,
      heldUntil: s.heldUntil ?? null,
      hasBookingHistory: (s._count?.bookingSlots ?? 0) > 0
    }))
  };
};

export const createOwnerRoomSlots = async (
  ownerId: string,
  studioId: string,
  roomId: string,
  input: CreateRoomSlotsInput
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: { id: roomId, studioId },
    select: { id: true, isBlockedByAdmin: true, adminBlockReason: true }
  });

  if (!room) {
    throw new AppError(404, 'Studio room not found.');
  }

  if (room.isBlockedByAdmin && input.status === 'AVAILABLE') {
    throw new AppError(
      403,
      `This room is blocked by an administrator (${room.adminBlockReason || 'policy review'}) and cannot open available slots.`
    );
  }

  const now = new Date();
  const drafts = input.hours.map((hourStr) => {
    const hour = parseHourString(hourStr);
    const startTime = dhakaDateHourToUtc(input.date, hour);
    const endTime = dhakaDateHourToUtc(input.date, hour + 1);

    if (startTime.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        `Cannot create slot for ${input.date} ${hourStr} because that hour is in the past.`
      );
    }

    return { startTime, endTime, status: input.status };
  });

  const minStart = drafts.reduce(
    (min, d) => (d.startTime < min ? d.startTime : min),
    drafts[0].startTime
  );
  const maxEnd = drafts.reduce((max, d) => (d.endTime > max ? d.endTime : max), drafts[0].endTime);

  const overlapping = await prisma.slot.findMany({
    where: {
      roomId,
      startTime: { lt: maxEnd },
      endTime: { gt: minStart }
    },
    select: { startTime: true, endTime: true }
  });

  for (const draft of drafts) {
    const conflict = overlapping.some(
      (existing) => existing.startTime < draft.endTime && existing.endTime > draft.startTime
    );
    if (conflict) {
      throw new AppError(
        409,
        `A slot already exists or overlaps at ${input.date} ${formatUtcToDhakaTime(draft.startTime)} (Asia/Dhaka).`
      );
    }
  }

  await prisma.slot.createMany({
    data: drafts.map((d) => ({
      roomId,
      startTime: d.startTime,
      endTime: d.endTime,
      status: d.status
    }))
  });

  return { createdCount: drafts.length };
};

export const setOwnerRoomDateBlock = async (
  ownerId: string,
  studioId: string,
  roomId: string,
  input: { date: string; blocked: boolean }
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: { id: roomId, studioId },
    select: {
      id: true,
      isBlockedByAdmin: true,
      adminBlockReason: true,
      availabilityRules: {
        where: { isActive: true },
        select: { startTime: true, endTime: true },
        take: 1
      }
    }
  });

  if (!room) {
    throw new AppError(404, 'Studio room not found.');
  }

  if (room.isBlockedByAdmin && !input.blocked) {
    throw new AppError(
      403,
      `This room is blocked by an administrator (${room.adminBlockReason || 'policy review'}) and cannot be opened.`
    );
  }

  const todayDhaka = getDhakaTodayDateStr();
  if (input.date < todayDhaka) {
    throw new AppError(400, 'Cannot change availability for a past calendar date.');
  }

  const dayStartUtc = dhakaDateHourToUtc(input.date, 0);
  const nextDayStartUtc = dhakaDateHourToUtc(addDaysToDateStr(input.date, 1), 0);
  const now = new Date();

  let daySlots = await prisma.slot.findMany({
    where: {
      roomId,
      startTime: { gte: dayStartUtc, lt: nextDayStartUtc }
    },
    select: { id: true, startTime: true, status: true, heldUntil: true }
  });

  if (daySlots.length === 0) {
    const startTimeStr = room.availabilityRules?.[0]?.startTime ?? '09:00';
    const endTimeStr = room.availabilityRules?.[0]?.endTime ?? '22:00';
    const startH = parseHourString(startTimeStr);
    const endH = parseHourString(endTimeStr);

    const drafts: { startTime: Date; endTime: Date; status: 'AVAILABLE' | 'BLOCKED' }[] = [];
    for (let h = startH; h < endH; h += 1) {
      const startUtc = dhakaDateHourToUtc(input.date, h);
      if (startUtc.getTime() > now.getTime()) {
        drafts.push({
          startTime: startUtc,
          endTime: dhakaDateHourToUtc(input.date, h + 1),
          status: input.blocked ? 'BLOCKED' : 'AVAILABLE'
        });
      }
    }

    if (drafts.length > 0) {
      await prisma.slot.createMany({
        data: drafts.map((d) => ({ roomId, ...d })),
        skipDuplicates: true
      });
    }

    return {
      date: input.date,
      blocked: input.blocked,
      updatedCount: drafts.length,
      protectedCount: 0
    };
  }

  const eligibleIds: string[] = [];
  let protectedCount = 0;

  for (const s of daySlots) {
    if (s.startTime.getTime() <= now.getTime()) {
      continue;
    }
    const isActiveHold = s.status === 'HELD' && (!s.heldUntil || s.heldUntil > now);
    if (s.status === 'BOOKED' || isActiveHold) {
      protectedCount += 1;
      continue;
    }
    eligibleIds.push(s.id);
  }

  const targetStatus = input.blocked ? 'BLOCKED' : 'AVAILABLE';

  if (eligibleIds.length > 0) {
    await prisma.slot.updateMany({
      where: {
        id: { in: eligibleIds },
        roomId,
        status: { not: 'BOOKED' }
      },
      data: {
        status: targetStatus,
        heldUntil: null,
        currentBookingId: null
      }
    });
  }

  return {
    date: input.date,
    blocked: input.blocked,
    updatedCount: eligibleIds.length,
    protectedCount
  };
};

export const updateOwnerRoomSlots = async (
  ownerId: string,
  studioId: string,
  roomId: string,
  updates: { slotId: string; status: 'AVAILABLE' | 'BLOCKED' }[]
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: { id: roomId, studioId },
    select: { id: true, isBlockedByAdmin: true, adminBlockReason: true }
  });

  if (!room) {
    throw new AppError(404, 'Studio room not found.');
  }

  if (room.isBlockedByAdmin && updates.some((u) => u.status === 'AVAILABLE')) {
    throw new AppError(
      403,
      `This room is blocked by an administrator (${room.adminBlockReason || 'policy review'}) and cannot mark slots as available.`
    );
  }

  const slotIds = Array.from(new Set(updates.map((u) => u.slotId)));
  const existingSlots = await prisma.slot.findMany({
    where: { id: { in: slotIds }, roomId },
    select: { id: true, status: true, startTime: true, heldUntil: true }
  });

  if (existingSlots.length !== slotIds.length) {
    throw new AppError(404, 'One or more slots do not belong to this room.');
  }

  const now = new Date();
  for (const s of existingSlots) {
    if (s.startTime && s.startTime.getTime() <= now.getTime()) {
      throw new AppError(400, 'Cannot modify slots whose start time has already passed.');
    }
    const isActiveHold = s.status === 'HELD' && (!s.heldUntil || s.heldUntil > now);
    if (s.status === 'BOOKED' || isActiveHold) {
      throw new AppError(
        409,
        'Cannot change availability of a slot that is currently held or booked.'
      );
    }
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.slot.update({
        where: { id: u.slotId },
        data: { status: u.status, heldUntil: null, currentBookingId: null }
      })
    )
  );

  return { updatedCount: updates.length };
};

export const deleteOwnerRoomSlots = async (
  ownerId: string,
  studioId: string,
  roomId: string,
  slotIds: string[]
) => {
  await assertOwnedStudio(ownerId, studioId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findFirst({
    where: { id: roomId, studioId },
    select: { id: true }
  });

  if (!room) {
    throw new AppError(404, 'Studio room not found.');
  }

  const uniqueIds = Array.from(new Set(slotIds));
  const existingSlots = await prisma.slot.findMany({
    where: { id: { in: uniqueIds }, roomId },
    select: {
      id: true,
      status: true,
      heldUntil: true,
      _count: { select: { bookingSlots: true } }
    }
  });

  if (existingSlots.length !== uniqueIds.length) {
    throw new AppError(404, 'One or more slots do not belong to this room.');
  }

  const now = new Date();
  for (const s of existingSlots) {
    const isActiveHold = s.status === 'HELD' && (!s.heldUntil || s.heldUntil > now);
    if (s.status === 'BOOKED' || isActiveHold || (s._count?.bookingSlots ?? 0) > 0) {
      throw new AppError(
        409,
        'Cannot delete slots that are booked, actively held, or referenced by booking history.'
      );
    }
  }

  await prisma.slot.deleteMany({
    where: {
      id: { in: uniqueIds },
      roomId
    }
  });

  return { deletedCount: uniqueIds.length };
};

// =============================================================================
// Admin Studios & Rooms Moderation
// =============================================================================

export const listAdminStudios = async (query: ListAdminStudiosQuery) => {
  const prisma = getPrismaClient();
  const page = Number(query.page) > 0 ? Number(query.page) : 1;
  const limit = Number(query.limit) > 0 ? Math.min(Number(query.limit), 50) : 10;
  const skip = (page - 1) * limit;

  const baseWhere = { deletedAt: null };
  const where: Record<string, unknown> = { ...baseWhere };

  if (query.status) {
    where.status = query.status;
  }
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }
  if (query.blockedRoomsOnly === 'true') {
    where.rooms = { some: { isBlockedByAdmin: true } };
  }
  if (query.searchTerm && query.searchTerm.trim().length > 0) {
    const term = query.searchTerm.trim();
    where.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { area: { contains: term, mode: 'insensitive' } },
      { owner: { fullName: { contains: term, mode: 'insensitive' } } },
      { owner: { email: { contains: term, mode: 'insensitive' } } },
      { rooms: { some: { name: { contains: term, mode: 'insensitive' } } } }
    ];
  }

  const [
    studios,
    filteredTotal,
    totalStudios,
    pendingStudios,
    approvedStudios,
    suspendedStudios,
    totalRooms,
    activeRooms,
    blockedRooms
  ] = await Promise.all([
    prisma.studio.findMany({
      where,
      select: STUDIO_WITH_RELATIONS_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    }),
    prisma.studio.count({ where }),
    prisma.studio.count({ where: baseWhere }),
    prisma.studio.count({ where: { ...baseWhere, status: 'PENDING' } }),
    prisma.studio.count({ where: { ...baseWhere, status: 'APPROVED' } }),
    prisma.studio.count({ where: { ...baseWhere, status: 'SUSPENDED' } }),
    prisma.studioRoom.count({ where: { studio: baseWhere } }),
    prisma.studioRoom.count({
      where: { studio: baseWhere, isActive: true, isBlockedByAdmin: false }
    }),
    prisma.studioRoom.count({ where: { studio: baseWhere, isBlockedByAdmin: true } })
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTotal / limit));

  return {
    studios,
    stats: {
      totalStudios,
      pendingStudios,
      approvedStudios,
      suspendedStudios,
      totalRooms,
      activeRooms,
      blockedRooms
    },
    meta: {
      page,
      limit,
      total: filteredTotal,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  };
};

export const updateStudioStatusByAdmin = async (params: {
  actorId: string;
  studioId: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  rejectionReason?: string;
}) => {
  const prisma = getPrismaClient();
  const existing = await prisma.studio.findUnique({
    where: { id: params.studioId },
    select: { id: true, status: true, deletedAt: true }
  });

  if (!existing || existing.deletedAt !== null) {
    throw new AppError(404, 'Studio not found.');
  }

  const nextRejectionReason =
    params.status === 'REJECTED' ? (params.rejectionReason?.trim() ?? null) : null;

  const [updated] = await prisma.$transaction([
    prisma.studio.update({
      where: { id: params.studioId },
      data: {
        status: params.status,
        rejectionReason: nextRejectionReason,
        ...(params.status === 'SUSPENDED' ? { isActive: false } : {}),
        ...(params.status === 'APPROVED' ? { isActive: true } : {})
      },
      select: STUDIO_WITH_RELATIONS_SELECT
    }),
    prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: 'STUDIO_STATUS_UPDATED',
        resourceType: 'Studio',
        resourceId: params.studioId,
        metadata: {
          previousStatus: existing.status,
          nextStatus: params.status
        }
      }
    })
  ]);

  if (
    params.status === 'APPROVED' ||
    params.status === 'REJECTED' ||
    params.status === 'SUSPENDED'
  ) {
    void sendStudioStatusEmail({
      to: updated.owner.email,
      fullName: updated.owner.fullName,
      studioName: updated.name,
      status: params.status,
      reason: nextRejectionReason
    }).catch(() => undefined);
  }

  return updated;
};

export const blockRoomByAdmin = async (params: {
  actorId: string;
  roomId: string;
  isBlocked: boolean;
  reason?: string;
}) => {
  const prisma = getPrismaClient();
  const existing = await prisma.studioRoom.findUnique({
    where: { id: params.roomId },
    select: { id: true, studioId: true, isBlockedByAdmin: true }
  });

  if (!existing) {
    throw new AppError(404, 'Studio room not found.');
  }

  const now = new Date();
  const [updated] = await prisma.$transaction([
    prisma.studioRoom.update({
      where: { id: params.roomId },
      data: {
        isBlockedByAdmin: params.isBlocked,
        adminBlockReason: params.isBlocked ? (params.reason?.trim() ?? 'Blocked by admin.') : null,
        blockedAt: params.isBlocked ? now : null,
        ...(params.isBlocked ? { isActive: false } : { isActive: true })
      },
      include: {
        availabilityRules: { orderBy: { dayOfWeek: 'asc' } },
        _count: { select: { slots: true, bookings: true } }
      }
    }),
    prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: params.isBlocked ? 'ROOM_BLOCKED_BY_ADMIN' : 'ROOM_UNBLOCKED_BY_ADMIN',
        resourceType: 'StudioRoom',
        resourceId: params.roomId,
        metadata: {
          studioId: existing.studioId,
          isBlocked: params.isBlocked
        }
      }
    })
  ]);

  return updated;
};
