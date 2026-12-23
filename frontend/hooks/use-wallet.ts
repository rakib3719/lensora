'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { walletService } from '@/services/wallet.service';
export const walletKey = ['wallet'] as const;
export const useWallet = () => useQuery({ queryKey: walletKey, queryFn: walletService.get });
export const useRequestWithdrawal = () => {
  const q = useQueryClient();
  return useMutation({
    mutationFn: ({ amount, bankDetails }: { amount: number; bankDetails: string }) =>
      walletService.request(amount, bankDetails),
    onSuccess: () => void q.invalidateQueries({ queryKey: walletKey }),
  });
};
