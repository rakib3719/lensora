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
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID' | 'CANCELLED';
  rejectionReason: string | null;
  createdAt: string;
  paidAt: string | null;
}
export interface WalletData {
  wallet: Wallet;
  transactions: WalletTransaction[];
  withdrawals: Withdrawal[];
  meta: { page: number; totalPages: number };
}
