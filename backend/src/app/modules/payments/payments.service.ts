import crypto from 'node:crypto';

import Stripe from 'stripe';

import { getPrismaClient } from '../../../lib/prisma';
import config, { requireStripeConfig } from '../../config';
import AppError from '../../errors/AppError';
import { sendBookingConfirmedCreatorEmail, sendBookingNewOwnerEmail } from '../../utils/email';
import { formatBookingRecord, getAuthorizedBookingById } from '../bookings/bookings.service';

const getStripeClient = (): { stripe: Stripe; webhookSecret: string } => {
  let stripeCfg: ReturnType<typeof requireStripeConfig>;
  try {
    stripeCfg = requireStripeConfig();
  } catch {
    throw new AppError(
      503,
      'Stripe test-mode payments are not configured yet. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in backend/.env.'
    );
  }
  if (!stripeCfg.STRIPE_SECRET_KEY.startsWith('sk_test_')) {
    throw new AppError(503, 'Lensora only permits Stripe test-mode secret keys.');
  }

  return {
    stripe: new Stripe(stripeCfg.STRIPE_SECRET_KEY),
    webhookSecret: stripeCfg.STRIPE_WEBHOOK_SECRET
  };
};

export const createStripeCheckoutForBooking = async (creatorId: string, bookingId: string) => {
  const prisma = getPrismaClient();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      bookingReference: true,
      creatorId: true,
      status: true,
      duration: true,
      hourlyRate: true,
      subtotal: true,
      equipmentTotal: true,
      totalAmount: true,
      currency: true,
      creator: {
        select: { email: true }
      },
      room: {
        select: {
          name: true,
          studio: {
            select: { name: true, area: true }
          }
        }
      },
      bookingEquipments: {
        select: {
          quantity: true,
          totalPrice: true,
          equipment: { select: { name: true } }
        }
      },
      bookingSlots: { select: { slotId: true, slot: { select: { status: true } } } },
      payments: {
        where: { status: { in: ['PENDING', 'PAID'] } },
        orderBy: { createdAt: 'desc' },
        take: 1
      }
    }
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found.');
  }

  if (booking.creatorId !== creatorId) {
    throw new AppError(403, 'Forbidden: you cannot pay for another user’s booking.');
  }

  if (booking.status === 'CONFIRMED') {
    throw new AppError(409, 'This booking is already paid and confirmed.');
  }

  if (booking.status !== 'PENDING') {
    throw new AppError(409, 'Only an active pending-payment booking can be paid.');
  }
  if (booking.currency.toUpperCase() !== 'USD') {
    throw new AppError(409, 'Legacy non-USD bookings cannot be charged through the USD checkout.');
  }
  if (booking.bookingSlots.some(({ slot }) => slot.status !== 'AVAILABLE')) {
    throw new AppError(409, 'These slots are no longer available. Payment was not started.');
  }

  const { stripe } = getStripeClient();

  // A cancelled Checkout page leaves the provider session open. Reuse that exact
  // session instead of creating it again with the same idempotency key: Stripe
  // rejects a reused key when any create parameter (such as expires_at) changes.
  let payment = booking.payments.find((p) => p.status === 'PENDING');
  if (payment?.providerSessionId) {
    const existingSession = await stripe.checkout.sessions.retrieve(payment.providerSessionId);

    if (existingSession.status === 'open' && existingSession.url) {
      return {
        checkoutUrl: existingSession.url,
        sessionId: existingSession.id,
        paymentId: payment.id,
        paymentReference: payment.paymentReference
      };
    }

    if (existingSession.payment_status === 'paid') {
      throw new AppError(
        409,
        'Payment has already completed. Refresh your bookings to see its status.'
      );
    }

    if (existingSession.status !== 'expired') {
      throw new AppError(
        409,
        'This payment is still being processed. Please refresh your bookings shortly.'
      );
    }

    // An expired provider session can never be paid. Preserve the failed attempt
    // and create a new attempt with its own provider idempotency key below.
    await prisma.payment.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: {
        status: 'FAILED',
        failureReason: 'Stripe checkout session expired before payment was completed.'
      }
    });
    payment = undefined;
  }

  if (!payment) {
    payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        paymentReference: `PAY-${booking.bookingReference}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        provider: 'STRIPE',
        amount: booking.totalAmount,
        currency: booking.currency,
        status: 'PENDING'
      }
    });
  }

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      quantity: booking.duration,
      price_data: {
        currency: booking.currency.toLowerCase(),
        unit_amount: booking.hourlyRate,
        product_data: {
          name: `${booking.room.studio.name} — ${booking.room.name}`,
          description: `${booking.duration} hr studio booking (${booking.room.studio.area}, Dhaka)`
        }
      }
    }
  ];

  for (const eq of booking.bookingEquipments) {
    if (eq.totalPrice > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: booking.currency.toLowerCase(),
          unit_amount: eq.totalPrice,
          product_data: {
            name: `${eq.equipment.name} (x${eq.quantity})`
          }
        }
      });
    }
  }

  // Stripe Checkout requires a minimum 30-minute session. Inventory is revalidated on payment.
  const stripeExpiresAtUnix = Math.floor(Date.now() / 1000) + 30 * 60;

  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      customer_email: booking.creator.email,
      client_reference_id: booking.id,
      expires_at: stripeExpiresAtUnix,
      line_items: lineItems,
      metadata: {
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        paymentId: payment.id,
        paymentReference: payment.paymentReference
      },
      success_url: `${config.app.clientUrl}/dashboard/bookings?checkout=success&bookingId=${booking.id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.app.clientUrl}/dashboard/bookings?checkout=cancelled&bookingId=${booking.id}`
    },
    {
      idempotencyKey: `checkout_${payment.id}`
    }
  );

  await prisma.payment.update({
    where: { id: payment.id },
    data: { providerSessionId: session.id }
  });

  if (!session.url) {
    throw new AppError(502, 'Stripe Checkout did not return a payment URL.');
  }

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
    paymentId: payment.id,
    paymentReference: payment.paymentReference
  };
};

export const fulfillVerifiedCheckoutPayment = async (params: {
  sessionId: string;
  paymentIntentId: string | null;
  amountTotal: number | null;
  currency: string | null;
  bookingId?: string;
  paymentId?: string;
}) => {
  const prisma = getPrismaClient();

  const payment = await prisma.payment.findFirst({
    where: params.paymentId ? { id: params.paymentId } : { providerSessionId: params.sessionId },
    include: {
      booking: {
        include: {
          creator: { select: { id: true, fullName: true, email: true } },
          bookingSlots: { select: { slotId: true } },
          bookingEquipments: {
            select: { quantity: true, equipment: { select: { name: true } } }
          },
          room: {
            select: {
              id: true,
              name: true,
              studio: {
                select: {
                  id: true,
                  ownerId: true,
                  name: true,
                  area: true,
                  coverImage: true,
                  owner: { select: { id: true, fullName: true, email: true } }
                }
              }
            }
          }
        }
      }
    }
  });

  if (!payment) {
    throw new AppError(404, 'Matching payment record not found.');
  }

  if (payment.status === 'PAID' && payment.booking.status === 'CONFIRMED') {
    return { alreadyConfirmed: true, bookingId: payment.bookingId };
  }

  if (params.bookingId && payment.bookingId !== params.bookingId) {
    throw new AppError(400, 'Payment record does not belong to the specified booking.');
  }
  if (payment.providerSessionId && payment.providerSessionId !== params.sessionId) {
    throw new AppError(400, 'Stripe Checkout session does not match the payment record.');
  }

  if (params.amountTotal !== null && params.amountTotal !== payment.amount) {
    throw new AppError(400, 'Verified Stripe payment amount mismatch.');
  }
  if (params.currency && params.currency.toUpperCase() !== payment.currency.toUpperCase()) {
    throw new AppError(400, 'Verified Stripe payment currency mismatch.');
  }

  const now = new Date();
  const booking = payment.booking;
  const slotIds = booking.bookingSlots.map((bs) => bs.slotId);

  const outcome = await prisma.$transaction(async (tx) => {
    const currentPayment = await tx.payment.findUnique({
      where: { id: payment.id },
      select: { status: true }
    });
    if (currentPayment?.status === 'PAID') {
      return { confirmedNow: false, alreadyConfirmed: true, needsRefund: false };
    }

    const claim = await tx.slot.updateMany({
      where: {
        id: { in: slotIds },
        roomId: booking.roomId,
        status: 'AVAILABLE'
      },
      data: { status: 'BOOKED', heldUntil: null, currentBookingId: booking.id }
    });

    if (claim.count !== slotIds.length) {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PAID',
          paidAt: now,
          providerPaymentId: params.paymentIntentId ?? payment.providerPaymentId,
          failureReason: 'Slots became unavailable before payment allocation; refund required.'
        }
      });
      await tx.auditLog.create({
        data: {
          actorId: booking.creatorId,
          action: 'PAYMENT_CONFLICT_REFUND_REQUIRED',
          resourceType: 'Payment',
          resourceId: payment.id,
          metadata: { bookingId: booking.id }
        }
      });
      return { confirmedNow: false, alreadyConfirmed: false, needsRefund: true };
    }

    const confirmedBookings = await tx.booking.updateMany({
      where: {
        id: booking.id,
        status: 'PENDING'
      },
      data: {
        status: 'CONFIRMED',
        confirmedAt: now,
        expiresAt: null
      }
    });

    if (confirmedBookings.count !== 1) {
      await tx.slot.updateMany({
        where: { id: { in: slotIds }, currentBookingId: booking.id, status: 'BOOKED' },
        data: { status: 'AVAILABLE', currentBookingId: null }
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PAID',
          paidAt: now,
          providerPaymentId: params.paymentIntentId ?? payment.providerPaymentId,
          failureReason: 'Booking is no longer payable; refund required.'
        }
      });

      await tx.auditLog.create({
        data: {
          actorId: booking.creatorId,
          action: 'PAYMENT_LATE_SETTLEMENT_REVIEW',
          resourceType: 'Payment',
          resourceId: payment.id,
          metadata: { bookingId: booking.id, bookingStatus: booking.status }
        }
      });

      return { confirmedNow: false, alreadyConfirmed: false, needsRefund: true };
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'PAID',
        paidAt: now,
        providerSessionId: params.sessionId,
        providerPaymentId: params.paymentIntentId
      }
    });

    // One successful payment has one immutable 10% commission allocation.
    const platformFee = Math.round(payment.amount * 0.1);
    const ownerEarnings = payment.amount - platformFee;
    const wallet = await tx.ownerWallet.upsert({
      where: { ownerId: booking.room.studio.ownerId },
      create: {
        ownerId: booking.room.studio.ownerId,
        currency: payment.currency,
        availableAmount: ownerEarnings,
        earnedAmount: ownerEarnings
      },
      update: {
        availableAmount: { increment: ownerEarnings },
        earnedAmount: { increment: ownerEarnings }
      },
      select: { id: true }
    });
    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        bookingId: booking.id,
        paymentId: payment.id,
        type: 'BOOKING_EARNING',
        amount: payment.amount,
        currency: payment.currency,
        platformFee,
        ownerEarnings,
        reference: `WAL-${payment.paymentReference}`
      }
    });

    await tx.booking.updateMany({
      where: {
        id: { not: booking.id },
        roomId: booking.roomId,
        status: 'PENDING',
        startTime: { lt: booking.endTime },
        endTime: { gt: booking.startTime }
      },
      data: {
        status: 'CANCELLED',
        cancelledAt: now,
        cancellationReason: 'Slots were confirmed by another creator before payment.'
      }
    });

    await tx.notification.createMany({
      data: [
        {
          userId: booking.creatorId,
          title: `Booking Confirmed (${booking.bookingReference})`,
          message: `Your session at ${booking.room.studio.name} — ${booking.room.name} is confirmed.`,
          type: 'BOOKING_CONFIRMED'
        },
        {
          userId: booking.room.studio.ownerId,
          title: `New Confirmed Booking (${booking.bookingReference})`,
          message: `${booking.creator.fullName} booked ${booking.room.name}.`,
          type: 'OWNER_NEW_BOOKING'
        }
      ]
    });

    await tx.auditLog.create({
      data: {
        actorId: booking.creatorId,
        action: 'BOOKING_CONFIRMED',
        resourceType: 'Booking',
        resourceId: booking.id,
        metadata: {
          paymentId: payment.id,
          amount: payment.amount,
          currency: payment.currency
        }
      }
    });

    return { confirmedNow: true, alreadyConfirmed: false, needsRefund: false };
  });

  if (outcome.confirmedNow) {
    const formatted = formatBookingRecord(booking);
    const sharedCard = {
      roomImageUrl: booking.room.studio.coverImage,
      studioName: booking.room.studio.name,
      roomName: booking.room.name,
      location: `${booking.room.studio.area}, Dhaka`,
      bookingReference: booking.bookingReference,
      date: formatted.dhakaDate,
      timeRange: formatted.dhakaTimeRange,
      durationLabel: `${booking.duration} hr${booking.duration === 1 ? '' : 's'}`,
      equipmentSummary: formatted.equipmentSummary,
      totalAmountFormatted: formatted.totalFormatted
    };

    void sendBookingConfirmedCreatorEmail({
      ...sharedCard,
      to: booking.creator.email,
      creatorName: booking.creator.fullName,
      paymentReference: payment.paymentReference,
      bookingId: booking.id
    }).catch(() => undefined);

    void sendBookingNewOwnerEmail({
      ...sharedCard,
      to: booking.room.studio.owner.email,
      ownerName: booking.room.studio.owner.fullName,
      creatorName: booking.creator.fullName
    }).catch(() => undefined);
  }

  if (outcome.needsRefund && params.paymentIntentId) {
    try {
      const { stripe } = getStripeClient();
      await stripe.refunds.create(
        { payment_intent: params.paymentIntentId },
        { idempotencyKey: `refund_${payment.id}` }
      );
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'REFUNDED',
          failureReason: 'Automatically refunded: inventory was unavailable.'
        }
      });
    } catch {
      // The committed audit entry retains this for the admin reconciliation queue.
    }
  }

  return {
    alreadyConfirmed: outcome.alreadyConfirmed,
    confirmedNow: outcome.confirmedNow,
    bookingId: booking.id
  };
};

export const handleStripeWebhookEvent = async (rawBody: Buffer, signatureHeader: string) => {
  const { stripe, webhookSecret } = getStripeClient();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid Stripe webhook signature.';
    throw new AppError(400, msg);
  }

  const prisma = getPrismaClient();

  // Atomically deduplicate Stripe event delivery
  try {
    await prisma.paymentEvent.create({
      data: {
        provider: 'STRIPE',
        providerEventId: event.id,
        processingStatus: 'PROCESSING'
      }
    });
  } catch (error: unknown) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code: string }).code === 'P2002'
    ) {
      return { received: true, duplicate: true };
    }
    throw error;
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === 'paid') {
        await fulfillVerifiedCheckoutPayment({
          sessionId: session.id,
          paymentIntentId:
            typeof session.payment_intent === 'string' ? session.payment_intent : null,
          amountTotal: session.amount_total,
          currency: session.currency,
          bookingId: session.metadata?.bookingId,
          paymentId: session.metadata?.paymentId
        });
      }
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session;
      await prisma.payment.updateMany({
        where: {
          providerSessionId: session.id,
          status: 'PENDING'
        },
        data: {
          status: 'FAILED',
          failureReason: 'Stripe checkout session expired.'
        }
      });
    }

    await prisma.paymentEvent.update({
      where: {
        provider_providerEventId: {
          provider: 'STRIPE',
          providerEventId: event.id
        }
      },
      data: {
        processingStatus: 'PROCESSED',
        processedAt: new Date()
      }
    });
  } catch (error) {
    await prisma.paymentEvent
      .update({
        where: {
          provider_providerEventId: {
            provider: 'STRIPE',
            providerEventId: event.id
          }
        },
        data: {
          processingStatus: 'FAILED'
        }
      })
      .catch(() => undefined);
    throw error;
  }

  return { received: true, duplicate: false };
};

export const verifyStripeSessionStatusForCreator = async (params: {
  creatorId: string;
  role: string;
  bookingId: string;
  sessionId: string;
}) => {
  const existing = await getAuthorizedBookingById(params.bookingId, {
    userId: params.creatorId,
    role: params.role
  });

  if (existing.status === 'CONFIRMED') {
    return existing;
  }

  const { stripe } = getStripeClient();
  const session = await stripe.checkout.sessions.retrieve(params.sessionId);

  if (session.metadata?.bookingId && session.metadata.bookingId !== params.bookingId) {
    throw new AppError(403, 'Stripe Checkout session does not belong to this booking.');
  }

  const prisma = getPrismaClient();
  const payment = await prisma.payment.findFirst({
    where: { providerSessionId: session.id, bookingId: params.bookingId },
    select: { id: true }
  });
  if (!payment) {
    throw new AppError(403, 'Stripe Checkout session does not belong to this booking.');
  }

  if (session.payment_status === 'paid') {
    await fulfillVerifiedCheckoutPayment({
      sessionId: session.id,
      paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
      amountTotal: session.amount_total,
      currency: session.currency,
      bookingId: params.bookingId,
      paymentId: payment.id
    });
  }

  return getAuthorizedBookingById(params.bookingId, {
    userId: params.creatorId,
    role: params.role
  });
};

export const listPaymentHistory = async (
  actor: { userId: string; role: string },
  page: number,
  limit: number,
  status?: string
) => {
  const prisma = getPrismaClient();
  const where =
    actor.role === 'ADMIN'
      ? {}
      : actor.role === 'STUDIO_OWNER'
        ? { booking: { room: { studio: { ownerId: actor.userId } } } }
        : { booking: { creatorId: actor.userId } };
  const scopedWhere = { ...where, ...(status ? { status: status as never } : {}) };
  const [payments, total, aggregate] = await Promise.all([
    prisma.payment.findMany({
      where: scopedWhere,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        booking: {
          include: {
            creator: { select: { fullName: true, email: true } },
            room: { include: { studio: { select: { name: true, ownerId: true } } } }
          }
        }
      }
    }),
    prisma.payment.count({ where: scopedWhere }),
    prisma.payment.aggregate({ where: { ...where, status: 'PAID' }, _sum: { amount: true } })
  ]);
  return {
    payments,
    summary: {
      grossPaid: aggregate._sum.amount ?? 0,
      commission: actor.role === 'CREATOR' ? 0 : Math.round((aggregate._sum.amount ?? 0) * 0.1),
      ownerEarnings:
        actor.role === 'STUDIO_OWNER' ? Math.round((aggregate._sum.amount ?? 0) * 0.9) : 0
    },
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
  };
};
