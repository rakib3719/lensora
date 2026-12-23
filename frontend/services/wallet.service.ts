import { apiClient } from './api-client';
import type { ApiResponse } from '@/types/auth';
import type {
  AdminWithdrawal,
  AdminWithdrawalListData,
  AdminWithdrawalQueryParams,
  WalletData,
  Withdrawal,
} from '@/types/wallet';

export const walletService = {
  get: async (params?: { page?: number; limit?: number }) => {
    const { data } = await apiClient.get<ApiResponse<WalletData>>('/wallets/me', {
      params,
      skipErrorToast: true,
    });
    return data.data;
  },
  request: async (amount: number, bankDetails: string) => {
    const { data } = await apiClient.post<ApiResponse<Withdrawal>>(
      '/wallets/withdrawals',
      { amount, bankDetails },
      { skipErrorToast: true }
    );
    return data.data;
  },
  listAdminWithdrawals: async (params?: AdminWithdrawalQueryParams) => {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<ApiResponse<AdminWithdrawalListData>>(
      '/wallets/admin/withdrawals',
      { params: cleanParams, skipErrorToast: true }
    );
    return data.data;
  },
  reviewWithdrawal: async (
    withdrawalId: string,
    payload: {
      action: 'APPROVE' | 'REJECT' | 'PAID';
      note?: string;
      transferReference?: string;
    }
  ) => {
    const { data } = await apiClient.patch<ApiResponse<AdminWithdrawal>>(
      `/wallets/withdrawals/${withdrawalId}`,
      payload,
      { skipErrorToast: true }
    );
    return data.data;
  },
};
