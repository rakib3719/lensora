import crypto from 'node:crypto';

import { getPrismaClient } from '../../../lib/prisma';
import AppError from '../../errors/AppError';

const SAFE_WITHDRAWAL_SELECT = {
  id: true,
  ownerId: true,
  walletId: true,
  amount: true,
  currency: true,
  status: true,
  rejectionReason: true,
  reviewedById: true,
  reviewedAt: true,
  paidAt: true,
  createdAt: true,
  updatedAt: true
} as const;

const getEncryptionKey = () =>
  crypto
    .createHash('sha256')
    .update(process.env.JWT_ACCESS_SECRET ?? '')
    .digest();

const encrypt = (value: string) => {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  return `${iv.toString('base64')}:${Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]).toString('base64')}:${cipher.getAuthTag().toString('base64')}`;
};

const decrypt = (payload: string): string => {
  try {
    const key = getEncryptionKey();
    const [ivB64, contentB64, tagB64] = payload.split(':');
    if (!ivB64 || !contentB64 || !tagB64) {
      return 'Bank details unavailable';
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(contentB64, 'base64')),
      decipher.final()
    ]).toString('utf8');
  } catch {
    return 'Bank details unavailable';
  }
};

const formatUsd = (minorUnits: number): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(minorUnits / 100);

const summarizeWithdrawals = (
  rows: { status: string; _count: { _all: number }; _sum: { amount: number | null } }[]
) => {
  const summary = {
    pendingCount: 0,
    pendingAmount: 0,
    approvedCount: 0,
    approvedAmount: 0,
    rejectedCount: 0,
    rejectedAmount: 0,
    paidCount: 0,
    paidAmount: 0
  };

  for (const row of rows) {
    const count = row._count._all;
    const amount = row._sum.amount ?? 0;
    if (row.status === 'PENDING') {
      summary.pendingCount = count;
      summary.pendingAmount = amount;
    } else if (row.status === 'APPROVED') {
      summary.approvedCount = count;
      summary.approvedAmount = amount;
    } else if (row.status === 'REJECTED') {
      summary.rejectedCount = count;
      summary.rejectedAmount = amount;
    } else if (row.status === 'PAID') {
      summary.paidCount = count;
      summary.paidAmount = amount;
    }
  }

  return summary;
};

export const getOwnerWallet = async (ownerId: string, page: number, limit: number) => {
  const p = getPrismaClient();
  const wallet = await p.ownerWallet.upsert({
    where: { ownerId },
    create: { ownerId, currency: 'USD' },
    update: {}
  });
  const [transactions, total, withdrawals, withdrawalGroups] = await Promise.all([
    p.walletTransaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    }),
    p.walletTransaction.count({ where: { walletId: wallet.id } }),
    p.withdrawalRequest.findMany({
      where: { ownerId },
      select: SAFE_WITHDRAWAL_SELECT,
      orderBy: { createdAt: 'desc' },
      take: limit
    }),
    p.withdrawalRequest.groupBy({
      by: ['status'],
      where: { ownerId },
      _count: { _all: true },
      _sum: { amount: true }
    })
  ]);
  return {
    wallet,
    transactions,
    withdrawals,
    stats: summarizeWithdrawals(withdrawalGroups),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
  };
};

export const requestWithdrawal = async (ownerId: string, amount: number, bankDetails: string) => {
  const p = getPrismaClient();
  return p.$transaction(async (tx) => {
    const wallet = await tx.ownerWallet.upsert({
      where: { ownerId },
      create: { ownerId, currency: 'USD' },
      update: {}
    });
    if (amount > wallet.availableAmount) {
      throw new AppError(
        409,
        `Insufficient available balance. You can withdraw up to ${formatUsd(wallet.availableAmount)}.`
      );
    }
    const reserved = await tx.ownerWallet.updateMany({
      where: { id: wallet.id, availableAmount: { gte: amount } },
      data: { availableAmount: { decrement: amount }, reservedAmount: { increment: amount } }
    });
    if (reserved.count !== 1) {
      throw new AppError(409, 'Insufficient available balance. Please refresh and try again.');
    }
    const request = await tx.withdrawalRequest.create({
      data: {
        ownerId,
        walletId: wallet.id,
        amount,
        currency: 'USD',
        encryptedBankDetails: encrypt(bankDetails.trim())
      },
      select: SAFE_WITHDRAWAL_SELECT
    });
    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        withdrawalId: request.id,
        type: 'WITHDRAWAL_RESERVED',
        amount,
        currency: 'USD',
        reference: `WDR-${request.id}`,
        metadata: { bankDetailsProvided: true }
      }
    });
    return request;
  });
};

