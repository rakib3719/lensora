import { Router } from 'express';

import { verifyAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { createCheckoutSession, verifyCheckoutSession } from './payments.controller';
import { createCheckoutSchema, verifyCheckoutSessionSchema } from './payments.validation';

const paymentsRouter = Router();

paymentsRouter.use(verifyAuth);

paymentsRouter.post('/checkout', validateRequest(createCheckoutSchema), createCheckoutSession);
paymentsRouter.post(
  '/verify-session',
  validateRequest(verifyCheckoutSessionSchema),
  verifyCheckoutSession
);

export default paymentsRouter;
