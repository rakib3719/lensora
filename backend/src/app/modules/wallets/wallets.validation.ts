import { z } from 'zod';

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

const WITHDRAWAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED'] as const;

export const listWalletSchema = z.object({ query: pageQuery });

export const listAdminWithdrawalsSchema = z.object({
  query: z.object({
    status: z.enum(WITHDRAWAL_STATUSES).optional(),
    searchTerm: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
  })
});

export const requestWithdrawalSchema = z.object({
  body: z
    .object({
      amount: z.coerce
        .number()
        .int('Amount must be in whole cents.')
        .positive('Amount must be greater than zero.')
        .max(100000000, 'Amount is too large.'),
      bankDetails: z
        .string()
        .trim()
        .min(8, 'Bank details must be at least 8 characters.')
        .max(2000, 'Bank details must be 2000 characters or fewer.')
    })
    .strict()
});

export const withdrawalIdSchema = z.object({
  params: z.object({ withdrawalId: z.string().uuid('Invalid withdrawal ID.') })
});

export const reviewWithdrawalSchema = z.object({
  params: z.object({ withdrawalId: z.string().uuid('Invalid withdrawal ID.') }),
  body: z
    .object({
      action: z.enum(['APPROVE', 'REJECT', 'PAID']),
      note: z.string().trim().max(500).optional(),
      transferReference: z.string().trim().max(200).optional()
    })
    .strict()
});

export type ListAdminWithdrawalsQuery = z.infer<typeof listAdminWithdrawalsSchema>['query'];
