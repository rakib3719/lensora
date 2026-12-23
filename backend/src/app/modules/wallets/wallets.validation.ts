import { z } from 'zod';

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});
export const listWalletSchema = z.object({ query: pageQuery });
export const requestWithdrawalSchema = z.object({
  body: z
    .object({
      amount: z.coerce.number().int().positive(),
      bankDetails: z.string().trim().min(8).max(2000)
    })
    .strict()
});
export const withdrawalIdSchema = z.object({
  params: z.object({ withdrawalId: z.string().uuid() })
});
export const reviewWithdrawalSchema = z.object({
  params: z.object({ withdrawalId: z.string().uuid() }),
  body: z
    .object({
      action: z.enum(['APPROVE', 'REJECT', 'PAID']),
      note: z.string().trim().max(500).optional(),
      transferReference: z.string().trim().max(200).optional()
    })
    .strict()
});
