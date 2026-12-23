import crypto from 'node:crypto';

import { getPrismaClient } from '../../../lib/prisma';
import config from '../../config';
import AppError from '../../errors/AppError';
import {
  dhakaDateHourToUtc,
  formatUtcToDhakaDate,
  formatUtcToDhakaTime,
  parseHourString
} from '../../utils/dhakaTime';
import { sendBookingCancelledEmail } from '../../utils/email';
import { generateBookingReceiptPdf } from '../../utils/receiptPdf';
import {
  findNextConsecutiveOpening,
  formatMinorBdt,
  releaseExpiredBookingHolds
} from './bookings.helpers';
import type { CreateBookingHoldInput, ListBookingsQuery } from './bookings.validation';

const BOOKING_DETAILS_SELECT = {
  id: true,
  bookingReference: true,
  creatorId: true,
  roomId: true,
  startTime: true,
  endTime: true,
  duration: true,
  hourlyRate: true,
  subtotal: true,
  equipmentTotal: true,
  totalAmount: true,
  currency: true,
  status: true,
  expiresAt: true,
  confirmedAt: true,
  cancelledAt: true,
  cancellationReason: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  creator: {
    select: {
      id: true,
      fullName: true,
      email: true,
      avatarUrl: true
    }
  },
  room: {
    select: {
      id: true,
      name: true,
      hourlyRate: true,
      capacity: true,
      studio: {
        select: {
          id: true,
          ownerId: true,
          name: true,
          slug: true,
          area: true,
          address: true,
          coverImage: true,
          owner: {
            select: {
              id: true,
              fullName: true,
              email: true
            }
          }
        }
      }
    }
  },
  bookingSlots: {
    select: {
      id: true,
      slotId: true,
      priceSnapshot: true,
      slot: {
        select: {
          id: true,
          startTime: true,
          endTime: true,
          status: true
        }
      }
    },
    orderBy: {
      slot: {
        startTime: 'asc' as const
      }
    }
  },
  bookingEquipments: {
    select: {
      id: true,
      equipmentId: true,
      quantity: true,
      unitPrice: true,
      pricingType: true,
      totalPrice: true,
      equipment: {
        select: {
          id: true,
          name: true
        }
      }
    }
  },
  payments: {
    select: {
      id: true,
      paymentReference: true,
      provider: true,
      providerSessionId: true,
      providerPaymentId: true,
      amount: true,
      currency: true,
      status: true,
      paidAt: true,
      createdAt: true
    },
    orderBy: { createdAt: 'desc' as const }
  }
} as const;

const isExclusionConflictError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const message = 'message' in error ? String((error as { message: unknown }).message) : '';
  const code = 'code' in error ? String((error as { code: unknown }).code) : '';
  return (
    code === 'P2004' ||
    code === '23P01' ||
    message.includes('bookings_active_room_no_overlap_excl') ||
    message.includes('slots_room_no_overlap_excl') ||
    message.includes('exclusion constraint')
  );
};

export const formatBookingRecord = <
  T extends {
    startTime: Date;
    endTime: Date;
    duration: number;
    totalAmount: number;
    currency: string;
    bookingEquipments?: Array<{ quantity: number; equipment: { name: string } }>;
  }
>(
  booking: T
) => {
  const dhakaDate = formatUtcToDhakaDate(booking.startTime);
  const startHour = formatUtcToDhakaTime(booking.startTime);
  const endHour = formatUtcToDhakaTime(booking.endTime);
  const equipmentSummary =
    booking.bookingEquipments && booking.bookingEquipments.length > 0
      ? booking.bookingEquipments.map((e) => `${e.equipment.name} x${e.quantity}`).join(', ')
      : 'None';

  return {
    ...booking,
    dhakaDate,
    startHour,
    endHour,
    dhakaTimeRange: `${startHour}–${endHour}`,
    equipmentSummary,
    totalFormatted: formatMinorBdt(booking.totalAmount, booking.currency)
  };
};

