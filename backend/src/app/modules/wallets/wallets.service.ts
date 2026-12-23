import crypto from 'node:crypto';
import { getPrismaClient } from '../../../lib/prisma';
import AppError from '../../errors/AppError';

const encrypt = (value: string) => {
  const key = crypto
    .createHash('sha256')
    .update(process.env.JWT_ACCESS_SECRET ?? '')
    .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  return `${iv.toString('base64')}:${Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]).toString('base64')}:${cipher.getAuthTag().toString('base64')}`;
};
export const getOwnerWallet = async (ownerId: string, page: number, limit: number) => {
  const p = getPrismaClient();
  const wallet = await p.ownerWallet.upsert({
    where: { ownerId },
    create: { ownerId, currency: 'USD' },
    update: {}
  });
  const [transactions, total, withdrawals] = await Promise.all([
    p.walletTransaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    }),
    p.walletTransaction.count({ where: { walletId: wallet.id } }),
    p.withdrawalRequest.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      take: limit
    })
  ]);
  return {
    wallet,
    transactions,
    withdrawals,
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
    const reserved = await tx.ownerWallet.updateMany({
      where: { id: wallet.id, availableAmount: { gte: amount } },
      data: { availableAmount: { decrement: amount }, reservedAmount: { increment: amount } }
    });
    if (reserved.count !== 1) throw new AppError(409, 'Insufficient available balance.');
    const request = await tx.withdrawalRequest.create({
      data: {
        ownerId,
        walletId: wallet.id,
        amount,
        currency: 'USD',
        encryptedBankDetails: encrypt(bankDetails)
      }
    });
    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        withdrawalId: request.id,
        type: 'WITHDRAWAL_RESERVED',
        amount,
        currency: 'USD',
        reference: `WDR-${request.id}`
      }
    });
    return request;
  });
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
    if (action === 'APPROVE' && r.status === 'PENDING')
      return tx.withdrawalRequest.update({
        where: { id },
        data: { status: 'APPROVED', reviewedById: adminId, reviewedAt: new Date() }
      });
    if (action === 'REJECT' && ['PENDING', 'APPROVED'].includes(r.status)) {
      await tx.ownerWallet.update({
        where: { id: r.walletId },
        data: { availableAmount: { increment: r.amount }, reservedAmount: { decrement: r.amount } }
      });
      await tx.walletTransaction.create({
        data: {
          walletId: r.walletId,
          withdrawalId: r.id,
          type: 'WITHDRAWAL_RELEASED',
          amount: r.amount,
          currency: r.currency,
          reference: `WDR-RELEASE-${r.id}`
        }
      });
      return tx.withdrawalRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          rejectionReason: note ?? 'Rejected by admin',
          reviewedById: adminId,
          reviewedAt: new Date()
        }
      });
    }
    if (action === 'PAID' && r.status === 'APPROVED') {
      await tx.ownerWallet.update({
        where: { id: r.walletId },
        data: { reservedAmount: { decrement: r.amount }, withdrawnAmount: { increment: r.amount } }
      });
      await tx.walletTransaction.create({
        data: {
          walletId: r.walletId,
          withdrawalId: r.id,
          type: 'WITHDRAWAL_PAID',
          amount: r.amount,
          currency: r.currency,
          reference: transferReference ?? `WDR-PAID-${r.id}`
        }
      });
      return tx.withdrawalRequest.update({
        where: { id },
        data: { status: 'PAID', paidAt: new Date(), reviewedById: adminId, reviewedAt: new Date() }
      });
    }
    throw new AppError(409, 'Invalid withdrawal status transition.');
  });
};
