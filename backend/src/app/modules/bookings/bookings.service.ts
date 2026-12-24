import crypto from 'node:crypto';

import { getPrismaClient } from '../../../lib/prisma';
import AppError from '../../errors/AppError';
import {
  dhakaDateHourToUtc,
  formatUtcToDhakaDate,
  formatUtcToDhakaTime,
  parseHourString
} from '../../utils/dhakaTime';
import { sendBookingCancelledEmail } from '../../utils/email';
import { generateBookingReceiptPdf } from '../../utils/receiptPdf';
import { findNextConsecutiveOpening, formatMinorBdt } from './bookings.helpers';
import type { CreateBookingHoldInput, ListBookingsQuery } from './bookings.validation';
import { getStripeClient } from '../payments/stripe.client';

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
  cancellationRequestStatus: true,
  cancellationRequestedAt: true,
  cancellationRequestedById: true,
  cancellationReviewedAt: true,
  cancellationReviewedById: true,
  cancellationReviewNote: true,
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
  if (room.currency.toUpperCase() !== 'USD') {
    throw new AppError(
      409,
      'This legacy room is not yet priced in USD. Its historical currency has been preserved and it cannot accept new payments until migrated.'
    );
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
      // Slots are materialized only for an actual booking attempt, never when a room is created.
      await tx.slot.createMany({
        data: slotStarts.map((startTime) => ({
          roomId: room.id,
          startTime,
          endTime: new Date(startTime.getTime() + 60 * 60 * 1000),
          status: 'AVAILABLE'
        })),
        skipDuplicates: true
      });
      const targetSlots = await tx.slot.findMany({
        where: {
          roomId: room.id,
          startTime: { in: slotStarts }
        },
        select: {
          id: true,
          startTime: true,
          status: true
        },
        orderBy: { startTime: 'asc' }
      });

      if (targetSlots.length !== duration) {
        return null;
      }

      for (const s of targetSlots) {
        if (s.status !== 'AVAILABLE') {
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

        // Pending payment does not reserve inventory or equipment.
        const overlappingBookings = await tx.bookingEquipment.findMany({
          where: {
            equipmentId: { in: requestedIds },
            booking: {
              status: { in: ['PAID', 'APPROVED', 'COMPLETED'] },
              startTime: { lt: bookingEnd },
              endTime: { gt: bookingStart }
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
          expiresAt: null,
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

      await tx.auditLog.create({
        data: {
          actorId: creatorId,
          action: 'BOOKING_PENDING_PAYMENT_CREATED',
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
  const prisma = getPrismaClient();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: BOOKING_DETAILS_SELECT
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found.');
  }

  if (booking.creatorId !== actor.userId || actor.role !== 'CREATOR') {
    throw new AppError(403, 'Only the creator can cancel an unpaid pending booking.');
  }

  if (booking.status !== 'PENDING') {
    throw new AppError(
      409,
      'Paid bookings must be cancelled by the studio owner through an admin-approved refund request.'
    );
  }

  const now = new Date();
  if (booking.startTime.getTime() <= now.getTime()) {
    throw new AppError(400, 'Sessions that have already started cannot be cancelled.');
  }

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
          currentBookingId: booking.id,
          status: 'BOOKED'
        },
        data: {
          status: 'AVAILABLE',
          heldUntil: null,
          currentBookingId: null
        }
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
        metadata: { reason, refundRequired: false }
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
    refunded: false
  }).catch(() => undefined);

  return formatted;
};

export const advanceOwnerBookingStatus = async (
  bookingId: string,
  actor: { userId: string; role: string },
  action: 'APPROVE' | 'COMPLETE'
) => {
  const prisma = getPrismaClient();
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: BOOKING_DETAILS_SELECT
  });

  if (!booking) throw new AppError(404, 'Booking not found.');
  if (actor.role !== 'STUDIO_OWNER' || booking.room.studio.ownerId !== actor.userId) {
    throw new AppError(403, 'Only the owning studio owner can update this booking.');
  }
  if (booking.cancellationRequestStatus === 'PENDING') {
    throw new AppError(
      409,
      'Wait for the admin refund review before changing this booking status.'
    );
  }

  const expectedStatus = action === 'APPROVE' ? 'PAID' : 'APPROVED';
  if (booking.status !== expectedStatus) {
    throw new AppError(
      409,
      `${action === 'APPROVE' ? 'Approval' : 'Completion'} is not available from ${booking.status}.`
    );
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const result = await tx.booking.updateMany({
      where: { id: booking.id, status: expectedStatus },
      data:
        action === 'APPROVE' ? { status: 'APPROVED' } : { status: 'COMPLETED', completedAt: now }
    });
    if (result.count !== 1)
      throw new AppError(409, 'Booking status changed. Refresh and try again.');

    await tx.notification.create({
      data: {
        userId: booking.creatorId,
        title: `Booking ${action === 'APPROVE' ? 'Approved' : 'Completed'} (${booking.bookingReference})`,
        message:
          action === 'APPROVE'
            ? `The studio owner approved your booking at ${booking.room.studio.name}.`
            : `Your session at ${booking.room.studio.name} is marked completed.`,
        type: action === 'APPROVE' ? 'BOOKING_APPROVED' : 'BOOKING_COMPLETED'
      }
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: `BOOKING_${action}D`,
        resourceType: 'Booking',
        resourceId: booking.id
      }
    });
  });

  return getAuthorizedBookingById(bookingId, actor);
};

export const requestOwnerCancellation = async (
  bookingId: string,
  actor: { userId: string; role: string },
  reason: string
) => {
  const prisma = getPrismaClient();
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: BOOKING_DETAILS_SELECT
  });

  if (!booking) throw new AppError(404, 'Booking not found.');
  if (actor.role !== 'STUDIO_OWNER' || booking.room.studio.ownerId !== actor.userId) {
    throw new AppError(
      403,
      'Only the owning studio owner can request a paid-booking cancellation.'
    );
  }
  if (!['PAID', 'APPROVED'].includes(booking.status)) {
    throw new AppError(409, 'Only paid or approved future bookings can be sent for refund review.');
  }
  if (booking.cancellationRequestStatus === 'PENDING') {
    throw new AppError(409, 'This booking already has a pending admin refund review.');
  }
  if (booking.startTime <= new Date()) {
    throw new AppError(400, 'Sessions that have already started cannot be cancelled.');
  }

  const requestedAt = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.booking.update({
      where: { id: booking.id },
      data: {
        cancellationRequestStatus: 'PENDING',
        cancellationRequestedAt: requestedAt,
        cancellationRequestedById: actor.userId,
        cancellationReason: reason,
        cancellationReviewedAt: null,
        cancellationReviewedById: null,
        cancellationReviewNote: null
      },
      select: BOOKING_DETAILS_SELECT
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: 'BOOKING_CANCELLATION_REFUND_REQUESTED',
        resourceType: 'Booking',
        resourceId: booking.id,
        metadata: { reason }
      }
    });
    return record;
  });

  return formatBookingRecord(updated);
};