export const createBookingHold = async (creatorId: string, input: CreateBookingHoldInput) => {
  await releaseExpiredBookingHolds(input.roomId);
  const prisma = getPrismaClient();

  const room = await prisma.studioRoom.findUnique({
    where: { id: input.roomId },
    select: {
      id: true,
      name: true,
      hourlyRate: true,
      currency: true,
      isActive: true,
      isBlockedByAdmin: true,
      studioId: true,
      studio: {
        select: {
          id: true,
          ownerId: true,
          name: true,
          status: true,
          isActive: true,
          deletedAt: true,
          owner: {
            select: {
              status: true,
              ownerProfile: {
                select: { verificationStatus: true }
              }
            }
          }
        }
      }
    }
  });

  if (
    !room ||
    !room.isActive ||
    room.isBlockedByAdmin ||
    room.studio.deletedAt !== null ||
    !room.studio.isActive ||
    room.studio.status !== 'APPROVED' ||
    room.studio.owner.status !== 'ACTIVE' ||
    room.studio.owner.ownerProfile?.verificationStatus !== 'APPROVED'
  ) {
    throw new AppError(404, 'Selected studio room is not available for booking.');
  }

  if (room.studio.ownerId === creatorId) {
    throw new AppError(400, 'Studio owners cannot book their own studio rooms.');
  }

  const now = new Date();
  const parsedHours = input.startHours.map(parseHourString);
  const slotStarts = parsedHours.map((h) => dhakaDateHourToUtc(input.date, h));
  const bookingStart = slotStarts[0];
  const bookingEnd = dhakaDateHourToUtc(input.date, parsedHours[parsedHours.length - 1] + 1);

  if (bookingStart.getTime() <= now.getTime()) {
    throw new AppError(400, 'Cannot create a booking hold for hours that have already started.');
  }

  const duration = parsedHours.length;
  const holdMinutes = config.app.bookingHoldMinutes;
  const expiresAt = new Date(now.getTime() + holdMinutes * 60 * 1000);
  const bookingReference = `LNS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const throwSlotConflict = async () => {
    const nextAvailable = await findNextConsecutiveOpening({
      roomId: room.id,
      durationHours: duration,
      fromDateStr: input.date,
      searchDays: 14
    });

    const msg = nextAvailable
      ? `One or more selected slots are no longer available. Next consecutive ${duration}-hour opening: ${nextAvailable.date} (${nextAvailable.startHour}–${nextAvailable.endHour}).`
      : 'One or more selected slots are no longer available.';

    throw new AppError(409, msg, '', { nextAvailable });
  };

  let createdBooking;
  try {
    createdBooking = await prisma.$transaction(async (tx) => {
      const txNow = new Date();
      const targetSlots = await tx.slot.findMany({
        where: {
          roomId: room.id,
          startTime: { in: slotStarts }
        },
        select: {
          id: true,
          startTime: true,
          status: true,
          heldUntil: true
        },
        orderBy: { startTime: 'asc' }
      });

      if (targetSlots.length !== duration) {
        return null;
      }

      for (const s of targetSlots) {
        const eligible =
          s.status === 'AVAILABLE' ||
          (s.status === 'HELD' && s.heldUntil !== null && s.heldUntil <= txNow);
        if (!eligible) {
          return null;
        }
      }

      // Compute server-authoritative pricing + validate active equipment quantities
      let equipmentTotal = 0;
      const equipmentSnapshots: Array<{
        equipmentId: string;
        quantity: number;
        unitPrice: number;
        pricingType: 'PER_HOUR' | 'PER_SESSION';
        totalPrice: number;
      }> = [];

      if (input.equipment.length > 0) {
        const requestedIds = input.equipment.map((e) => e.equipmentId);
        const eqRows = await tx.equipment.findMany({
          where: {
            id: { in: requestedIds },
            studioId: room.studioId,
            isActive: true
          },
          select: {
            id: true,
            name: true,
            price: true,
            pricingType: true,
            availableQuantity: true
          }
        });

        if (eqRows.length !== requestedIds.length) {
          throw new AppError(400, 'One or more selected equipment items are unavailable.');
        }

        const eqMap = new Map(eqRows.map((row) => [row.id, row]));

        // Check concurrent reserved quantities in overlapping active bookings
        const overlappingBookings = await tx.bookingEquipment.findMany({
          where: {
            equipmentId: { in: requestedIds },
            booking: {
              status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
              startTime: { lt: bookingEnd },
              endTime: { gt: bookingStart },
              OR: [{ status: { not: 'PENDING' } }, { expiresAt: { gt: txNow } }]
            }
          },
          select: {
            equipmentId: true,
            quantity: true
          }
        });

        const usedByEq = new Map<string, number>();
        for (const row of overlappingBookings) {
          usedByEq.set(row.equipmentId, (usedByEq.get(row.equipmentId) ?? 0) + row.quantity);
        }

        for (const reqItem of input.equipment) {
          const dbEq = eqMap.get(reqItem.equipmentId)!;
          const used = usedByEq.get(reqItem.equipmentId) ?? 0;
          const remaining = dbEq.availableQuantity - used;
          if (reqItem.quantity > remaining) {
            throw new AppError(
              409,
              `Only ${Math.max(0, remaining)} unit(s) of "${dbEq.name}" remain available for this time window.`
            );
          }

          const lineTotal =
            dbEq.pricingType === 'PER_HOUR'
              ? dbEq.price * reqItem.quantity * duration
              : dbEq.price * reqItem.quantity;

          equipmentTotal += lineTotal;
          equipmentSnapshots.push({
            equipmentId: dbEq.id,
            quantity: reqItem.quantity,
            unitPrice: dbEq.price,
            pricingType: dbEq.pricingType,
            totalPrice: lineTotal
          });
        }
      }

      const subtotal = room.hourlyRate * duration;
      const totalAmount = subtotal + equipmentTotal;

      const booking = await tx.booking.create({
        data: {
          bookingReference,
          creatorId,
          roomId: room.id,
          startTime: bookingStart,
          endTime: bookingEnd,
          duration,
          hourlyRate: room.hourlyRate,
          subtotal,
          equipmentTotal,
          totalAmount,
          currency: room.currency,
          status: 'PENDING',
          expiresAt,
          bookingSlots: {
            createMany: {
              data: targetSlots.map((slot) => ({
                slotId: slot.id,
                priceSnapshot: room.hourlyRate
              }))
            }
          },
          ...(equipmentSnapshots.length > 0
            ? {
                bookingEquipments: {
                  createMany: {
                    data: equipmentSnapshots
                  }
                }
              }
            : {})
        },
        select: { id: true }
      });

      const slotIds = targetSlots.map((s) => s.id);
      const claimed = await tx.slot.updateMany({
        where: {
          id: { in: slotIds },
          roomId: room.id,
          OR: [{ status: 'AVAILABLE' }, { status: 'HELD', heldUntil: { lte: txNow } }]
        },
        data: {
          status: 'HELD',
          heldUntil: expiresAt,
          currentBookingId: booking.id
        }
      });

      if (claimed.count !== duration) {
        throw new Error('SLOT_CLAIM_CONFLICT');
      }

      await tx.auditLog.create({
        data: {
          actorId: creatorId,
          action: 'BOOKING_HOLD_CREATED',
          resourceType: 'Booking',
          resourceId: booking.id,
          metadata: {
            roomId: room.id,
            duration,
            totalAmount
          }
        }
      });

      return tx.booking.findUnique({
        where: { id: booking.id },
        select: BOOKING_DETAILS_SELECT
      });
    });
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }
    if (
      (error instanceof Error && error.message === 'SLOT_CLAIM_CONFLICT') ||
      isExclusionConflictError(error)
    ) {
      await throwSlotConflict();
    }
    throw error;
  }

  if (!createdBooking) {
    await throwSlotConflict();
  }

  return formatBookingRecord(createdBooking!);
};

const listScopedBookings = async (where: Record<string, unknown>, query: ListBookingsQuery) => {
  await releaseExpiredBookingHolds();
  const prisma = getPrismaClient();

  if (query.status) {
    where.status = query.status;
  }

  if (query.searchTerm) {
    where.OR = [
      { bookingReference: { contains: query.searchTerm, mode: 'insensitive' } },
      { room: { name: { contains: query.searchTerm, mode: 'insensitive' } } },
      { room: { studio: { name: { contains: query.searchTerm, mode: 'insensitive' } } } },
      { creator: { fullName: { contains: query.searchTerm, mode: 'insensitive' } } }
    ];
  }

  const page = query.page;
  const limit = query.limit;
  const skip = (page - 1) * limit;

  const [rows, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      select: BOOKING_DETAILS_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip,
      take: limit
    }),
    prisma.booking.count({ where })
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    bookings: rows.map(formatBookingRecord),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  };
};

export const listCreatorBookings = async (creatorId: string, query: ListBookingsQuery) => {
  return listScopedBookings({ creatorId }, query);
};

export const listOwnerBookings = async (ownerId: string, query: ListBookingsQuery) => {
  return listScopedBookings(
    {
      room: {
        studio: {
          ownerId
        }
      }
    },
    query
  );
};

export const listAdminBookings = async (query: ListBookingsQuery) => {
  return listScopedBookings({}, query);
};

export const getAuthorizedBookingById = async (
  bookingId: string,
  actor: { userId: string; role: string }
) => {
  await releaseExpiredBookingHolds();
  const prisma = getPrismaClient();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: BOOKING_DETAILS_SELECT
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found.');
  }

  const isCreator = booking.creatorId === actor.userId;
  const isOwner = booking.room.studio.ownerId === actor.userId;
  const isAdmin = actor.role === 'ADMIN';

  if (!isCreator && !isOwner && !isAdmin) {
    throw new AppError(403, 'Forbidden: you do not have access to this booking.');
  }

  return formatBookingRecord(booking);
};

export const cancelAuthorizedBooking = async (
  bookingId: string,
  actor: { userId: string; role: string },
  reason: string
) => {
  await releaseExpiredBookingHolds();
  const prisma = getPrismaClient();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: BOOKING_DETAILS_SELECT
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found.');
  }

  const isCreator = booking.creatorId === actor.userId;
  const isOwner = booking.room.studio.ownerId === actor.userId;
  const isAdmin = actor.role === 'ADMIN';

  if (!isCreator && !isOwner && !isAdmin) {
    throw new AppError(403, 'Forbidden: you cannot cancel this booking.');
  }

  if (
    booking.status === 'CANCELLED' ||
    booking.status === 'EXPIRED' ||
    booking.status === 'COMPLETED'
  ) {
    throw new AppError(409, `Booking cannot be cancelled because its status is ${booking.status}.`);
  }

  const now = new Date();
  if (booking.startTime.getTime() <= now.getTime()) {
    throw new AppError(400, 'Sessions that have already started cannot be cancelled.');
  }

  if (booking.status === 'CONFIRMED' && isCreator && !isOwner && !isAdmin) {
    const hoursUntilStart = (booking.startTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (hoursUntilStart < 24) {
      throw new AppError(
        400,
        'Confirmed bookings can only be cancelled by creators at least 24 hours before session start.'
      );
    }
  }

  const paidPayment = booking.payments.find((p) => p.status === 'PAID');
  const slotIds = booking.bookingSlots.map((bs) => bs.slotId);

  const updated = await prisma.$transaction(async (tx) => {
    const cancelled = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: now,
        cancellationReason: reason
      },
      select: BOOKING_DETAILS_SELECT
    });

    if (slotIds.length > 0) {
      await tx.slot.updateMany({
        where: {
          id: { in: slotIds },
          roomId: booking.roomId,
          OR: [{ currentBookingId: booking.id }, { status: { in: ['HELD', 'BOOKED'] } }]
        },
        data: {
          status: 'AVAILABLE',
          heldUntil: null,
          currentBookingId: null
        }
      });
    }

    if (paidPayment) {
      await tx.payment.update({
        where: { id: paidPayment.id },
        data: { status: 'REFUNDED' }
      });
    }

    await tx.notification.create({
      data: {
        userId: booking.creatorId,
        title: `Booking ${booking.bookingReference} Cancelled`,
        message: `Your session at ${booking.room.studio.name} (${booking.room.name}) has been cancelled.`,
        type: 'BOOKING_CANCELLED'
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: 'BOOKING_CANCELLED',
        resourceType: 'Booking',
        resourceId: booking.id,
        metadata: { reason, refunded: Boolean(paidPayment) }
      }
    });

    return cancelled;
  });

  const formatted = formatBookingRecord(updated);
  void sendBookingCancelledEmail({
    to: booking.creator.email,
    recipientName: booking.creator.fullName,
    roomImageUrl: booking.room.studio.coverImage,
    studioName: booking.room.studio.name,
    roomName: booking.room.name,
    location: `${booking.room.studio.area}, Dhaka`,
    bookingReference: booking.bookingReference,
    date: formatted.dhakaDate,
    timeRange: formatted.dhakaTimeRange,
    durationLabel: `${booking.duration} hr${booking.duration === 1 ? '' : 's'}`,
    equipmentSummary: formatted.equipmentSummary,
    totalAmountFormatted: formatted.totalFormatted,
    reason,
    refunded: Boolean(paidPayment)
  }).catch(() => undefined);

  return formatted;
};

export const generateAuthorizedBookingReceiptPdf = async (
  bookingId: string,
  actor: { userId: string; role: string }
): Promise<{ filename: string; pdfBuffer: Buffer }> => {
  const booking = await getAuthorizedBookingById(bookingId, actor);
  const paidPayment = booking.payments.find((p) => p.status === 'PAID');

  if (!paidPayment && !['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(booking.status)) {
    throw new AppError(400, 'Receipts are available once payment has been verified.');
  }

  const pdfBuffer = generateBookingReceiptPdf({
    bookingReference: booking.bookingReference,
    paymentReference: paidPayment?.paymentReference ?? `PAY-${booking.bookingReference}`,
    creatorName: booking.creator.fullName,
    creatorEmail: booking.creator.email,
    studioName: booking.room.studio.name,
    roomName: booking.room.name,
    location: `${booking.room.studio.address}, ${booking.room.studio.area}, Dhaka`,
    dhakaDate: booking.dhakaDate,
    dhakaTimeRange: booking.dhakaTimeRange,
    durationHours: booking.duration,
    hourlyRateMinor: booking.hourlyRate,
    subtotalMinor: booking.subtotal,
    equipmentTotalMinor: booking.equipmentTotal,
    totalAmountMinor: booking.totalAmount,
    currency: booking.currency,
    equipmentLines: booking.bookingEquipments.map((eq) => ({
      name: eq.equipment.name,
      quantity: eq.quantity,
      pricingType: eq.pricingType,
      totalMinor: eq.totalPrice
    })),
    statusLabel: paidPayment ? 'PAID & CONFIRMED' : booking.status,
    issuedAtDhaka: `${formatUtcToDhakaDate(new Date())} ${formatUtcToDhakaTime(new Date())} +06`
  });

  return {
    filename: `lensora-receipt-${booking.bookingReference}.pdf`,
    pdfBuffer
  };
};
