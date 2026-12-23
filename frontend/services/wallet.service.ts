import { apiClient } from './api-client';
import type { ApiResponse } from '@/types/auth';
import type { WalletData, Withdrawal } from '@/types/wallet';
export const walletService = {
  get: async () => {
    const { data } = await apiClient.get<ApiResponse<WalletData>>('/wallets/me');
    return data.data;
  },
  request: async (amount: number, bankDetails: string) => {
    const { data } = await apiClient.post<ApiResponse<Withdrawal>>('/wallets/withdrawals', {
      amount,
      bankDetails,
    });
    return data.data;
  },
};
