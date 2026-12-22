export type StudioStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type SlotStatus = 'AVAILABLE' | 'HELD' | 'BOOKED' | 'BLOCKED';

export interface StudioCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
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
  rooms: StudioRoomItem[];
}

export interface RoomSchedulePayload {
  allDaysOpen: boolean;
  offDays: number[];
  startTime: string;
  endTime: string;
  recurringUnavailableHours: string[];
  blockedDateSlots: { date: string; hours: string[] }[];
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
