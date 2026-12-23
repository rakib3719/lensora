import { Router } from 'express';
import {
  requireApprovedOwner,
  verifyAdmin,
  verifyAuth,
  verifyStudioOwner
} from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { createWithdrawal, myWallet, review } from './wallets.controller';
import {
  listWalletSchema,
  requestWithdrawalSchema,
  reviewWithdrawalSchema
} from './wallets.validation';
const router = Router();
router.get(
  '/me',
  verifyAuth,
  verifyStudioOwner,
  requireApprovedOwner,
  validateRequest(listWalletSchema),
  myWallet
);
router.post(
  '/withdrawals',
  verifyAuth,
  verifyStudioOwner,
  requireApprovedOwner,
  validateRequest(requestWithdrawalSchema),
  createWithdrawal
);
router.patch(
  '/withdrawals/:withdrawalId',
  verifyAuth,
  verifyAdmin,
  validateRequest(reviewWithdrawalSchema),
  review
);
export default router;
