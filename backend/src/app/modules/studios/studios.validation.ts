import { z } from 'zod';

import { DEFAULT_STUDIO_CATEGORIES } from '../../constants';

const HOUR_REGEX = /^([01]\d|2[0-3]):00$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const STATIC_CATEGORY_SLUGS = DEFAULT_STUDIO_CATEGORIES.map((c) => c.slug) as [string, ...string[]];

const hourStringSchema = z
  .string()
  .regex(HOUR_REGEX, 'Time must be on the hour in HH:00 format (e.g. 09:00).');

const studioImageItemSchema = z.object({
  imageUrl: z.string().url('Invalid image URL.'),
  storageKey: z.string().trim().min(3, 'Storage key is required.').max(512),
  sortOrder: z.number().int().min(0).max(50).optional()
});

export const equipmentItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Equipment name must be at least 2 characters.')
    .max(120, 'Equipment name must be at most 120 characters.'),
  description: z.string().trim().max(500).optional(),
  price: z.coerce
    .number()
    .int('Equipment price must be an integer in minor units (paisa).')
    .min(0, 'Equipment price cannot be negative.')
    .max(100000000),
  pricingType: z.enum(['PER_HOUR', 'PER_SESSION']),
  availableQuantity: z.coerce
    .number()
    .int()
    .min(1, 'Quantity must be at least 1.')
    .max(100)
    .default(1),
  isActive: z.boolean().default(true)
});

const blockedDateSlotSchema = z.object({
  date: z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.'),
  hours: z.array(hourStringSchema).min(1).max(24)
});

export const roomScheduleSchema = z
  .object({
    allDaysOpen: z.boolean().default(true),
    offDays: z.array(z.number().int().min(0).max(6)).max(6).default([]),
    startTime: hourStringSchema.default('09:00'),
    endTime: hourStringSchema.default('22:00'),
    recurringUnavailableHours: z.array(hourStringSchema).max(24).default([]),
    blockedDateSlots: z.array(blockedDateSlotSchema).max(30).default([]),
    blockedDates: z
      .array(z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.'))
      .max(60)
      .default([]),
    horizonDays: z.number().int().min(1).max(30).default(14)
  })
  .refine((data) => Number(data.endTime.slice(0, 2)) > Number(data.startTime.slice(0, 2)), {
    message: 'Closing time must be later than opening time.',
    path: ['endTime']
  })
  .refine((data) => data.allDaysOpen || data.offDays.length < 7, {
    message: 'Studio room must remain open on at least one day of the week.',
    path: ['offDays']
  });

const roomInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Room name must be at least 2 characters.')
    .max(120, 'Room name must be at most 120 characters.'),
  description: z.string().trim().max(1000).optional(),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1.').max(200),
  hourlyRate: z.coerce
    .number()
    .int('Hourly rate must be an integer in minor units (paisa).')
    .min(100, 'Hourly rate must be at least 1 BDT (100 paisa).')
    .max(100000000),
  currency: z.string().trim().length(3).default('BDT'),
  isActive: z.boolean().default(true),
  schedule: roomScheduleSchema
});

export const createOwnerStudioSchema = z.object({
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Studio name must be at least 2 characters.')
        .max(120, 'Studio name must be at most 120 characters.'),
      categoryId: z.string().uuid('Please select a valid studio category.').optional(),
      categorySlug: z.enum(STATIC_CATEGORY_SLUGS).optional(),
      description: z
        .string()
        .trim()
        .min(10, 'Description must be at least 10 characters.')
        .max(2500),
      address: z.string().trim().min(4, 'Street address is required.').max(240),
      city: z.string().trim().min(2).max(60).default('Dhaka'),
      area: z.string().trim().min(2, 'Dhaka area is required.').max(80),
      status: z.enum(['DRAFT', 'PENDING']).default('PENDING'),
      coverImage: z.string().url('Invalid cover image URL.').nullable().optional(),
      images: z.array(studioImageItemSchema).max(10).default([]),
      facilityIds: z.array(z.string().uuid('Invalid facility ID.')).max(30).default([]),
      equipment: z.array(equipmentItemSchema).max(30).default([]),
      room: roomInputSchema
    })
    .strict()
    .refine((data) => Boolean(data.categoryId || data.categorySlug), {
      message: 'Please select a studio category.',
      path: ['categorySlug']
    })
});

export const updateOwnerStudioSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.')
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      categoryId: z.string().uuid().optional(),
      categorySlug: z.enum(STATIC_CATEGORY_SLUGS).optional(),
      description: z.string().trim().min(10).max(2500).optional(),
      address: z.string().trim().min(4).max(240).optional(),
      city: z.string().trim().min(2).max(60).optional(),
      area: z.string().trim().min(2).max(80).optional(),
      status: z.enum(['DRAFT', 'PENDING']).optional(),
      isActive: z.boolean().optional(),
      coverImage: z.string().url('Invalid cover image URL.').nullable().optional(),
      images: z.array(studioImageItemSchema).max(10).optional(),
      facilityIds: z.array(z.string().uuid('Invalid facility ID.')).max(30).optional()
    })
    .strict()
});

