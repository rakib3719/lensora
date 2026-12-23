import { Router } from 'express';

import {
  requireApprovedOwner,
  verifyAdmin,
  verifyAuth,
  verifyCreator,
  verifyStudioOwner
} from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import {
  cancelBooking,
  downloadBookingReceipt,
  getAdminBookings,
  getBookingDetails,
  getMyBookings,
  getOwnerBookings,
  holdBookingSlots
} from './bookings.controller';
import {
  bookingIdParamSchema,
  cancelBookingSchema,
  createBookingHoldSchema,
  listBookingsQuerySchema
} from './bookings.validation';

const bookingsRouter = Router();

bookingsRouter.use(verifyAuth);

bookingsRouter.post(
  '/hold',
  verifyCreator,
  validateRequest(createBookingHoldSchema),
  holdBookingSlots
);
bookingsRouter.get('/my', verifyCreator, validateRequest(listBookingsQuerySchema), getMyBookings);
bookingsRouter.get(
  '/owner',
  verifyStudioOwner,
  requireApprovedOwner,
  validateRequest(listBookingsQuerySchema),
  getOwnerBookings
);
bookingsRouter.get(
  '/admin',
  verifyAdmin,
  validateRequest(listBookingsQuerySchema),
  getAdminBookings
);

bookingsRouter.get('/:bookingId', validateRequest(bookingIdParamSchema), getBookingDetails);
bookingsRouter.post('/:bookingId/cancel', validateRequest(cancelBookingSchema), cancelBooking);
bookingsRouter.get(
  '/:bookingId/receipt',
  validateRequest(bookingIdParamSchema),
  downloadBookingReceipt
);

export default bookingsRouter;
