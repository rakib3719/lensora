import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HOUR_REGEX = /^([01]\d|2[0-3]):00$/;

export const createBookingHoldSchema = z.object({
  body: z
    .object({
      roomId: z.string().uuid('Invalid room ID.'),
      date: z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.'),
      startHours: z
        .array(z.string().regex(HOUR_REGEX, 'Hours must be HH:00 format.'))
        .min(1, 'Select at least 1 consecutive hour.')
        .max(12, 'Maximum 12 consecutive hours per booking.')
        .transform((list) => Array.from(new Set(list)).sort()),
      equipment: z
        .array(
          z.object({
            equipmentId: z.string().uuid('Invalid equipment ID.'),
            quantity: z.coerce.number().int().min(1).max(50).default(1)
          })
        )
        .max(30)
        .default([])
    })
    .strict()
    .refine(
      (data) => {
        const hours = data.startHours.map((h) => Number(h.slice(0, 2)));
        for (let i = 1; i < hours.length; i += 1) {
          if (hours[i] !== hours[i - 1] + 1) {
            return false;
          }
        }
        return true;
      },
      {
        message: 'Selected hourly slots must be consecutive.',
        path: ['startHours']
      }
    )
});

export const listBookingsQuerySchema = z.object({
  query: z.object({
    status: z.enum(['PENDING', 'PAID', 'APPROVED', 'COMPLETED', 'CANCELLED', 'EXPIRED']).optional(),
    searchTerm: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
  })
});

export const bookingIdParamSchema = z.object({
  params: z.object({
    bookingId: z.string().uuid('Invalid booking ID.')
  })
});

export const cancelBookingSchema = z.object({
  params: z.object({
    bookingId: z.string().uuid('Invalid booking ID.')
  }),
  body: z
    .object({
      reason: z.string().trim().min(3, 'Please provide a cancellation reason.').max(300)
    })
    .strict()
});

export const ownerBookingStatusSchema = z.object({
  params: z.object({
    bookingId: z.string().uuid('Invalid booking ID.')
  }),
  body: z
    .object({
      action: z.enum(['APPROVE', 'COMPLETE'])
    })
    .strict()
});

export const reviewCancellationSchema = z.object({
  params: z.object({
    bookingId: z.string().uuid('Invalid booking ID.')
  }),
  body: z
    .object({
      action: z.enum(['APPROVE', 'REJECT']),
      note: z.string().trim().min(3).max(300).optional()
    })
    .strict()
});

export type CreateBookingHoldInput = z.infer<typeof createBookingHoldSchema>['body'];
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>['query'];
export type CancelBookingInput = z.infer<typeof cancelBookingSchema>['body'];
export type OwnerBookingStatusInput = z.infer<typeof ownerBookingStatusSchema>['body'];
export type ReviewCancellationInput = z.infer<typeof reviewCancellationSchema>['body'];