export const listAdminWithdrawals = async (query: {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID' | 'CANCELLED';
  searchTerm?: string;
  page: number;
  limit: number;
}) => {
  const p = getPrismaClient();
  const page = Number(query.page) > 0 ? Number(query.page) : 1;
  const limit = Number(query.limit) > 0 ? Math.min(Number(query.limit), 50) : 10;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (query.status) {
    where.status = query.status;
  }
  if (query.searchTerm && query.searchTerm.trim().length > 0) {
    const term = query.searchTerm.trim();
    where.OR = [
      { owner: { fullName: { contains: term, mode: 'insensitive' } } },
      { owner: { email: { contains: term, mode: 'insensitive' } } },
      {
        owner: {
          ownerProfile: { is: { businessName: { contains: term, mode: 'insensitive' } } }
        }
      }
    ];
  }

  const [rows, total, withdrawalGroups] = await Promise.all([
    p.withdrawalRequest.findMany({
      where,
      include: {
        owner: {
          select: {
            id: true,
            fullName: true,
            email: true,
            ownerProfile: { select: { businessName: true } }
          }
        },
        wallet: {
          select: {
            availableAmount: true,
            reservedAmount: true,
            earnedAmount: true,
            withdrawnAmount: true,
            currency: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    }),
    p.withdrawalRequest.count({ where }),
    p.withdrawalRequest.groupBy({
      by: ['status'],
      _count: { _all: true },
      _sum: { amount: true }
    })
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    withdrawals: rows.map(({ encryptedBankDetails, ...row }) => ({
      ...row,
      bankDetails: decrypt(encryptedBankDetails)
    })),
    stats: summarizeWithdrawals(withdrawalGroups),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  };
};

export const reviewWithdrawal = async (
  adminId: string,
  id: string,
  action: 'APPROVE' | 'REJECT' | 'PAID',
  note?: string,
  transferReference?: string
) => {
  const p = getPrismaClient();
  return p.$transaction(async (tx) => {
    const r = await tx.withdrawalRequest.findUnique({ where: { id } });
    if (!r) throw new AppError(404, 'Withdrawal request not found.');
    const now = new Date();

    if (action === 'APPROVE') {
      if (r.status !== 'PENDING') {
        throw new AppError(
          409,
          `Only pending withdrawals can be approved. Current status: ${r.status}.`
        );
      }
      const updated = await tx.withdrawalRequest.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedById: adminId, reviewedAt: now }
      });
      if (updated.count !== 1) {
        throw new AppError(409, 'Withdrawal was already reviewed. Please refresh.');
      }
      return tx.withdrawalRequest.findUniqueOrThrow({
        where: { id },
        select: SAFE_WITHDRAWAL_SELECT
      });
    }

    if (action === 'REJECT') {
      if (!['PENDING', 'APPROVED'].includes(r.status)) {
        throw new AppError(409, `Withdrawal cannot be rejected from status ${r.status}.`);
      }
      const updated = await tx.withdrawalRequest.updateMany({
        where: { id, status: { in: ['PENDING', 'APPROVED'] } },
        data: {
          status: 'REJECTED',
          rejectionReason: note?.trim() || 'Rejected by administrator',
          reviewedById: adminId,
          reviewedAt: now
        }
      });
      if (updated.count !== 1) {
        throw new AppError(409, 'Withdrawal was already reviewed. Please refresh.');
      }
      const walletUpdated = await tx.ownerWallet.updateMany({
        where: { id: r.walletId, reservedAmount: { gte: r.amount } },
        data: {
          availableAmount: { increment: r.amount },
          reservedAmount: { decrement: r.amount }
        }
      });
      if (walletUpdated.count !== 1) {
        throw new AppError(409, 'Wallet reserved balance is out of sync. Please contact support.');
      }
      await tx.walletTransaction.create({
        data: {
          walletId: r.walletId,
          withdrawalId: r.id,
          type: 'WITHDRAWAL_RELEASED',
          amount: r.amount,
          currency: r.currency,
          reference: `WDR-RELEASE-${r.id}`,
          metadata: { rejectionReason: note?.trim() || 'Rejected by administrator' }
        }
      });
      return tx.withdrawalRequest.findUniqueOrThrow({
        where: { id },
        select: SAFE_WITHDRAWAL_SELECT
      });
    }

    if (action === 'PAID') {
      if (r.status !== 'APPROVED') {
        throw new AppError(
          409,
          `Only approved withdrawals can be marked as paid. Current status: ${r.status}.`
        );
      }
      const updated = await tx.withdrawalRequest.updateMany({
        where: { id, status: 'APPROVED' },
        data: { status: 'PAID', paidAt: now, reviewedById: adminId, reviewedAt: now }
      });
      if (updated.count !== 1) {
        throw new AppError(409, 'Withdrawal was already reviewed. Please refresh.');
      }
      const walletUpdated = await tx.ownerWallet.updateMany({
        where: { id: r.walletId, reservedAmount: { gte: r.amount } },
        data: {
          reservedAmount: { decrement: r.amount },
          withdrawnAmount: { increment: r.amount }
        }
      });
      if (walletUpdated.count !== 1) {
        throw new AppError(409, 'Wallet reserved balance is out of sync. Please contact support.');
      }
      await tx.walletTransaction.create({
        data: {
          walletId: r.walletId,
          withdrawalId: r.id,
          type: 'WITHDRAWAL_PAID',
          amount: r.amount,
          currency: r.currency,
          reference: transferReference?.trim() || `WDR-PAID-${r.id}`,
          metadata: { transferReference: transferReference?.trim() || null }
        }
      });
      return tx.withdrawalRequest.findUniqueOrThrow({
        where: { id },
        select: SAFE_WITHDRAWAL_SELECT
      });
    }

    throw new AppError(409, 'Invalid withdrawal status transition.');
  });
};
