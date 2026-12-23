import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const PUBLIC_STUDIO_SORTS = [
  'featured',
  'price_asc',
  'price_desc',
  'rating_desc',
  'newest'
] as const;

export type PublicStudioSort = (typeof PUBLIC_STUDIO_SORTS)[number];

export const listPublicStudiosSchema = z.object({
  query: z.object({
    q: z.string().trim().max(100).optional(),
    area: z.string().trim().max(80).optional(),
    category: z.string().trim().max(80).optional(),
    date: z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.').optional(),
    duration: z.coerce.number().int().min(1).max(12).optional(),
    capacity: z.coerce.number().int().min(1).max(200).optional(),
    minPrice: z.coerce.number().int().min(0).max(100000000).optional(),
    maxPrice: z.coerce.number().int().min(0).max(100000000).optional(),
    equipment: z.string().trim().max(80).optional(),
    featured: z.enum(['true', 'false']).optional(),
    sort: z.enum(PUBLIC_STUDIO_SORTS).default('featured'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(36).default(12)
  })
});

export const studioSlugParamSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(2).max(120)
  })
});

export const publicRoomAvailabilitySchema = z.object({
  params: z.object({
    slug: z.string().trim().min(2).max(120),
    roomId: z.string().uuid('Invalid room ID.')
  }),
  query: z.object({
    date: z.string().regex(DATE_REGEX, 'Date must be YYYY-MM-DD.').optional(),
    duration: z.coerce.number().int().min(1).max(12).default(2)
  })
});

export const toggleFavouriteStudioSchema = z.object({
  params: z.object({
    studioId: z.string().uuid('Invalid studio ID.')
  })
});

export type ListPublicStudiosQuery = z.infer<typeof listPublicStudiosSchema>['query'];
