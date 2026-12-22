import { z } from 'zod';

const USER_ROLES = ['CREATOR', 'STUDIO_OWNER', 'ADMIN'] as const;
const USER_STATUSES = ['ACTIVE', 'BLOCKED'] as const;

export const listAdminUsersSchema = z.object({
  query: z.object({
    searchTerm: z.string().trim().max(100).optional(),
    role: z.enum(USER_ROLES).optional(),
    status: z.enum(USER_STATUSES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10)
  })
});

export const updateUserRoleSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID.')
  }),
  body: z.object({
    role: z.enum(USER_ROLES)
  })
});

export const updateUserStatusSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID.')
  }),
  body: z.object({
    status: z.enum(USER_STATUSES)
  })
});

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersSchema>['query'];
