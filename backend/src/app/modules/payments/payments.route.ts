import { Router } from 'express';

import { verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import {
  createCheckoutSession,
  paymentHistory,
  verifyCheckoutSession
} from './payments.controller';
import {
  createCheckoutSchema,
  paymentHistorySchema,
  verifyCheckoutSessionSchema
} from './payments.validation';

const paymentsRouter = Router();

paymentsRouter.use(verifyAuth);

paymentsRouter.post('/checkout', validateRequest(createCheckoutSchema), createCheckoutSession);
paymentsRouter.get('/history', validateRequest(paymentHistorySchema), paymentHistory);
paymentsRouter.post(
  '/verify-session',
  validateRequest(verifyCheckoutSessionSchema),
  verifyCheckoutSession
);

export default paymentsRouter;
