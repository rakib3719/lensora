'use client';

import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/services/api-client';
import type { ApiResponse } from '@/types/auth';

export interface PaymentHistoryItem {
  id: string;
  paymentReference: string;
  amount: number;
  currency: string;
  status: string;
  paidAt: string | null;
  booking: {
    bookingReference: string;
    creator: { fullName: string };
    room: { name: string; studio: { name: string } };
  };
}

export interface PaymentHistoryData {
  payments: PaymentHistoryItem[];
  summary: { grossPaid: number; commission: number; ownerEarnings: number };
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function usePaymentHistory(
  params?: { page?: number; limit?: number; status?: string },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ['payments', 'history', params],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<PaymentHistoryData>>('/payments/history', {
        params,
        skipErrorToast: true,
      });
      return data.data;
    },
    enabled: options?.enabled ?? true,
  });
}
