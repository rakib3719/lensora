import crypto from 'node:crypto';

import Stripe from 'stripe';

import { getPrismaClient } from '../../../lib/prisma';
import config, { requireStripeConfig } from '../../config';
import AppError from '../../errors/AppError';
import { sendBookingConfirmedCreatorEmail, sendBookingNewOwnerEmail } from '../../utils/email';
import { formatBookingRecord, getAuthorizedBookingById } from '../bookings/bookings.service';
import { releaseExpiredBookingHolds } from '../bookings/bookings.helpers';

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

  return {
    stripe: new Stripe(stripeCfg.STRIPE_SECRET_KEY),
    webhookSecret: stripeCfg.STRIPE_WEBHOOK_SECRET
  };
};

export const createStripeCheckoutForBooking = async (creatorId: string, bookingId: string) => {
  await releaseExpiredBookingHolds();
  const prisma = getPrismaClient();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      bookingReference: true,
      creatorId: true,
      status: true,
      expiresAt: true,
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
      payments: {
        where: { status: { in: ['PENDING', 'PAID'] } },
        orderBy: { createdAt: 'desc' },
        take: 1
      }
    }
  });

  if (!booking) {
    throw new AppError(404, 'Booking hold not found.');
  }

  if (booking.creatorId !== creatorId) {
    throw new AppError(403, 'Forbidden: you cannot pay for another user’s booking.');
  }

  if (booking.status === 'CONFIRMED') {
    throw new AppError(409, 'This booking is already paid and confirmed.');
  }

  const now = new Date();
  if (booking.status !== 'PENDING' || !booking.expiresAt || booking.expiresAt <= now) {
    throw new AppError(
      409,
      'Your 10-minute reservation hold has expired. Please select your slots again.'
    );
  }

  const { stripe } = getStripeClient();

  // Reuse existing unpaid PENDING attempt or create a fresh one
  let payment = booking.payments.find((p) => p.status === 'PENDING');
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

  // Stripe enforces a 30-minute minimum checkout expires_at; our 10-min hold expiry is strictly enforced on fulfillment.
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
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PAID',
          paidAt: now,
          providerPaymentId: params.paymentIntentId ?? payment.providerPaymentId,
          failureReason: 'Late settlement after hold expiration — flagged for refund/review.'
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

      return { confirmedNow: false };
    }

    if (slotIds.length > 0) {
      await tx.slot.updateMany({
        where: {
          id: { in: slotIds },
          roomId: booking.roomId,
          OR: [{ currentBookingId: booking.id }, { status: 'HELD' }]
        },
        data: {
          status: 'BOOKED',
          heldUntil: null,
          currentBookingId: booking.id
        }
      });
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

    return { confirmedNow: true };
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

  return { alreadyConfirmed: false, confirmedNow: outcome.confirmedNow, bookingId: booking.id };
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
      await releaseExpiredBookingHolds();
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

  if (session.payment_status === 'paid') {
    await fulfillVerifiedCheckoutPayment({
      sessionId: session.id,
      paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
      amountTotal: session.amount_total,
      currency: session.currency,
      bookingId: session.metadata?.bookingId,
      paymentId: session.metadata?.paymentId
    });
  }

  return getAuthorizedBookingById(params.bookingId, {
    userId: params.creatorId,
    role: params.role
  });
};
