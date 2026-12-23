import type { Request, Response } from 'express';

import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  cancelAuthorizedBooking,
  createBookingHold,
  generateAuthorizedBookingReceiptPdf,
  getAuthorizedBookingById,
  listAdminBookings,
  listCreatorBookings,
  listOwnerBookings
} from './bookings.service';
import {
  listBookingsQuerySchema,
  type CancelBookingInput,
  type CreateBookingHoldInput
} from './bookings.validation';

export const holdBookingSlots = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const booking = await createBookingHold(req.user.userId, req.body as CreateBookingHoldInput);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message:
      'Booking is pending payment. Availability will be checked again when payment is verified.',
    data: booking
  });
});

export const getMyBookings = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const query = listBookingsQuerySchema.shape.query.parse(req.query);
  const result = await listCreatorBookings(req.user.userId, query);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Your bookings retrieved successfully.',
    meta: result.meta,
    data: result.bookings
  });
});

export const getOwnerBookings = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const query = listBookingsQuerySchema.shape.query.parse(req.query);
  const result = await listOwnerBookings(req.user.userId, query);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Studio bookings retrieved successfully.',
    meta: result.meta,
    data: result.bookings
  });
});

export const getAdminBookings = catchAsync(async (req: Request, res: Response) => {
  const query = listBookingsQuerySchema.shape.query.parse(req.query);
  const result = await listAdminBookings(query);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Platform bookings retrieved successfully.',
    meta: result.meta,
    data: result.bookings
  });
});

export const getBookingDetails = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const booking = await getAuthorizedBookingById(String(req.params.bookingId), req.user);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Booking details retrieved successfully.',
    data: booking
  });
});

export const cancelBooking = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const body = req.body as CancelBookingInput;
  const booking = await cancelAuthorizedBooking(
    String(req.params.bookingId),
    req.user,
    body.reason
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Booking cancelled and reserved slots released.',
    data: booking
  });
});

export const downloadBookingReceipt = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const { filename, pdfBuffer } = await generateAuthorizedBookingReceiptPdf(
    String(req.params.bookingId),
    req.user
  );
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(pdfBuffer);
});
