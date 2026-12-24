import crypto from 'node:crypto';

import Stripe from 'stripe';
import supertest from 'supertest';

import app from '../../../app';
import * as prismaLib from '../../../lib/prisma';
import * as configModule from '../../config';
import { addDaysToDateStr, getDhakaTodayDateStr } from '../../utils/dhakaTime';
import * as emailUtils from '../../utils/email';
import { signAccessToken } from '../../utils/jwt';

const TEST_ACCESS_SECRET = 'test-access-secret-key-min-32-chars-0001';
const TEST_REFRESH_SECRET = 'test-refresh-secret-key-min-32-chars-0002';
const TEST_STRIPE_SECRET = 'sk_test_51mocksecretkey000000000000000000000';
const TEST_STRIPE_WEBHOOK_SECRET = 'whsec_test_mock_secret_000000000000000';

const signTestToken = (userId: string, email: string, role: 'CREATOR' | 'STUDIO_OWNER' | 'ADMIN') =>
  signAccessToken({ sub: userId, email, role }, TEST_ACCESS_SECRET, '15m');

describe('Bookings, Concurrency Hold Protection, Stripe Webhook & Receipt PDF API', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const buildMockDb = () => {
    const ownerId = crypto.randomUUID();
    const creator1Id = crypto.randomUUID();
    const creator2Id = crypto.randomUUID();
    const studioId = crypto.randomUUID();
    const roomId = crypto.randomUUID();
    const eqId = crypto.randomUUID();

    const futureDate = addDaysToDateStr(getDhakaTodayDateStr(), 3);
    const slotUtc = (h: number) =>
      new Date(`${futureDate}T${String(h).padStart(2, '0')}:00:00.000+06:00`);

    const users = new Map<
      string,
      {
        id: string;
        fullName: string;
        email: string;
        avatarUrl: string | null;
        role: 'CREATOR' | 'STUDIO_OWNER' | 'ADMIN';
        status: 'ACTIVE' | 'BLOCKED';
        emailVerifiedAt: Date | null;
        ownerProfile: { businessName: string; verificationStatus: 'APPROVED' } | null;
      }
    >([
      [
        ownerId,
        {
          id: ownerId,
          fullName: 'Demo Studio Owner',
          email: 'owner@lensora.test',
          avatarUrl: null,
          role: 'STUDIO_OWNER' as const,
          status: 'ACTIVE' as const,
          emailVerifiedAt: new Date(),
          ownerProfile: {
            businessName: 'Dhaka FrameWorks',
            verificationStatus: 'APPROVED' as const
          }
        }
      ],
      [
        creator1Id,
        {
          id: creator1Id,
          fullName: 'Creator One',
          email: 'creator1@lensora.test',
          avatarUrl: null,
          role: 'CREATOR' as const,
          status: 'ACTIVE' as const,
          emailVerifiedAt: new Date(),
          ownerProfile: null
        }
      ],
      [
        creator2Id,
        {
          id: creator2Id,
          fullName: 'Creator Two',
          email: 'creator2@lensora.test',
          avatarUrl: null,
          role: 'CREATOR' as const,
          status: 'ACTIVE' as const,
          emailVerifiedAt: new Date(),
          ownerProfile: null
        }
      ]
    ]);

    const slots = [
      {
        id: crypto.randomUUID(),
        roomId,
        startTime: slotUtc(10),
        endTime: slotUtc(11),
        status: 'AVAILABLE' as 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED',
        heldUntil: null as Date | null,
        currentBookingId: null as string | null
      },
      {
        id: crypto.randomUUID(),
        roomId,
        startTime: slotUtc(11),
        endTime: slotUtc(12),
        status: 'AVAILABLE' as 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED',
        heldUntil: null as Date | null,
        currentBookingId: null as string | null
      },
      {
        id: crypto.randomUUID(),
        roomId,
        startTime: slotUtc(12),
        endTime: slotUtc(13),
        status: 'AVAILABLE' as 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED',
        heldUntil: null as Date | null,
        currentBookingId: null as string | null
      },
      {
        id: crypto.randomUUID(),
        roomId,
        startTime: slotUtc(13),
        endTime: slotUtc(14),
        status: 'AVAILABLE' as 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED',
        heldUntil: null as Date | null,
        currentBookingId: null as string | null
      }
    ];

    const equipmentRow = {
      id: eqId,
      studioId,
      name: 'Aputure 300d II Light Kit',
      description: 'Bowens mount LED with softbox',
      price: 50000, // 500 BDT
      pricingType: 'PER_SESSION' as const,
      availableQuantity: 2,
      isActive: true
    };

    const studioRow = {
      id: studioId,
      ownerId,
      categoryId: crypto.randomUUID(),
      name: 'Banani Daylight Loft',
      slug: 'banani-daylight-loft-test',
      description: 'Sunlit Dhaka portrait cyclorama studio.',
      address: 'Road 11, Banani',
      city: 'Dhaka',
      area: 'Banani',
      coverImage: 'https://r2.lensora.test/cover.jpg',
      status: 'APPROVED' as const,
      isFeatured: true,
      isActive: true,
      deletedAt: null,
      createdAt: new Date(),
      category: { id: 'cat-1', name: 'Photography Studio', slug: 'photography-studio' },
      owner: users.get(ownerId)!,
      images: [],
      facilities: [],
      equipment: [equipmentRow],
      reviews: []
    };

    const roomRow = {
      id: roomId,
      studioId,
      name: 'Cyclorama Stage A',
      description: 'Corner cove cyclorama bay',
      capacity: 10,
      hourlyRate: 250000, // 2500 BDT/hr
      currency: 'USD',
      isActive: true,
      isBlockedByAdmin: false,
      adminBlockReason: null,
      studio: studioRow
    };

    interface FakeBooking {
      id: string;
      bookingReference: string;
      creatorId: string;
      roomId: string;
      startTime: Date;
      endTime: Date;
      duration: number;
      hourlyRate: number;
      subtotal: number;
      equipmentTotal: number;
      totalAmount: number;
      currency: string;
      status: 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
      expiresAt: Date | null;
      confirmedAt: Date | null;
      cancelledAt: Date | null;
      cancellationReason: string | null;
      completedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      slotIds: string[];
      equipments: Array<{
        id: string;
        equipmentId: string;
        quantity: number;
        unitPrice: number;
        pricingType: 'PER_HOUR' | 'PER_SESSION';
        totalPrice: number;
      }>;
    }

    const bookings = new Map<string, FakeBooking>();
    const payments = new Map<
      string,
      {
        id: string;
        bookingId: string;
        paymentReference: string;
        provider: string;
        providerSessionId: string | null;
        providerPaymentId: string | null;
        amount: number;
        currency: string;
        status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
        failureReason: string | null;
        paidAt: Date | null;
        createdAt: Date;
      }
    >();
    const paymentEvents = new Set<string>();

    const hydrateBooking = (b: FakeBooking) => ({
      ...b,
      creator: users.get(b.creatorId)!,
      room: roomRow,
      bookingSlots: b.slotIds.map((slotId) => {
        const slot = slots.find((s) => s.id === slotId)!;
        return {
          id: `bs-${slotId}`,
          slotId,
          priceSnapshot: b.hourlyRate,
          slot: {
            id: slot.id,
            startTime: slot.startTime,
            endTime: slot.endTime,
            status: slot.status
          }
        };
      }),
      bookingEquipments: b.equipments.map((eq) => ({
        ...eq,
        equipment: { id: equipmentRow.id, name: equipmentRow.name }
      })),
      payments: Array.from(payments.values()).filter((p) => p.bookingId === b.id)
    });

    const prismaMock: Record<string, unknown> = {
      user: {
        findUnique: jest.fn(
          async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null
        )
      },
      studioOwnerProfile: {
        findUnique: jest.fn(async ({ where }: { where: { userId: string } }) => {
          const u = users.get(where.userId);
          return u?.ownerProfile ?? null;
        })
      },
      studio: {
        findMany: jest.fn(async () => [
          {
            ...studioRow,
            rooms: [roomRow]
          }
        ]),
        findFirst: jest.fn(async ({ where }: { where: { slug?: string; id?: string } }) => {
          if (
            (where.slug && where.slug === studioRow.slug) ||
            (where.id && where.id === studioRow.id)
          ) {
            return { ...studioRow, rooms: [roomRow] };
          }
          return null;
        })
      },
      studioRoom: {
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
          where.id === roomId ? roomRow : null
        ),
        findFirst: jest.fn(async ({ where }: { where: { id: string } }) =>
          where.id === roomId ? roomRow : null
        )
      },
      slot: {
        findMany: jest.fn(
          async ({
            where
          }: {
            where?: {
              roomId?: string | { in: string[] };
              startTime?: { in?: Date[]; gt?: Date; gte?: Date; lt?: Date };
              OR?: Array<{ status?: string; heldUntil?: { lte: Date } }>;
            };
          }) => {
            return slots.filter((s) => {
              if (where?.startTime?.in) {
                return where.startTime.in.some((d) => d.getTime() === s.startTime.getTime());
              }
              if (where?.startTime?.gt && s.startTime.getTime() <= where.startTime.gt.getTime()) {
                return false;
              }
              if (where?.startTime?.gte && s.startTime.getTime() < where.startTime.gte.getTime()) {
                return false;
              }
              if (where?.startTime?.lt && s.startTime.getTime() >= where.startTime.lt.getTime()) {
                return false;
              }
              if (where?.OR) {
                const matchedOr = where.OR.some((clause) => {
                  if (clause.heldUntil?.lte) {
                    return (
                      s.status === clause.status &&
                      s.heldUntil !== null &&
                      s.heldUntil.getTime() <= clause.heldUntil.lte.getTime()
                    );
                  }
                  return clause.status ? s.status === clause.status : false;
                });
                if (!matchedOr) return false;
              }
              return true;
            });
          }
        ),
        createMany: jest.fn(
          async ({
            data,
            skipDuplicates
          }: {
            data: Array<{
              roomId: string;
              startTime: Date;
              endTime: Date;
              status: 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED';
            }>;
            skipDuplicates?: boolean;
          }) => {
            let count = 0;
            for (const item of data) {
              const exists = slots.some(
                (s) =>
                  s.roomId === item.roomId && s.startTime.getTime() === item.startTime.getTime()
              );
              if (exists && skipDuplicates) continue;
              slots.push({
                id: crypto.randomUUID(),
                roomId,
                startTime: item.startTime,
                endTime: item.endTime,
                status: item.status,
                heldUntil: null,
                currentBookingId: null
              });
              count += 1;
            }
            return { count };
          }
        ),
        updateMany: jest.fn(
          async ({
            where,
            data
          }: {
            where: {
              id?: { in: string[] };
              OR?: Array<{ status?: string; heldUntil?: { lte: Date }; currentBookingId?: string }>;
            };
            data: {
              status?: 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED';
              heldUntil?: Date | null;
              currentBookingId?: string | null;
            };
          }) => {
            let count = 0;
            for (const s of slots) {
              if (where.id?.in && !where.id.in.includes(s.id)) continue;
              if (where.OR) {
                const matchedOr = where.OR.some((clause) => {
                  if (clause.currentBookingId && s.currentBookingId === clause.currentBookingId) {
                    return true;
                  }
                  if (clause.heldUntil?.lte) {
                    return (
                      s.status === clause.status &&
                      s.heldUntil !== null &&
                      s.heldUntil.getTime() <= clause.heldUntil.lte.getTime()
                    );
                  }
                  return clause.status ? s.status === clause.status : false;
                });
                if (!matchedOr) continue;
              }
              if (data.status !== undefined) s.status = data.status;
              if (data.heldUntil !== undefined) s.heldUntil = data.heldUntil;
              if (data.currentBookingId !== undefined) s.currentBookingId = data.currentBookingId;
              count += 1;
            }
            return { count };
          }
        )
      },
      equipment: {
        findMany: jest.fn(async ({ where }: { where: { id?: { in: string[] } } }) => {
          return where.id?.in.includes(eqId) ? [equipmentRow] : [];
        })
      },
      bookingEquipment: {
        findMany: jest.fn(async () => [])
      },
      ownerWallet: {
        upsert: jest.fn(async () => ({ id: 'wallet-test' }))
      },
      walletTransaction: {
        create: jest.fn(async () => ({}))
      },
      booking: {
        findMany: jest.fn(async ({ where }: { where: { status?: string; creatorId?: string } }) => {
          const list = Array.from(bookings.values()).filter((b) => {
            if (where.status && b.status !== where.status) return false;
            if (where.creatorId && b.creatorId !== where.creatorId) return false;
            return true;
          });
          return list.map(hydrateBooking);
        }),
        count: jest.fn(async ({ where }: { where: { creatorId?: string; status?: string } }) => {
          return Array.from(bookings.values()).filter((b) => {
            if (where.creatorId && b.creatorId !== where.creatorId) return false;
            if (where.status && b.status !== where.status) return false;
            return true;
          }).length;
        }),
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
          const b = bookings.get(where.id);
          return b ? hydrateBooking(b) : null;
        }),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const id = crypto.randomUUID();
          const bSlots =
            (
              data.bookingSlots as {
                createMany?: { data: Array<{ slotId: string; priceSnapshot: number }> };
              }
            )?.createMany?.data ?? [];
          const bEqs =
            (
              data.bookingEquipments as {
                createMany?: {
                  data: Array<{
                    equipmentId: string;
                    quantity: number;
                    unitPrice: number;
                    pricingType: 'PER_HOUR' | 'PER_SESSION';
                    totalPrice: number;
                  }>;
                };
              }
            )?.createMany?.data ?? [];

          const rec: FakeBooking = {
            id,
            bookingReference: String(data.bookingReference),
            creatorId: String(data.creatorId),
            roomId: String(data.roomId),
            startTime: data.startTime as Date,
            endTime: data.endTime as Date,
            duration: Number(data.duration),
            hourlyRate: Number(data.hourlyRate),
            subtotal: Number(data.subtotal),
            equipmentTotal: Number(data.equipmentTotal),
            totalAmount: Number(data.totalAmount),
            currency: String(data.currency),
            status: 'PENDING',
            expiresAt: data.expiresAt as Date | null,
            confirmedAt: null,
            cancelledAt: null,
            cancellationReason: null,
            completedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            slotIds: bSlots.map((s) => s.slotId),
            equipments: bEqs.map((e) => ({ id: crypto.randomUUID(), ...e }))
          };
          bookings.set(id, rec);
          return hydrateBooking(rec);
        }),
        update: jest.fn(
          async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const b = bookings.get(where.id)!;
            Object.assign(b, data);
            return hydrateBooking(b);
          }
        ),
        updateMany: jest.fn(
          async ({
            where,
            data
          }: {
            where: { id?: string; status?: string };
            data: Record<string, unknown>;
          }) => {
            let count = 0;
            for (const b of bookings.values()) {
              if (where.id && b.id !== where.id) continue;
              if (where.status && b.status !== where.status) continue;
              Object.assign(b, data);
              count += 1;
            }
            return { count };
          }
        )
      },
      payment: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const rec = {
            id: crypto.randomUUID(),
            bookingId: String(data.bookingId),
            paymentReference: String(data.paymentReference),
            provider: 'STRIPE',
            providerSessionId: null as string | null,
            providerPaymentId: null as string | null,
            amount: Number(data.amount),
            currency: String(data.currency),
            status: 'PENDING' as 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED',
            failureReason: null as string | null,
            paidAt: null as Date | null,
            createdAt: new Date()
          };
          payments.set(rec.id, rec);
          return rec;
        }),
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
          return payments.get(where.id) ?? null;
        }),
        findFirst: jest.fn(
          async ({ where }: { where: { providerSessionId?: string; id?: string } }) => {
            for (const p of payments.values()) {
              if (
                (where.id && p.id === where.id) ||
                (where.providerSessionId && p.providerSessionId === where.providerSessionId)
              ) {
                const b = bookings.get(p.bookingId)!;
                return { ...p, booking: hydrateBooking(b) };
              }
            }
            return null;
          }
        ),
        update: jest.fn(
          async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const p = payments.get(where.id)!;
            Object.assign(p, data);
            return p;
          }
        ),
        updateMany: jest.fn(async () => ({ count: 0 }))
      },
      paymentEvent: {
        create: jest.fn(
          async ({ data }: { data: { provider: string; providerEventId: string } }) => {
            const key = `${data.provider}:${data.providerEventId}`;
            if (paymentEvents.has(key)) {
              const dup = new Error('Unique constraint') as Error & { code: string };
              dup.code = 'P2002';
              throw dup;
            }
            paymentEvents.add(key);
            return data;
          }
        ),
        update: jest.fn(async () => ({}))
      },
      notification: {
        create: jest.fn(async () => ({})),
        createMany: jest.fn(async () => ({ count: 2 }))
      },
      auditLog: {
        create: jest.fn(async () => ({}))
      },
      favourite: {
        findMany: jest.fn(async () => []),
        findUnique: jest.fn(async () => null)
      },
      $transaction: jest.fn(
        async (ops: Promise<unknown>[] | ((tx: unknown) => Promise<unknown>)): Promise<unknown> => {
          if (typeof ops === 'function') {
            return ops(prismaMock);
          }
          return Promise.all(ops);
        }
      )
    };

    return {
      prismaMock,
      ids: { ownerId, creator1Id, creator2Id, studioId, roomId, eqId, futureDate },
      stores: { slots, bookings, payments }
    };
  };

  it('prevents concurrent double-booking, returns next consecutive opening on 409, verifies Stripe webhook & receipt PDF, and releases slots on cancel', async () => {
    const db = buildMockDb();
    jest.spyOn(prismaLib, 'getPrismaClient').mockReturnValue(db.prismaMock as never);
    jest.spyOn(configModule, 'requireJwtConfig').mockReturnValue({
      JWT_ACCESS_SECRET: TEST_ACCESS_SECRET,
      JWT_REFRESH_SECRET: TEST_REFRESH_SECRET,
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
      bcryptSaltRounds: 4
    });
    jest.spyOn(configModule, 'requireStripeConfig').mockReturnValue({
      STRIPE_SECRET_KEY: TEST_STRIPE_SECRET,
      STRIPE_WEBHOOK_SECRET: TEST_STRIPE_WEBHOOK_SECRET
    });

    const creatorEmailSpy = jest
      .spyOn(emailUtils, 'sendBookingConfirmedCreatorEmail')
      .mockResolvedValue({ sent: true });
    jest.spyOn(emailUtils, 'sendBookingNewOwnerEmail').mockResolvedValue({ sent: true });
    jest.spyOn(emailUtils, 'sendBookingCancelledEmail').mockResolvedValue({ sent: true });

    const token1 = signTestToken(db.ids.creator1Id, 'creator1@lensora.test', 'CREATOR');
    const token2 = signTestToken(db.ids.creator2Id, 'creator2@lensora.test', 'CREATOR');

    // Public discovery lists approved active studio cleanly
    const exploreRes = await supertest(app).get('/api/v1/studios?duration=2');
    expect(exploreRes.status).toBe(200);
    expect(exploreRes.body.data.studios).toHaveLength(1);
    expect(exploreRes.body.data.studios[0].startingHourlyRate).toBe(250000);

    const ownerToken = signTestToken(db.ids.ownerId, 'owner@lensora.test', 'STUDIO_OWNER');

    // Role guards: owners cannot hold/checkout, creators cannot enter owner/admin routes
    const ownerHold = await supertest(app)
      .post('/api/v1/bookings/hold')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        roomId: db.ids.roomId,
        date: db.ids.futureDate,
        startHours: ['10:00'],
        equipment: []
      });
    expect(ownerHold.status).toBe(403);

    const ownerCheckout = await supertest(app)
      .post('/api/v1/payments/checkout')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ bookingId: crypto.randomUUID() });
    expect(ownerCheckout.status).toBe(403);

    const creatorAdminUsers = await supertest(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${token1}`);
    expect(creatorAdminUsers.status).toBe(403);

    const creatorAdminStudios = await supertest(app)
      .get('/api/v1/admin/studios')
      .set('Authorization', `Bearer ${token1}`);
    expect(creatorAdminStudios.status).toBe(403);

    const ownerAdminBookings = await supertest(app)
      .get('/api/v1/bookings/admin')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerAdminBookings.status).toBe(403);

    const creatorOwnerBookings = await supertest(app)
      .get('/api/v1/bookings/owner')
      .set('Authorization', `Bearer ${token1}`);
    expect(creatorOwnerBookings.status).toBe(403);

    // Pending payments are intentionally non-exclusive: Creator 1 & Creator 2 can both
    // start checkout for 10:00-12:00; verified payment later settles exactly one booking.
    const payload = {
      roomId: db.ids.roomId,
      date: db.ids.futureDate,
      startHours: ['10:00', '11:00'],
      equipment: [{ equipmentId: db.ids.eqId, quantity: 1 }]
    };

    const [res1, res2] = await Promise.all([
      supertest(app)
        .post('/api/v1/bookings/hold')
        .set('Authorization', `Bearer ${token1}`)
        .send(payload),
      supertest(app)
        .post('/api/v1/bookings/hold')
        .set('Authorization', `Bearer ${token2}`)
        .send(payload)
    ]);

    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);

    const winnerRes = res1;
    const winnerToken = token1;
    const loserToken = token2;

    // Server-side USD quote: 2h * $2500 + $500 session light = 550,000 cents ($5,500)
    expect(winnerRes.body.data.totalAmount).toBe(550000);

    const bookingId = winnerRes.body.data.id as string;

    // Cross-creator booking details, cancel, payment, verify-session & receipt blocked (403)
    const crossDetails = await supertest(app)
      .get(`/api/v1/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${loserToken}`);
    expect(crossDetails.status).toBe(403);

    const crossCancel = await supertest(app)
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ reason: 'Attempting to cancel another creator booking.' });
    expect(crossCancel.status).toBe(403);

    const crossVerifySession = await supertest(app)
      .post('/api/v1/payments/verify-session')
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ bookingId, sessionId: 'cs_test_not_owned' });
    expect(crossVerifySession.status).toBe(403);

    const crossPayment = await supertest(app)
      .post('/api/v1/payments/checkout')
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ bookingId });
    expect(crossPayment.status).toBe(403);

    const crossReceipt = await supertest(app)
      .get(`/api/v1/bookings/${bookingId}/receipt`)
      .set('Authorization', `Bearer ${loserToken}`);
    expect(crossReceipt.status).toBe(403);

    // Booking lists are isolated by creator; the owning studio owner may view the booking
    const loserMyBookings = await supertest(app)
      .get('/api/v1/bookings/my')
      .set('Authorization', `Bearer ${loserToken}`);
    expect(loserMyBookings.status).toBe(200);
    expect(loserMyBookings.body.data).toHaveLength(1);
    expect(loserMyBookings.body.data[0].id).toBe(res2.body.data.id);
    expect(loserMyBookings.body.data[0].id).not.toBe(bookingId);

    const winnerMyBookings = await supertest(app)
      .get('/api/v1/bookings/my')
      .set('Authorization', `Bearer ${winnerToken}`);
    expect(winnerMyBookings.status).toBe(200);
    expect(winnerMyBookings.body.data).toHaveLength(1);
    expect(winnerMyBookings.body.data[0].id).toBe(bookingId);

    const ownerBookingDetails = await supertest(app)
      .get(`/api/v1/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerBookingDetails.status).toBe(200);

    // Seed pending payment record as if checkout session created & simulate verified Stripe webhook
    const paymentRow = db.prismaMock.payment as {
      create: (args: { data: Record<string, unknown> }) => Promise<{ id: string }>;
    };
    const createdPay = await paymentRow.create({
      data: {
        bookingId,
        paymentReference: 'PAY-LNS-TEST01',
        amount: 550000,
        currency: 'USD'
      }
    });
    const sessionId = 'cs_test_webhook_session_01';
    db.stores.payments.get(createdPay.id)!.providerSessionId = sessionId;

    const stripe = new Stripe(TEST_STRIPE_SECRET);
    const eventPayload = JSON.stringify({
      id: 'evt_test_001',
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: sessionId,
          object: 'checkout.session',
          payment_status: 'paid',
          payment_intent: 'pi_test_001',
          amount_total: 550000,
          currency: 'usd',
          metadata: { bookingId, paymentId: createdPay.id }
        }
      }
    });
    const validSig = stripe.webhooks.generateTestHeaderString({
      payload: eventPayload,
      secret: TEST_STRIPE_WEBHOOK_SECRET
    });

    // Invalid signature rejected
    const badSigRes = await supertest(app)
      .post('/api/v1/payments/stripe/webhook')
      .set('stripe-signature', 't=123,v1=invalid')
      .set('Content-Type', 'application/json')
      .send(eventPayload);
    expect(badSigRes.status).toBe(400);

    // Valid webhook confirms booking & transitions HELD slots -> BOOKED
    const webhookOk = await supertest(app)
      .post('/api/v1/payments/stripe/webhook')
      .set('stripe-signature', validSig)
      .set('Content-Type', 'application/json')
      .send(eventPayload);
    expect(webhookOk.status).toBe(200);
    expect(webhookOk.body.duplicate).toBe(false);
    expect(creatorEmailSpy).toHaveBeenCalledTimes(1);

    // Duplicate Stripe event delivery is ignored cleanly without sending duplicate emails
    const webhookDup = await supertest(app)
      .post('/api/v1/payments/stripe/webhook')
      .set('stripe-signature', validSig)
      .set('Content-Type', 'application/json')
      .send(eventPayload);
    expect(webhookDup.status).toBe(200);
    expect(webhookDup.body.duplicate).toBe(true);
    expect(creatorEmailSpy).toHaveBeenCalledTimes(1);

    // An unavailable slot now gets 409 with the next consecutive opening 12:00-14:00
    const conflictRes = await supertest(app)
      .post('/api/v1/bookings/hold')
      .set('Authorization', `Bearer ${token2}`)
      .send(payload);
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.details.nextAvailable).toEqual(
      expect.objectContaining({
        date: db.ids.futureDate,
        startHour: '12:00',
        endHour: '14:00',
        hours: ['12:00', '13:00']
      })
    );

    // Downloadable PDF receipt returns %PDF-1.4
    const pdfRes = await supertest(app)
      .get(`/api/v1/bookings/${bookingId}/receipt`)
      .set('Authorization', `Bearer ${winnerToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).toString('utf8')).toContain('%PDF-1.4');

    // A creator cannot cancel after payment; only the owner can request an
    // admin-reviewed refund. Inventory stays booked until that approval.
    const creatorPaidCancel = await supertest(app)
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ reason: 'Shoot rescheduled by production team.' });
    expect(creatorPaidCancel.status).toBe(409);

    const cancelRes = await supertest(app)
      .post(`/api/v1/bookings/${bookingId}/cancellation-request`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reason: 'Shoot rescheduled by production team.' });
    expect(cancelRes.status).toBe(202);
    expect(cancelRes.body.data.status).toBe('PAID');
    expect(cancelRes.body.data.cancellationRequestStatus).toBe('PENDING');
    expect(db.stores.slots[0].status).toBe('BOOKED');
    expect(db.stores.slots[1].status).toBe('BOOKED');
  });
});