export const studioIdParamSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.')
  })
});

export const createRoomSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.')
  }),
  body: roomInputSchema.strict()
});

export const updateRoomSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    roomId: z.string().uuid('Invalid room ID.')
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      description: z.union([z.string().trim().max(1000), z.null()]).optional(),
      capacity: z.coerce.number().int().min(1).max(200).optional(),
      hourlyRate: z.coerce.number().int().min(100).max(100000000).optional(),
      isActive: z.boolean().optional(),
      schedule: roomScheduleSchema.optional()
    })
    .strict()
});

export const roomIdParamsSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    roomId: z.string().uuid('Invalid room ID.')
  })
});

export const getRoomSlotsSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    roomId: z.string().uuid('Invalid room ID.')
  }),
  query: z.object({
    date: z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.').optional(),
    days: z.coerce.number().int().min(1).max(30).default(14)
  })
});

export const updateRoomSlotsSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    roomId: z.string().uuid('Invalid room ID.')
  }),
  body: z
    .object({
      updates: z
        .array(
          z.object({
            slotId: z.string().uuid('Invalid slot ID.'),
            status: z.enum(['AVAILABLE', 'BLOCKED'])
          })
        )
        .min(1, 'Provide at least one slot update.')
        .max(100)
    })
    .strict()
});

export const toggleRoomDateBlockSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    roomId: z.string().uuid('Invalid room ID.')
  }),
  body: z
    .object({
      date: z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.'),
      blocked: z.boolean()
    })
    .strict()
});

export const createRoomSlotsSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    roomId: z.string().uuid('Invalid room ID.')
  }),
  body: z
    .object({
      date: z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.'),
      hours: z
        .array(hourStringSchema)
        .min(1, 'Select at least one hour.')
        .max(24)
        .transform((list) => Array.from(new Set(list)).sort()),
      status: z.enum(['AVAILABLE', 'BLOCKED']).default('AVAILABLE')
    })
    .strict()
});

export const deleteRoomSlotsSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    roomId: z.string().uuid('Invalid room ID.')
  }),
  body: z
    .object({
      slotIds: z
        .array(z.string().uuid('Invalid slot ID.'))
        .min(1, 'Select at least one slot to delete.')
        .max(100)
    })
    .strict()
});

export const createEquipmentSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.')
  }),
  body: equipmentItemSchema.strict()
});

export const updateEquipmentSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    equipmentId: z.string().uuid('Invalid equipment ID.')
  }),
  body: equipmentItemSchema
    .extend({
      description: z.union([z.string().trim().max(500), z.null()]).optional()
    })
    .partial()
    .strict()
});

export const equipmentIdParamsSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.'),
    equipmentId: z.string().uuid('Invalid equipment ID.')
  })
});

export const listOwnerStudiosSchema = z.object({
  query: z.object({
    searchTerm: z.string().trim().max(100).optional(),
    status: z.enum(['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
  })
});

export const listAdminStudiosSchema = z.object({
  query: z.object({
    searchTerm: z.string().trim().max(100).optional(),
    status: z.enum(['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']).optional(),
    categoryId: z.string().uuid().optional(),
    blockedRoomsOnly: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
  })
});

export const adminUpdateStudioStatusSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.')
  }),
  body: z
    .object({
      status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']),
      rejectionReason: z.string().trim().max(300).optional()
    })
    .strict()
    .refine(
      (data) =>
        data.status !== 'REJECTED' ||
        (typeof data.rejectionReason === 'string' && data.rejectionReason.trim().length >= 5),
      {
        message: 'A rejection reason of at least 5 characters is required when rejecting a studio.',
        path: ['rejectionReason']
      }
    )
});

export const adminBlockRoomSchema = z.object({
  params: z.object({
    roomId: z.string().uuid('Invalid room ID.')
  }),
  body: z
    .object({
      isBlocked: z.boolean(),
      reason: z.string().trim().max(300).optional()
    })
    .strict()
    .refine(
      (data) =>
        !data.isBlocked || (typeof data.reason === 'string' && data.reason.trim().length >= 5),
      {
        message: 'Please provide a reason (at least 5 characters) when blocking a room.',
        path: ['reason']
      }
    )
});

export type CreateOwnerStudioInput = z.infer<typeof createOwnerStudioSchema>['body'];
export type UpdateOwnerStudioInput = z.infer<typeof updateOwnerStudioSchema>['body'];
export type CreateRoomInput = z.infer<typeof createRoomSchema>['body'];
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>['body'];
export type CreateRoomSlotsInput = z.infer<typeof createRoomSlotsSchema>['body'];
export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>['body'];
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>['body'];
export type ListOwnerStudiosQuery = z.infer<typeof listOwnerStudiosSchema>['query'];
export type ListAdminStudiosQuery = z.infer<typeof listAdminStudiosSchema>['query'];
