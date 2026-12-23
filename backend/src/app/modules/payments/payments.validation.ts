import { z } from 'zod';

export const createCheckoutSchema = z.object({
  body: z
    .object({
      bookingId: z.string().uuid('Invalid booking ID.')
    })
    .strict()
});

export const verifyCheckoutSessionSchema = z.object({
  body: z
    .object({
      bookingId: z.string().uuid('Invalid booking ID.'),
      sessionId: z.string().trim().min(5, 'Invalid Stripe checkout session ID.')
    })
    .strict()
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>['body'];
export type VerifyCheckoutSessionInput = z.infer<typeof verifyCheckoutSessionSchema>['body'];

export const paymentHistorySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: z
      .enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED'])
      .optional()
  })
});
