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
