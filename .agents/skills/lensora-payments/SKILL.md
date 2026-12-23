---
name: lensora-payments
description: "Implement Lensora Stripe sandbox checkout, verified payments, expiry reconciliation, refunds, email confirmation and downloadable receipts."
---

# lensora-payments

- Inspect installed Stripe SDK and test configuration. Use a server-owned active hold and immutable quote. Create one recoverable payment attempt per checkout with provider idempotency. Keep provider calls outside DB transactions. Store session ID, booking ID, amount and currency. Verify currency support for the test account. Never silently relabel currency.
- Treat the 10-minute hold as application state. Check current Stripe Checkout expiration limits before choosing expires_at. If the hosted session outlives the hold, explicitly expire the open session on timeout, reconcile its status and handle races. Never assume a browser countdown stops money movement.
- Verify the raw body and signature before handling events. Check environment, provider identifiers, amount, currency, booking linkage and actual paid status. Handle delayed methods when enabled. Atomically deduplicate event ID and enforce one fulfillment per payment/booking. Lock inventory in the booking service order. Only confirm an eligible owned hold. Late success or duplicate charges go to reconciliation or refund review without displacing other reservations. Failed events cannot undo paid status.
- Persist payment, booking confirmation and deduplicated outbox job together. Retry email independently. Generate PDF receipts from stored line items, dates, transaction reference and totals. Authorize every download. Show creator history and admin payment reconciliation. A redirect is only a status page.
- Exercise valid payment, failed, expired, wrong amount, invalid signature, duplicate delivery, out-of-order events, email failure and late payment. Use test fixtures only.
