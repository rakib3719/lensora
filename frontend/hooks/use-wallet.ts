'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { walletService } from '@/services/wallet.service';
import type { AdminWithdrawalQueryParams } from '@/types/wallet';

export const walletKey = ['wallet'] as const;
export const adminWithdrawalsKey = ['admin', 'withdrawals'] as const;

export const useWallet = () =>
  useQuery({
    queryKey: [...walletKey, 'me'],
    queryFn: () => walletService.get(),
  });

export const useRequestWithdrawal = () => {
  const q = useQueryClient();
  return useMutation({
    mutationFn: ({ amount, bankDetails }: { amount: number; bankDetails: string }) =>
      walletService.request(amount, bankDetails),
    onSuccess: () => {
      void q.invalidateQueries({ queryKey: walletKey });
      void q.invalidateQueries({ queryKey: adminWithdrawalsKey });
    },
  });
};

export function useAdminWithdrawals(
  params?: AdminWithdrawalQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: [...adminWithdrawalsKey, 'list', params],
    queryFn: () => walletService.listAdminWithdrawals(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useReviewWithdrawal() {
  const q = useQueryClient();
  return useMutation({
    mutationFn: ({
      withdrawalId,
      action,
      note,
      transferReference,
    }: {
      withdrawalId: string;
      action: 'APPROVE' | 'REJECT' | 'PAID';
      note?: string;
      transferReference?: string;
    }) => walletService.reviewWithdrawal(withdrawalId, { action, note, transferReference }),
    onSuccess: () => {
      void q.invalidateQueries({ queryKey: adminWithdrawalsKey });
      void q.invalidateQueries({ queryKey: walletKey });
    },
  });
}
