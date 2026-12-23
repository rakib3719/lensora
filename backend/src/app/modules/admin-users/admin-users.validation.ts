import { z } from 'zod';

const USER_ROLES = ['CREATOR', 'STUDIO_OWNER', 'ADMIN'] as const;
const USER_STATUSES = ['ACTIVE', 'BLOCKED'] as const;
const VERIFICATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export const ADMIN_USER_SORT_FIELDS = ['createdAt', 'fullName', 'email', 'role', 'status'] as const;

export const listAdminUsersSchema = z.object({
  query: z.object({
    searchTerm: z.string().trim().max(100).optional(),
    role: z.enum(USER_ROLES).optional(),
    status: z.enum(USER_STATUSES).optional(),
    emailVerified: z.enum(['true', 'false']).optional(),
    ownerVerificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
    sortBy: z.enum(ADMIN_USER_SORT_FIELDS).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10)
  })
});

export const updateUserRoleSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID.')
  }),
  body: z
    .object({
      role: z.enum(USER_ROLES)
    })
    .strict()
});

export const updateUserStatusSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID.')
  }),
  body: z
    .object({
      status: z.enum(USER_STATUSES)
    })
    .strict()
});

export const updateOwnerVerificationSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID.')
  }),
  body: z
    .object({
      verificationStatus: z.enum(VERIFICATION_STATUSES),
      rejectionReason: z.string().trim().max(300).optional()
    })
    .strict()
    .refine(
      (data) =>
        data.verificationStatus !== 'REJECTED' ||
        (typeof data.rejectionReason === 'string' && data.rejectionReason.trim().length >= 5),
      {
        message: 'A rejection reason of at least 5 characters is required when rejecting an owner.',
        path: ['rejectionReason']
      }
    )
});

export type AdminUserSortField = (typeof ADMIN_USER_SORT_FIELDS)[number];
export type ListAdminUsersQuery = z.infer<typeof listAdminUsersSchema>['query'];
