# Lensora — Payment Workflow

## Design Principles

- **Server-Owned Quote:** Checkout reads the active `PENDING` `Booking` (`expiresAt > NOW()`) and creates a `Payment` record (`status = PENDING`, unique `paymentReference`) using the server-stored `totalAmount` and `currency`.
- **Provider Calls Outside DB Transactions:** Never hold a PostgreSQL transaction open while calling Stripe's HTTP API. Create the `Payment` attempt first, call Stripe Checkout Sessions with an idempotency key, then store `providerSessionId`.
- **Explicit Expiration Alignment:** Align Stripe Checkout `expires_at` with Stripe's supported limits and handle the gap where a hosted checkout session outlives the 10-minute hold via explicit reconciliation.

## Webhook Fulfillment & Idempotency

1. **Raw Body Verification:** The Stripe webhook route must receive the unparsed raw request body (`express.raw({ type: 'application/json' })`) *before* `express.json()` and verify `stripe-signature` with `config.stripe.webhookSecret`.
2. **Atomic Event Deduplication:** Insert `(provider, providerEventId)` into `PaymentEvent`. If a unique constraint (`P2002`) occurs, return `200` idempotently without re-fulfilling.
3. **Strict Verification Checks:** Confirm `payment_status === 'paid'`, matching `providerSessionId` / `paymentReference`, matching `amount` and `currency`, and valid booking linkage.
4. **Confirmation Transaction:**
   - If booking is `PENDING` and all its held slots still belong to it (`currentBookingId === booking.id`), mark `Payment = PAID` (`paidAt`, `providerPaymentId`), `Booking = CONFIRMED` (`confirmedAt`), `Slot = BOOKED` (`heldUntil = null`), and enqueue confirmation email/notification.
   - If the hold already expired and slots were reassigned (`EXPIRED` or conflicting), record `Payment = PAID` and flag for reconciliation / refund review—**never** displace another user's valid booking.
5. **Failure & Out-of-Order Events:** Failed/expired events cannot downgrade an already `PAID` payment or `CONFIRMED` booking.

## PDF Receipts & History

- Creators can view their payment history and download PDF receipts generated from stored `Booking`, `BookingSlot`, `BookingEquipment`, and `Payment` snapshots (authorized by ownership or `ADMIN`).
- Studio Owners view payments/earnings for owned studios; Admins monitor all payments and process eligible refunds (`REFUNDED` / `PARTIALLY_REFUNDED`).
