import type { Request, Response } from 'express';

import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import {
  createStripeCheckoutForBooking,
  handleStripeWebhookEvent,
  verifyStripeSessionStatusForCreator,
  listPaymentHistory
} from './payments.service';
import type { CreateCheckoutInput, VerifyCheckoutSessionInput } from './payments.validation';

export const createCheckoutSession = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const body = req.body as CreateCheckoutInput;
  const result = await createStripeCheckoutForBooking(req.user.userId, body.bookingId);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Stripe checkout session initialized.',
    data: result
  });
});

export const verifyCheckoutSession = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const body = req.body as VerifyCheckoutSessionInput;
  const booking = await verifyStripeSessionStatusForCreator({
    creatorId: req.user.userId,
    role: req.user.role,
    bookingId: body.bookingId,
    sessionId: body.sessionId
  });
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Checkout verification completed.',
    data: booking
  });
});

export const paymentHistory = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError(401, 'Authentication required.');
  const q = req.query as { page?: string; limit?: string; status?: string };
  const data = await listPaymentHistory(
    req.user,
    Number(q.page ?? 1),
    Number(q.limit ?? 20),
    q.status
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Payment history retrieved.',
    data
  });
});

export const stripeWebhook = catchAsync(async (req: Request, res: Response) => {
  const sigHeader = req.headers['stripe-signature'];
  if (typeof sigHeader !== 'string' || !sigHeader) {
    throw new AppError(400, 'Missing stripe-signature header.');
  }
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(String(req.body ?? ''), 'utf8');
  const result = await handleStripeWebhookEvent(rawBody, sigHeader);
  res.status(200).json(result);
});
