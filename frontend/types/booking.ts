import type { EquipmentPricingType } from './studio';

export type BookingStatus =
  | 'PENDING'
  | 'PAID'
  | 'APPROVED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type PaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export type CancellationRequestStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface BookingSlotSnapshot {
  id: string;
  slotId: string;
  priceSnapshot: number;
  slot: {
    id: string;
    startTime: string;
    endTime: string;
    status: string;
  };
}

export interface BookingEquipmentSnapshot {
  id: string;
  equipmentId: string;
  quantity: number;
  unitPrice: number;
  pricingType: EquipmentPricingType;
  totalPrice: number;
  equipment: {
    id: string;
    name: string;
  };
}

export interface BookingPaymentItem {
  id: string;
  paymentReference: string;
  provider: string;
  providerSessionId: string | null;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
}

export interface BookingRecord {
  id: string;
  bookingReference: string;
  creatorId: string;
  roomId: string;
  startTime: string;
  endTime: string;
  duration: number;
  hourlyRate: number;
  subtotal: number;
  equipmentTotal: number;
  totalAmount: number;
  currency: string;
  status: BookingStatus;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  cancellationRequestStatus: CancellationRequestStatus;
  cancellationRequestedAt: string | null;
  cancellationRequestedById: string | null;
  cancellationReviewedAt: string | null;
  cancellationReviewedById: string | null;
  cancellationReviewNote: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  dhakaDate: string;
  startHour: string;
  endHour: string;
  dhakaTimeRange: string;
  equipmentSummary: string;
  totalFormatted: string;
  creator: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
  };
  room: {
    id: string;
    name: string;
    hourlyRate: number;
    capacity: number;
    studio: {
      id: string;
      ownerId: string;
      name: string;
      slug: string;
      area: string;
      address: string;
      coverImage: string | null;
    };
  };
  bookingSlots: BookingSlotSnapshot[];
  bookingEquipments: BookingEquipmentSnapshot[];
  payments: BookingPaymentItem[];
}

export interface CreateBookingHoldPayload {
  roomId: string;
  date: string;
  startHours: string[];
  equipment?: { equipmentId: string; quantity: number }[];
}

export interface BookingsListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface CheckoutSessionResult {
  checkoutUrl: string;
  sessionId: string;
  paymentId: string;
  paymentReference: string;
}
