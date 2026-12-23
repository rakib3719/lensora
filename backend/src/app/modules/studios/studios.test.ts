import crypto from 'node:crypto';

import supertest from 'supertest';

import app from '../../../app';
import * as prismaLib from '../../../lib/prisma';
import * as configModule from '../../config';
import {
  formatUtcToDhakaDate,
  formatUtcToDhakaTime,
  generateHourlySlotsFromSchedule,
  getDayOfWeekFromDateStr
} from '../../utils/dhakaTime';
import { signAccessToken } from '../../utils/jwt';
import { r2Storage } from '../../utils/r2Storage';

const TEST_ACCESS_SECRET = 'test-access-secret-key-min-32-chars-0001';
const TEST_REFRESH_SECRET = 'test-refresh-secret-key-min-32-chars-0002';

const signTestToken = (userId: string, email: string, role: 'CREATOR' | 'STUDIO_OWNER' | 'ADMIN') =>
  signAccessToken({ sub: userId, email, role }, TEST_ACCESS_SECRET, '15m');

describe('Dhaka Hourly Slot Generator & Studio/Room CRUD + Admin Room Blocking', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('generates Asia/Dhaka hourly UTC slots skipping off-days and marking unavailable hours BLOCKED', () => {
    // 2026-12-23 in Asia/Dhaka is Wednesday (dayOfWeek = 3); Friday = 5
    const fixedNow = new Date('2026-12-23T04:00:00.000Z'); // 10:00 AM Dhaka
    const slots = generateHourlySlotsFromSchedule({
      openDays: [0, 1, 2, 3, 4, 6], // Friday (5) off!
      startTime: '10:00',
      endTime: '14:00', // 4 slots per open day: 10, 11, 12, 13
      recurringUnavailableHours: ['12:00'],
      blockedDateSlots: [{ date: '2026-12-23', hours: ['13:00'] }],
      horizonDays: 7,
      now: fixedNow
    });

    // 6 open days * 4 hours = 24 slots (Friday completely skipped)
    expect(slots).toHaveLength(24);
    for (const slot of slots) {
      const dhakaDate = formatUtcToDhakaDate(slot.startTime);
      expect(getDayOfWeekFromDateStr(dhakaDate)).not.toBe(5);

      const hour = formatUtcToDhakaTime(slot.startTime);
      if (hour === '12:00' || (dhakaDate === '2026-12-23' && hour === '13:00')) {
        expect(slot.status).toBe('BLOCKED');
      } else {
        expect(slot.status).toBe('AVAILABLE');
      }
    }
  });

  it('enforces approved owner studio/room CRUD, ownership isolation, admin room blocking, and prevents owner bypass', async () => {
    const ownerAId = crypto.randomUUID();
    const ownerBId = crypto.randomUUID();
    const pendingOwnerId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const categoryId = crypto.randomUUID();

    const users = new Map<
      string,
      {
        id: string;
        email: string;
        fullName: string;
        role: 'CREATOR' | 'STUDIO_OWNER' | 'ADMIN';
        status: 'ACTIVE' | 'BLOCKED';
        emailVerifiedAt: Date | null;
        ownerVerification: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
      }
    >([
      [
        ownerAId,
        {
          id: ownerAId,
          email: 'ownera@lensora.test',
          fullName: 'Owner A',
          role: 'STUDIO_OWNER',
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          ownerVerification: 'APPROVED'
        }
      ],
      [
        ownerBId,
        {
          id: ownerBId,
          email: 'ownerb@lensora.test',
          fullName: 'Owner B',
          role: 'STUDIO_OWNER',
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          ownerVerification: 'APPROVED'
        }
      ],
      [
        pendingOwnerId,
        {
          id: pendingOwnerId,
          email: 'pending@lensora.test',
          fullName: 'Pending Owner',
          role: 'STUDIO_OWNER',
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          ownerVerification: 'PENDING'
        }
      ],
      [
        adminId,
        {
          id: adminId,
          email: 'admin@gmail.com',
          fullName: 'System Admin',
          role: 'ADMIN',
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          ownerVerification: null
        }
      ]
    ]);

    type RoomRec = {
      id: string;
      studioId: string;
      name: string;
      description: string | null;
      capacity: number;
      hourlyRate: number;
      currency: string;
      isActive: boolean;
      isBlockedByAdmin: boolean;
      adminBlockReason: string | null;
      blockedAt: Date | null;
      availabilityRules: {
        id: string;
        dayOfWeek: number;
        startTime: string;
        endTime: string;
        isActive: boolean;
      }[];
      _count: { slots: number; bookings: number };
    };

    type StudioRec = {
      id: string;
      ownerId: string;
      categoryId: string;
      name: string;
      slug: string;
      description: string;
      address: string;
      city: string;
      area: string;
      coverImage: string | null;
      status: string;
      isActive: boolean;
      rejectionReason: string | null;
      deletedAt: Date | null;
      images: { id: string; imageUrl: string; storageKey: string; sortOrder: number }[];
      rooms: RoomRec[];
    };

    const studios = new Map<string, StudioRec>();
    const rooms = new Map<string, RoomRec>();
    const slots = new Map<
      string,
      {
        id: string;
        roomId: string;
        startTime: Date;
        endTime: Date;
        status: string;
        heldUntil?: Date | null;
        bookingSlotsCount?: number;
      }
    >();
    const equipmentStore = new Map<
      string,
      {
        id: string;
        studioId: string;
        name: string;
        description: string | null;
        price: number;
        pricingType: string;
        availableQuantity: number;
        isActive: boolean;
      }
    >();
    const auditLogs: unknown[] = [];

    const prismaMock = {
      user: {
        findUnique: jest.fn(
          async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null
        )
      },
      studioOwnerProfile: {
        findUnique: jest.fn(async ({ where }: { where: { userId: string } }) => {
          const u = users.get(where.userId);
          return u?.ownerVerification ? { verificationStatus: u.ownerVerification } : null;
        })
      },
      category: {
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
          where.id === categoryId
            ? { id: categoryId, name: 'Photography Studio', isActive: true }
            : null
        ),
        findMany: jest.fn(async () => [
          {
            id: categoryId,
            name: 'Photography Studio',
            slug: 'photography-studio',
            description: 'Photo studio'
          }
        ])
      },
      studio: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const studioId = crypto.randomUUID();
          const roomCreate = (data.rooms as { create: Record<string, unknown> }).create;
          const roomId = crypto.randomUUID();
          const slotNested = roomCreate.slots as
            | {
                create?: { startTime: Date; endTime: Date; status: string }[];
                createMany?: { data: { startTime: Date; endTime: Date; status: string }[] };
              }
            | undefined;
          const slotCreates = slotNested?.createMany?.data ?? slotNested?.create ?? [];
          for (const sc of slotCreates) {
            const slotId = crypto.randomUUID();
            slots.set(slotId, { id: slotId, roomId, ...sc });
          }

          const ruleNested = roomCreate.availabilityRules as
            | {
                create?: {
                  dayOfWeek: number;
                  startTime: string;
                  endTime: string;
                  isActive: boolean;
                }[];
                createMany?: {
                  data: {
                    dayOfWeek: number;
                    startTime: string;
                    endTime: string;
                    isActive: boolean;
                  }[];
                };
              }
            | undefined;
          const ruleCreates = ruleNested?.createMany?.data ?? ruleNested?.create ?? [];

          const room: RoomRec = {
            id: roomId,
            studioId,
            name: String(roomCreate.name),
            description: (roomCreate.description as string | null) ?? null,
            capacity: Number(roomCreate.capacity),
            hourlyRate: Number(roomCreate.hourlyRate),
            currency: String(roomCreate.currency),
            isActive: Boolean(roomCreate.isActive),
            isBlockedByAdmin: false,
            adminBlockReason: null,
            blockedAt: null,
            availabilityRules: ruleCreates.map((r) => ({ id: crypto.randomUUID(), ...r })),
            _count: { slots: slotCreates.length, bookings: 0 }
          };
          rooms.set(roomId, room);

          const imgNested = data.images as
            | {
                create?: { imageUrl: string; storageKey: string; sortOrder: number }[];
                createMany?: {
                  data: { imageUrl: string; storageKey: string; sortOrder: number }[];
                };
              }
            | undefined;
          const imgCreates = imgNested?.createMany?.data ?? imgNested?.create ?? [];

          const studio: StudioRec = {
            id: studioId,
            ownerId: String(data.ownerId),
            categoryId: String(data.categoryId),
            name: String(data.name),
            slug: String(data.slug),
            description: String(data.description),
            address: String(data.address),
            city: String(data.city),
            area: String(data.area),
            coverImage: (data.coverImage as string | null) ?? null,
            status: String(data.status),
            isActive: true,
            rejectionReason: null,
            deletedAt: null,
            images: imgCreates.map((img) => ({ id: crypto.randomUUID(), ...img })),
            rooms: [room]
          };
          studios.set(studioId, studio);
          return studio;
        }),
        findUnique: jest.fn(
          async ({ where }: { where: { id: string } }) => studios.get(where.id) ?? null
        ),
        update: jest.fn(
          async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const existing = studios.get(where.id);
            if (!existing) throw new Error('Studio not found');
            const updated: StudioRec = {
              ...existing,
              ...(data.status !== undefined ? { status: String(data.status) } : {}),
              ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
              ...(data.rejectionReason !== undefined
                ? { rejectionReason: data.rejectionReason as string | null }
                : {})
            };
            studios.set(where.id, updated);
            return updated;
          }
        )
      },
      studioRoom: {
        findUnique: jest.fn(
          async ({ where }: { where: { id: string } }) => rooms.get(where.id) ?? null
        ),
        findFirst: jest.fn(async ({ where }: { where: { id: string; studioId: string } }) => {
          const r = rooms.get(where.id);
          return r && r.studioId === where.studioId ? r : null;
        }),
        update: jest.fn(
          async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const existing = rooms.get(where.id);
            if (!existing) throw new Error('Room not found');
            const updated: RoomRec = {
              ...existing,
              ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
              ...(data.isBlockedByAdmin !== undefined
                ? { isBlockedByAdmin: Boolean(data.isBlockedByAdmin) }
                : {}),
              ...(data.adminBlockReason !== undefined
                ? { adminBlockReason: data.adminBlockReason as string | null }
                : {}),
              ...(data.blockedAt !== undefined ? { blockedAt: data.blockedAt as Date | null } : {})
            };
            rooms.set(where.id, updated);
            return updated;
          }
        )
      },
      slot: {
        findMany: jest.fn(
          async ({
            where
          }: {
            where: {
              roomId: string;
              id?: { in: string[] };
              startTime?: { lt?: Date };
              endTime?: { gt?: Date };
            };
          }) => {
            return Array.from(slots.values())
              .filter((s) => {
                if (s.roomId !== where.roomId) return false;
                if (where.id?.in && !where.id.in.includes(s.id)) return false;
                if (where.startTime?.lt && !(s.startTime < where.startTime.lt)) return false;
                if (where.endTime?.gt && !(s.endTime > where.endTime.gt)) return false;
                return true;
              })
              .map((s) => ({
                ...s,
                _count: { bookingSlots: s.bookingSlotsCount ?? 0 }
              }));
          }
        ),
        createMany: jest.fn(
          async ({
            data
          }: {
            data: { roomId: string; startTime: Date; endTime: Date; status: string }[];
          }) => {
            for (const item of data) {
              const id = crypto.randomUUID();
              slots.set(id, { id, ...item });
            }
            return { count: data.length };
          }
        ),
        update: jest.fn(
          async ({ where, data }: { where: { id: string }; data: { status: string } }) => {
            const s = slots.get(where.id)!;
            const updated = { ...s, status: data.status };
            slots.set(where.id, updated);
            return updated;
          }
        ),
        deleteMany: jest.fn(
          async ({ where }: { where: { id?: { in: string[] }; roomId: string } }) => {
            let count = 0;
            for (const [id, s] of slots.entries()) {
              if (s.roomId === where.roomId && (!where.id?.in || where.id.in.includes(id))) {
                slots.delete(id);
                count += 1;
              }
            }
            return { count };
          }
        )
      },
      equipment: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const item = {
            id: crypto.randomUUID(),
            studioId: String(data.studioId),
            name: String(data.name),
            description: (data.description as string | null) ?? null,
            price: Number(data.price),
            pricingType: String(data.pricingType),
            availableQuantity: Number(data.availableQuantity),
            isActive: Boolean(data.isActive)
          };
          equipmentStore.set(item.id, item);
          return item;
        }),
        findFirst: jest.fn(async ({ where }: { where: { id: string; studioId: string } }) => {
          const eq = equipmentStore.get(where.id);
          return eq && eq.studioId === where.studioId
            ? { ...eq, _count: { bookingEquipments: 0 } }
            : null;
        }),
        update: jest.fn(
          async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const eq = equipmentStore.get(where.id)!;
            const updated = { ...eq, ...data };
            equipmentStore.set(where.id, updated);
            return updated;
          }
        ),
        delete: jest.fn(async ({ where }: { where: { id: string } }) => {
          equipmentStore.delete(where.id);
          return { id: where.id };
        })
      },
      facility: {
        findMany: jest.fn(async () => [
          { id: '11111111-1111-4111-8111-111111111111', name: 'High-Speed Wi-Fi', icon: 'wifi' }
        ])
      },
      auditLog: {
        create: jest.fn(async ({ data }: { data: unknown }) => {
          auditLogs.push(data);
          return data;
        })
      },
      $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops))
    };

    jest.spyOn(prismaLib, 'getPrismaClient').mockReturnValue(prismaMock as never);
    jest.spyOn(configModule, 'requireJwtConfig').mockReturnValue({
      JWT_ACCESS_SECRET: TEST_ACCESS_SECRET,
      JWT_REFRESH_SECRET: TEST_REFRESH_SECRET,
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
      bcryptSaltRounds: 4
    });
    jest.spyOn(r2Storage, 'deleteObjectFromR2').mockResolvedValue(undefined);

    const ownerAToken = signTestToken(ownerAId, 'ownera@lensora.test', 'STUDIO_OWNER');
    const ownerBToken = signTestToken(ownerBId, 'ownerb@lensora.test', 'STUDIO_OWNER');
    const pendingToken = signTestToken(pendingOwnerId, 'pending@lensora.test', 'STUDIO_OWNER');
    const adminToken = signTestToken(adminId, 'admin@gmail.com', 'ADMIN');

    // 1. Public categories endpoint returns seeded categories
    const catRes = await supertest(app).get('/api/v1/categories');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data).toHaveLength(1);

    // 2. Pending (unapproved) owner cannot create a studio (403)
    const pendingCreate = await supertest(app)
      .post('/api/v1/owner/studios')
      .set('Authorization', `Bearer ${pendingToken}`)
      .send({});
    expect(pendingCreate.status).toBe(403);

    // 3. Approved Owner A creates studio + room + Friday off + 13:00 blocked
    const createRes = await supertest(app)
      .post('/api/v1/owner/studios')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Daylight Loft Banani',
        categoryId,
        description: 'Bright cyclorama photography studio with north-facing windows in Banani.',
        address: 'House 42, Road 11, Banani',
        city: 'Dhaka',
        area: 'Banani',
        status: 'PENDING',
        images: [
          {
            imageUrl: 'https://pub.lensora.test/uploads/ownera/cover.jpg',
            storageKey: 'uploads/ownera/cover.jpg',
            sortOrder: 0
          }
        ],
        room: {
          name: 'Main Cyclorama Hall',
          description: '6m x 8m seamless white wall with Godox strobes.',
          capacity: 12,
          hourlyRate: 250000,
          currency: 'USD',
          isActive: true,
          schedule: {
            allDaysOpen: false,
            offDays: [5],
            startTime: '10:00',
            endTime: '16:00',
            recurringUnavailableHours: ['13:00'],
            blockedDateSlots: [],
            horizonDays: 7
          }
        }
      });

    expect(createRes.status).toBe(201);
    const studioId = createRes.body.data.id as string;
    const roomId = createRes.body.data.rooms[0].id as string;
    expect(createRes.body.data.rooms[0]._count.slots).toBe(0);

    // 4. Owner B cannot edit Owner A's studio or room (403)
    const crossEdit = await supertest(app)
      .patch(`/api/v1/owner/studios/${studioId}/rooms/${roomId}`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ isActive: false });
    expect(crossEdit.status).toBe(403);

    // 5. Owner A can block a specific slot
    const firstSlot = {
      id: crypto.randomUUID(),
      roomId,
      startTime: new Date('2027-01-14T10:00:00.000+06:00'),
      endTime: new Date('2027-01-14T11:00:00.000+06:00'),
      status: 'AVAILABLE',
      heldUntil: null,
      currentBookingId: null
    };
    slots.set(firstSlot.id, firstSlot);
    const blockSlotRes = await supertest(app)
      .patch(`/api/v1/owner/studios/${studioId}/rooms/${roomId}/slots`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ updates: [{ slotId: firstSlot.id, status: 'BLOCKED' }] });
    expect(blockSlotRes.status).toBe(200);
    expect(slots.get(firstSlot.id)?.status).toBe('BLOCKED');

    // 6. Admin blocks specific room with reason -> Owner A cannot bypass by setting isActive: true
    const blockWithoutReason = await supertest(app)
      .patch(`/api/v1/admin/studios/rooms/${roomId}/block`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isBlocked: true });
    expect(blockWithoutReason.status).toBe(400);

    const adminBlockRes = await supertest(app)
      .patch(`/api/v1/admin/studios/rooms/${roomId}/block`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isBlocked: true, reason: 'Safety inspection pending for lighting rig.' });
    expect(adminBlockRes.status).toBe(200);
    expect(adminBlockRes.body.data.isBlockedByAdmin).toBe(true);

    const ownerBypassAttempt = await supertest(app)
      .patch(`/api/v1/owner/studios/${studioId}/rooms/${roomId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ isActive: true });
    expect(ownerBypassAttempt.status).toBe(403);
    expect(auditLogs.length).toBe(1);

    // 7. Admin unblocks room -> Owner A can create future slots, rejects past slots & duplicates, deletes eligible slots
    await supertest(app)
      .patch(`/api/v1/admin/studios/rooms/${roomId}/block`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isBlocked: false });

    const pastCreate = await supertest(app)
      .post(`/api/v1/owner/studios/${studioId}/rooms/${roomId}/slots`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ date: '2020-01-01', hours: ['10:00'], status: 'AVAILABLE' });
    expect(pastCreate.status).toBe(400);

    const futureDate = '2027-01-15';
    const addSlotsRes = await supertest(app)
      .post(`/api/v1/owner/studios/${studioId}/rooms/${roomId}/slots`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ date: futureDate, hours: ['18:00', '19:00'], status: 'AVAILABLE' });
    expect(addSlotsRes.status).toBe(201);
    expect(addSlotsRes.body.data.createdCount).toBe(2);

    // Duplicate hour rejected with 409
    const dupSlotRes = await supertest(app)
      .post(`/api/v1/owner/studios/${studioId}/rooms/${roomId}/slots`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ date: futureDate, hours: ['18:00'], status: 'AVAILABLE' });
    expect(dupSlotRes.status).toBe(409);

    // Booked slot cannot be deleted; eligible slot can be deleted
    const addedSlots = Array.from(slots.values()).filter((s) =>
      s.startTime.toISOString().startsWith(futureDate)
    );
    expect(addedSlots.length).toBe(2);
    slots.set(addedSlots[0].id, { ...addedSlots[0], status: 'BOOKED' });

    const deleteBookedRes = await supertest(app)
      .delete(`/api/v1/owner/studios/${studioId}/rooms/${roomId}/slots`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ slotIds: [addedSlots[0].id] });
    expect(deleteBookedRes.status).toBe(409);

    const deleteEligibleRes = await supertest(app)
      .delete(`/api/v1/owner/studios/${studioId}/rooms/${roomId}/slots`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ slotIds: [addedSlots[1].id] });
    expect(deleteEligibleRes.status).toBe(200);

    // 8. Equipment CRUD & ownership check
    const eqRes = await supertest(app)
      .post(`/api/v1/owner/studios/${studioId}/equipment`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Godox AD600 Pro',
        price: 50000,
        pricingType: 'PER_SESSION',
        availableQuantity: 2
      });
    expect(eqRes.status).toBe(201);
    const equipmentId = eqRes.body.data.id as string;

    const eqCrossOwner = await supertest(app)
      .patch(`/api/v1/owner/studios/${studioId}/equipment/${equipmentId}`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ price: 60000 });
    expect(eqCrossOwner.status).toBe(403);

    const eqDeleteRes = await supertest(app)
      .delete(`/api/v1/owner/studios/${studioId}/equipment/${equipmentId}`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(eqDeleteRes.status).toBe(200);
  });
});
