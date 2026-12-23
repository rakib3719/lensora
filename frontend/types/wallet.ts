export type WithdrawalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID' | 'CANCELLED';

export interface Wallet {
  id: string;
  currency: string;
  availableAmount: number;
  reservedAmount: number;
  earnedAmount: number;
  withdrawnAmount: number;
}

export interface WalletTransaction {
  id: string;
  type: string;
  amount: number;
  currency: string;
  platformFee: number;
  ownerEarnings: number;
  reference: string;
  createdAt: string;
}

export interface Withdrawal {
  id: string;
  amount: number;
  currency: string;
  status: WithdrawalStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface WithdrawalStats {
  pendingCount: number;
  pendingAmount: number;
  approvedCount: number;
  approvedAmount: number;
  rejectedCount: number;
  rejectedAmount: number;
  paidCount: number;
  paidAmount: number;
}

export interface WalletData {
  wallet: Wallet;
  transactions: WalletTransaction[];
  withdrawals: Withdrawal[];
  stats: WithdrawalStats;
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface AdminWithdrawal extends Withdrawal {
  ownerId: string;
  walletId: string;
  owner: {
    id: string;
    fullName: string;
    email: string;
    ownerProfile: { businessName: string } | null;
  };
  wallet: {
    availableAmount: number;
    reservedAmount: number;
    earnedAmount: number;
    withdrawnAmount: number;
    currency: string;
  };
  bankDetails: string;
  reviewedById: string | null;
}

export interface AdminWithdrawalListData {
  withdrawals: AdminWithdrawal[];
  stats: WithdrawalStats;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface AdminWithdrawalQueryParams {
  status?: WithdrawalStatus;
  searchTerm?: string;
  page?: number;
  limit?: number;
}
