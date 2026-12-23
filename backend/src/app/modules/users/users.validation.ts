import { z } from 'zod';

export const updateMyProfileSchema = z.object({
  body: z
    .object({
      fullName: z
        .string()
        .trim()
        .min(2, 'Full name must be at least 2 characters.')
        .max(100, 'Full name must be at most 100 characters.')
        .optional(),
      phone: z
        .union([z.string().trim().min(6).max(20), z.literal(''), z.null()])
        .transform((val) => (val === '' ? null : val))
        .optional(),
      businessName: z.string().trim().min(2).max(120).optional(),
      businessAddress: z.string().trim().min(4).max(240).optional()
    })
    .strict()
});

export const updateOwnerProfileByIdSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid owner user ID.')
  }),
  body: z
    .object({
      businessName: z.string().trim().min(2).max(120).optional(),
      businessAddress: z.string().trim().min(4).max(240).optional()
    })
    .strict()
    .refine(
      (data) => data.businessName !== undefined || data.businessAddress !== undefined,
      'Provide at least businessName or businessAddress to update.'
    )
});

export const deleteUploadedImageSchema = z.object({
  body: z.object({
    key: z.string().trim().min(5, 'Storage key is required.').max(512)
  })
});

export type UpdateMyProfileInput = z.infer<typeof updateMyProfileSchema>['body'];
export type UpdateOwnerProfileByIdInput = z.infer<typeof updateOwnerProfileByIdSchema>['body'];
