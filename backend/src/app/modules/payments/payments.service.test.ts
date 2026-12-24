const mockCreateSession = jest.fn();
const mockRetrieveSession = jest.fn();

jest.mock('stripe', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    checkout: {
      sessions: {
        create: mockCreateSession,
        retrieve: mockRetrieveSession
      }
    }
  }))
}));

import * as configModule from '../../config';
import * as prismaLib from '../../../lib/prisma';
import { createStripeCheckoutForBooking } from './payments.service';

describe('createStripeCheckoutForBooking', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    mockCreateSession.mockReset();
    mockRetrieveSession.mockReset();
  });

  it('returns the existing open Checkout URL when a creator retries an abandoned payment', async () => {
    const payment = {
      id: 'a5af188a-0155-4964-b4e6-1bd3274b0c9a',
      paymentReference: 'PAY-LNS-RETRY-01',
      providerSessionId: 'cs_test_existing_open_session',
      status: 'PENDING'
    };
    const booking = {
      id: 'booking-retry-01',
      bookingReference: 'LNS-RETRY01',
      creatorId: 'creator-01',
      status: 'PENDING',
      duration: 2,
      hourlyRate: 250000,
      subtotal: 500000,
      equipmentTotal: 0,
      totalAmount: 500000,
      currency: 'USD',
      creator: { email: 'creator@lensora.test' },
      room: { name: 'Studio A', studio: { name: 'Lensora Studio', area: 'Banani' } },
      bookingEquipments: [],
      bookingSlots: [{ slotId: 'slot-01', slot: { status: 'AVAILABLE' } }],
      payments: [payment]
    };

    jest.spyOn(configModule, 'requireStripeConfig').mockReturnValue({
      STRIPE_SECRET_KEY: 'sk_test_51mocksecretkey000000000000000000000',
      STRIPE_WEBHOOK_SECRET: 'whsec_test_mock_secret_000000000000000'
    });
    jest.spyOn(prismaLib, 'getPrismaClient').mockReturnValue({
      booking: { findUnique: jest.fn().mockResolvedValue(booking) },
      payment: { create: jest.fn(), update: jest.fn(), updateMany: jest.fn() }
    } as never);
    mockRetrieveSession.mockResolvedValue({
      id: payment.providerSessionId,
      status: 'open',
      payment_status: 'unpaid',
      url: 'https://checkout.stripe.test/c/pay/cs_test_existing_open_session'
    });

    await expect(createStripeCheckoutForBooking('creator-01', booking.id)).resolves.toEqual({
      checkoutUrl: 'https://checkout.stripe.test/c/pay/cs_test_existing_open_session',
      sessionId: payment.providerSessionId,
      paymentId: payment.id,
      paymentReference: payment.paymentReference
    });
    expect(mockRetrieveSession).toHaveBeenCalledWith(payment.providerSessionId);
    expect(mockCreateSession).not.toHaveBeenCalled();
  });
});
