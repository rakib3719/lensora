import { Router, type Request, type Response } from 'express';

import config from '../config';
import adminUsersRouter from '../modules/admin-users/admin-users.route';
import authRouter from '../modules/auth/auth.route';
import bookingsRouter from '../modules/bookings/bookings.route';
import paymentsRouter from '../modules/payments/payments.route';
import walletsRouter from '../modules/wallets/wallets.route';
import adminStudiosRouter from '../modules/studios/admin-studios.route';
import categoriesRouter from '../modules/studios/categories.route';
import facilitiesRouter from '../modules/studios/facilities.route';
import ownerStudiosRouter from '../modules/studios/owner-studios.route';
import publicStudiosRouter from '../modules/studios/public-studios.route';
import uploadsRouter from '../modules/users/uploads.route';
import usersRouter from '../modules/users/users.route';
import sendResponse from '../utils/sendResponse';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Lensora API v1 is running.',
    data: {
      service: 'lensora-backend',
      version: 'v1',
      timezone: config.app.timezone,
      currency: config.app.defaultCurrency
    }
  });
});

router.use('/auth', authRouter);
router.use('/categories', categoriesRouter);
router.use('/facilities', facilitiesRouter);
router.use('/users', usersRouter);
router.use('/uploads', uploadsRouter);
router.use('/studios', publicStudiosRouter);
router.use('/bookings', bookingsRouter);
router.use('/payments', paymentsRouter);
router.use('/wallets', walletsRouter);
router.use('/owner/studios', ownerStudiosRouter);
router.use('/admin/users', adminUsersRouter);
router.use('/admin/studios', adminStudiosRouter);

export default router;
