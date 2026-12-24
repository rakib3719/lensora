'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { studioQueryKeys } from '@/hooks/use-studios';
import { bookingsService } from '@/services/bookings.service';
import type { BookingStatus, CreateBookingHoldPayload } from '@/types/booking';

export const bookingQueryKeys = {
  all: ['bookings'] as const,
  my: (params?: Record<string, unknown>) => [...bookingQueryKeys.all, 'my', params] as const,
  owner: (params?: Record<string, unknown>) => [...bookingQueryKeys.all, 'owner', params] as const,
  admin: (params?: Record<string, unknown>) => [...bookingQueryKeys.all, 'admin', params] as const,
  detail: (id: string) => [...bookingQueryKeys.all, 'detail', id] as const,
};

export function useCreateBookingHold() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBookingHoldPayload) => bookingsService.createBookingHold(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.publicAll });
    },
  });
}

export function useMyBookings(
  params?: { status?: BookingStatus; searchTerm?: string; page?: number; limit?: number },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: bookingQueryKeys.my(params),
    queryFn: () => bookingsService.listMyBookings(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useOwnerBookings(
  params?: { status?: BookingStatus; searchTerm?: string; page?: number; limit?: number },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: bookingQueryKeys.owner(params),
    queryFn: () => bookingsService.listOwnerBookings(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useAdminBookings(
  params?: { status?: BookingStatus; searchTerm?: string; page?: number; limit?: number },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: bookingQueryKeys.admin(params),
    queryFn: () => bookingsService.listAdminBookings(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason: string }) =>
      bookingsService.cancelBooking(bookingId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.publicAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

function invalidateBookingWorkspaces(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: studioQueryKeys.publicAll });
  void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
  void queryClient.invalidateQueries({ queryKey: ['payments'] });
}

export function useUpdateOwnerBookingStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, action }: { bookingId: string; action: 'APPROVE' | 'COMPLETE' }) =>
      bookingsService.updateOwnerBookingStatus(bookingId, action),
    onSuccess: () => invalidateBookingWorkspaces(queryClient),
  });
}

export function useRequestCancellationRefund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason: string }) =>
      bookingsService.requestCancellationRefund(bookingId, reason),
    onSuccess: () => invalidateBookingWorkspaces(queryClient),
  });
}

export function useReviewCancellationRefund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      action,
      note,
    }: {
      bookingId: string;
      action: 'APPROVE' | 'REJECT';
      note?: string;
    }) => bookingsService.reviewCancellationRefund(bookingId, action, note),
    onSuccess: () => invalidateBookingWorkspaces(queryClient),
  });
}

export function useCreateCheckoutSession() {
  return useMutation({
    mutationFn: (bookingId: string) => bookingsService.createCheckoutSession(bookingId),
  });
}

export function useVerifyCheckoutSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, sessionId }: { bookingId: string; sessionId: string }) =>
      bookingsService.verifyCheckoutSession(bookingId, sessionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.publicAll });
    },
  });
}

export function useDownloadBookingReceipt() {
  return useMutation({
    mutationFn: ({ bookingId, reference }: { bookingId: string; reference: string }) =>
      bookingsService.downloadReceiptPdf(bookingId, reference),
  });
}
