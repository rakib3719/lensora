import type { Request, Response } from 'express';
import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { getOwnerWallet, requestWithdrawal, reviewWithdrawal } from './wallets.service';
export const myWallet = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const q = req.query as { page?: string; limit?: string };
  const data = await getOwnerWallet(req.user.userId, Number(q.page ?? 1), Number(q.limit ?? 20));
  sendResponse(res, { statusCode: 200, success: true, message: 'Wallet retrieved.', data });
});
export const createWithdrawal = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const body = req.body as { amount: number; bankDetails: string };
  const data = await requestWithdrawal(req.user.userId, body.amount, body.bankDetails);
  sendResponse(res, { statusCode: 201, success: true, message: 'Withdrawal requested.', data });
});
export const review = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const body = req.body as {
    action: 'APPROVE' | 'REJECT' | 'PAID';
    note?: string;
    transferReference?: string;
  };
  const data = await reviewWithdrawal(
    req.user.userId,
    String(req.params.withdrawalId),
    body.action,
    body.note,
    body.transferReference
  );
  sendResponse(res, { statusCode: 200, success: true, message: 'Withdrawal updated.', data });
});
