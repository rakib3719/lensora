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
  holdBookingSlots,
  requestCancellationRefund,
  reviewCancellationRefund,
  updateOwnerBookingStatus
} from './bookings.controller';
import {
  bookingIdParamSchema,
  cancelBookingSchema,
  createBookingHoldSchema,
  listBookingsQuerySchema,
  ownerBookingStatusSchema,
  reviewCancellationSchema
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
bookingsRouter.patch(
  '/:bookingId/status',
  verifyStudioOwner,
  requireApprovedOwner,
  validateRequest(ownerBookingStatusSchema),
  updateOwnerBookingStatus
);
bookingsRouter.post(
  '/:bookingId/cancellation-request',
  verifyStudioOwner,
  requireApprovedOwner,
  validateRequest(cancelBookingSchema),
  requestCancellationRefund
);
bookingsRouter.post(
  '/:bookingId/cancellation-review',
  verifyAdmin,
  validateRequest(reviewCancellationSchema),
  reviewCancellationRefund
);
bookingsRouter.get(
  '/:bookingId/receipt',
  validateRequest(bookingIdParamSchema),
  downloadBookingReceipt
);

export default bookingsRouter;
