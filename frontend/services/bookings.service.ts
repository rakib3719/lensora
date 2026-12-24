import { apiClient } from '@/services/api-client';
import type { ApiResponse } from '@/types/auth';
import type {
  BookingRecord,
  BookingsListMeta,
  BookingStatus,
  CheckoutSessionResult,
  CreateBookingHoldPayload,
} from '@/types/booking';

export const bookingsService = {
  async createBookingHold(payload: CreateBookingHoldPayload): Promise<BookingRecord> {
    const { data } = await apiClient.post<ApiResponse<BookingRecord>>('/bookings/hold', payload, {
      skipErrorToast: true,
    });
    return data.data;
  },

  async listMyBookings(params?: {
    status?: BookingStatus;
    searchTerm?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<BookingRecord[], BookingsListMeta>> {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<ApiResponse<BookingRecord[], BookingsListMeta>>(
      '/bookings/my',
      { params: cleanParams }
    );
    return data;
  },

  async listOwnerBookings(params?: {
    status?: BookingStatus;
    searchTerm?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<BookingRecord[], BookingsListMeta>> {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<ApiResponse<BookingRecord[], BookingsListMeta>>(
      '/bookings/owner',
      { params: cleanParams }
    );
    return data;
  },

  async listAdminBookings(params?: {
    status?: BookingStatus;
    searchTerm?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<BookingRecord[], BookingsListMeta>> {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<ApiResponse<BookingRecord[], BookingsListMeta>>(
      '/bookings/admin',
      { params: cleanParams }
    );
    return data;
  },

  async getBookingDetails(bookingId: string): Promise<BookingRecord> {
    const { data } = await apiClient.get<ApiResponse<BookingRecord>>(`/bookings/${bookingId}`);
    return data.data;
  },

  async cancelBooking(bookingId: string, reason: string): Promise<BookingRecord> {
    const { data } = await apiClient.post<ApiResponse<BookingRecord>>(
      `/bookings/${bookingId}/cancel`,
      { reason }
    );
    return data.data;
  },

  async updateOwnerBookingStatus(
    bookingId: string,
    action: 'APPROVE' | 'COMPLETE'
  ): Promise<BookingRecord> {
    const { data } = await apiClient.patch<ApiResponse<BookingRecord>>(
      `/bookings/${bookingId}/status`,
      { action }
    );
    return data.data;
  },

  async requestCancellationRefund(bookingId: string, reason: string): Promise<BookingRecord> {
    const { data } = await apiClient.post<ApiResponse<BookingRecord>>(
      `/bookings/${bookingId}/cancellation-request`,
      { reason }
    );
    return data.data;
  },

  async reviewCancellationRefund(
    bookingId: string,
    action: 'APPROVE' | 'REJECT',
    note?: string
  ): Promise<BookingRecord> {
    const { data } = await apiClient.post<ApiResponse<BookingRecord>>(
      `/bookings/${bookingId}/cancellation-review`,
      { action, ...(note ? { note } : {}) }
    );
    return data.data;
  },

  async createCheckoutSession(bookingId: string): Promise<CheckoutSessionResult> {
    const { data } = await apiClient.post<ApiResponse<CheckoutSessionResult>>(
      '/payments/checkout',
      { bookingId }
    );
    return data.data;
  },

  async verifyCheckoutSession(bookingId: string, sessionId: string): Promise<BookingRecord> {
    const { data } = await apiClient.post<ApiResponse<BookingRecord>>('/payments/verify-session', {
      bookingId,
      sessionId,
    });
    return data.data;
  },

  async downloadReceiptPdf(bookingId: string, reference: string): Promise<void> {
    const response = await apiClient.get(`/bookings/${bookingId}/receipt`, {
      responseType: 'blob',
    });
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `lensora-receipt-${reference}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  },
};
