export type StudioStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type SlotStatus = 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED';
export type EquipmentPricingType = 'PER_HOUR' | 'PER_SESSION';

export interface StudioCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface StudioFacility {
  id: string;
  name: string;
  icon: string | null;
}

export interface StudioEquipmentItem {
  id: string;
  studioId: string;
  name: string;
  description: string | null;
  price: number; // integer minor units (paisa)
  pricingType: EquipmentPricingType;
  availableQuantity: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateEquipmentPayload {
  name: string;
  description?: string;
  price: number; // integer minor units (BDT * 100)
  pricingType: EquipmentPricingType;
  availableQuantity: number;
  isActive: boolean;
}

export interface UpdateEquipmentPayload {
  name?: string;
  description?: string | null;
  price?: number;
  pricingType?: EquipmentPricingType;
  availableQuantity?: number;
  isActive?: boolean;
}

export interface StudioImageItem {
  id?: string;
  imageUrl: string;
  storageKey: string;
  sortOrder: number;
}

export interface AvailabilityRuleItem {
  id: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface StudioRoomItem {
  id: string;
  studioId: string;
  name: string;
  description: string | null;
  capacity: number;
  hourlyRate: number; // integer minor units (paisa)
  currency: string;
  isActive: boolean;
  isBlockedByAdmin: boolean;
  adminBlockReason: string | null;
  blockedAt: string | null;
  createdAt: string;
  updatedAt: string;
  availabilityRules: AvailabilityRuleItem[];
  _count?: {
    slots: number;
    bookings: number;
  };
}

export interface StudioItem {
  id: string;
  ownerId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  city: string;
  area: string;
  coverImage: string | null;
  status: StudioStatus;
  isFeatured: boolean;
  isActive: boolean;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  owner?: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
  };
  images: StudioImageItem[];
  facilities?: { facility: StudioFacility }[];
  equipment?: StudioEquipmentItem[];
  rooms: StudioRoomItem[];
}

export interface RoomSchedulePayload {
  allDaysOpen: boolean;
  offDays: number[];
  startTime: string;
  endTime: string;
  recurringUnavailableHours: string[];
  blockedDateSlots: { date: string; hours: string[] }[];
  blockedDates?: string[];
  horizonDays?: number;
}

export interface CreateRoomPayload {
  name: string;
  description?: string;
  capacity: number;
  hourlyRate: number; // integer minor units (BDT * 100)
  currency?: string;
  isActive: boolean;
  schedule: RoomSchedulePayload;
}

export interface CreateStudioPayload {
  name: string;
  categoryId?: string;
  categorySlug?: string;
  description: string;
  address: string;
  city?: string;
  area: string;
  status: 'DRAFT' | 'PENDING';
  coverImage?: string | null;
  images: StudioImageItem[];
  facilityIds?: string[];
  equipment?: CreateEquipmentPayload[];
  room: CreateRoomPayload;
}

export interface UpdateStudioPayload {
  name?: string;
  categoryId?: string;
  categorySlug?: string;
  description?: string;
  address?: string;
  city?: string;
  area?: string;
  status?: 'DRAFT' | 'PENDING';
  isActive?: boolean;
  coverImage?: string | null;
  images?: StudioImageItem[];
  facilityIds?: string[];
}

export interface UpdateRoomPayload {
  name?: string;
  description?: string | null;
  capacity?: number;
  hourlyRate?: number;
  isActive?: boolean;
  schedule?: RoomSchedulePayload;
}

export interface RoomSlotItem {
  id: string;
  startTime: string;
  endTime: string;
  dhakaDate: string;
  startHour: string;
  endHour: string;
  status: SlotStatus;
  heldUntil?: string | null;
  hasBookingHistory?: boolean;
}

export interface CreateRoomSlotsPayload {
  date: string;
  hours: string[];
  status?: 'AVAILABLE' | 'BLOCKED';
}

export interface DeleteRoomSlotsPayload {
  slotIds: string[];
}

export interface RoomSlotsResponse {
  room: {
    id: string;
    name: string;
    isActive: boolean;
    isBlockedByAdmin: boolean;
    adminBlockReason: string | null;
    availabilityRules: AvailabilityRuleItem[];
  };
  timezone: string;
  slots: RoomSlotItem[];
}

export interface OwnerStudiosStats {
  totalStudios: number;
  pendingStudios: number;
  approvedStudios: number;
  totalRooms: number;
  activeRooms: number;
  blockedRooms: number;
  availableSlots?: number;
  upcomingBookings?: number;
}

export interface AdminStudiosStats extends OwnerStudiosStats {
  suspendedStudios: number;
}

export interface StudiosListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface UploadedPublicImage {
  key: string;
  url: string;
  bucket: string;
  visibility: 'public';
  contentType: string;
  size: number;
}

export type PublicStudioSort = 'featured' | 'price_asc' | 'price_desc' | 'rating_desc' | 'newest';

export interface PublicNextOpening {
  date: string;
  startHour: string;
  endHour: string;
  hours: string[];
}

export interface PublicStudioRoomSummary {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  hourlyRate: number;
  currency: string;
  availableSlotCount?: number;
  nextOpening?: PublicNextOpening | null;
}

export interface PublicStudioReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: {
    fullName: string;
    avatarUrl: string | null;
  };
}

export interface PublicStudioItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  city: string;
  area: string;
  coverImage: string | null;
  isFeatured: boolean;
  createdAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  owner: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    ownerProfile: {
      businessName: string;
    } | null;
  };
  images: { id: string; imageUrl: string; sortOrder: number }[];
  facilities: { facility: StudioFacility }[];
  equipment: Omit<StudioEquipmentItem, 'studioId' | 'isActive'>[];
  rooms: PublicStudioRoomSummary[];
  reviews: PublicStudioReview[];
  startingHourlyRate: number;
  maxCapacity: number;
  availableSlotCount: number;
  reviewCount: number;
  averageRating: number;
  isFavourited: boolean;
}

export interface PublicRoomAvailabilitySlot {
  id: string;
  startTime: string;
  endTime: string;
  dhakaDate: string;
  startHour: string;
  endHour: string;
  status: SlotStatus | 'UNAVAILABLE';
}

export interface PublicRoomAvailabilityResponse {
  timezone: string;
  date: string;
  serverTime: string;
  room: PublicStudioRoomSummary;
  slots: PublicRoomAvailabilitySlot[];
  nextOpening: PublicNextOpening | null;
}

export interface PublicStudiosFilterParams {
  q?: string;
  area?: string;
  category?: string;
  date?: string;
  duration?: number;
  capacity?: number;
  minPrice?: number;
  maxPrice?: number;
  equipment?: string;
  featured?: 'true' | 'false';
  sort?: PublicStudioSort;
  page?: number;
  limit?: number;
}