export const reviewOwnerCancellation = async (
  bookingId: string,
  adminId: string,
  input: { action: 'APPROVE' | 'REJECT'; note?: string }
) => {
  const prisma = getPrismaClient();
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: BOOKING_DETAILS_SELECT
  });
  if (!booking) throw new AppError(404, 'Booking not found.');
  if (booking.cancellationRequestStatus !== 'PENDING') {
    throw new AppError(409, 'This cancellation request is no longer awaiting admin review.');
  }

  const reviewedAt = new Date();
  if (input.action === 'REJECT') {
    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.booking.update({
        where: { id: booking.id },
        data: {
          cancellationRequestStatus: 'REJECTED',
          cancellationReviewedAt: reviewedAt,
          cancellationReviewedById: adminId,
          cancellationReviewNote: input.note ?? null
        },
        select: BOOKING_DETAILS_SELECT
      });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'BOOKING_CANCELLATION_REFUND_REJECTED',
          resourceType: 'Booking',
          resourceId: booking.id,
          metadata: { note: input.note ?? null }
        }
      });
      return record;
    });
    return formatBookingRecord(updated);
  }

  const payment = booking.payments.find(
    (entry) => entry.status === 'PAID' && entry.provider === 'STRIPE' && entry.providerPaymentId
  );
  if (!payment?.providerPaymentId) {
    throw new AppError(
      409,
      'A verified Stripe payment is required before a refund can be approved.'
    );
  }

  try {
    const { stripe } = getStripeClient();
    const refund = await stripe.refunds.create(
      { payment_intent: payment.providerPaymentId },
      { idempotencyKey: `booking-cancellation-refund-${payment.id}` }
    );
    if (refund.status !== 'succeeded') {
      throw new AppError(
        409,
        'The refund is still pending with Stripe. Keep the booking active and retry after confirmation.'
      );
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, 'Stripe refund could not be completed. The booking remains active.');
  }

  const slotIds = booking.bookingSlots.map((entry) => entry.slotId);
  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: reviewedAt,
        cancellationRequestStatus: 'APPROVED',
        cancellationReviewedAt: reviewedAt,
        cancellationReviewedById: adminId,
        cancellationReviewNote: input.note ?? null
      },
      select: BOOKING_DETAILS_SELECT
    });
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'REFUNDED',
        failureReason: 'Refund approved through admin cancellation review.'
      }
    });
    await tx.slot.updateMany({
      where: { id: { in: slotIds }, currentBookingId: booking.id, status: 'BOOKED' },
      data: { status: 'AVAILABLE', heldUntil: null, currentBookingId: null }
    });
    await tx.notification.create({
      data: {
        userId: booking.creatorId,
        title: `Booking Cancelled & Refunded (${booking.bookingReference})`,
        message: `An administrator approved the cancellation and refund for ${booking.room.studio.name}.`,
        type: 'BOOKING_CANCELLED'
      }
    });
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'BOOKING_CANCELLATION_REFUND_APPROVED',
        resourceType: 'Booking',
        resourceId: booking.id,
        metadata: { paymentId: payment.id, note: input.note ?? null }
      }
    });
    return record;
  });

  return formatBookingRecord(updated);
};

export const generateAuthorizedBookingReceiptPdf = async (
  bookingId: string,
  actor: { userId: string; role: string }
): Promise<{ filename: string; pdfBuffer: Buffer }> => {
  const booking = await getAuthorizedBookingById(bookingId, actor);
  const paidPayment = booking.payments.find((p) => p.status === 'PAID');

  if (!paidPayment && !['PAID', 'APPROVED', 'COMPLETED'].includes(booking.status)) {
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
    statusLabel: paidPayment ? `PAID · ${booking.status}` : booking.status,
    issuedAtDhaka: `${formatUtcToDhakaDate(new Date())} ${formatUtcToDhakaTime(new Date())} +06`
  });

  return {
    filename: `lensora-receipt-${booking.bookingReference}.pdf`,
    pdfBuffer
  };
};
