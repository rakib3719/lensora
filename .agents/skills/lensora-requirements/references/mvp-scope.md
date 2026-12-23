# Lensora — MVP Scope & Classification

## 1. Mandatory Assignment Requirements

- Next.js frontend + Express.js backend + PostgreSQL database (separate client and server repositories).
- Email/password authentication + Google authentication + JWT-protected private APIs + protected frontend routes.
- Role-based authorization for 3 roles (`CREATOR`, `STUDIO_OWNER`, `ADMIN`) with 3 dedicated dashboards.
- Admin user management (blocking/unblocking users, changing roles, approving owners and studios).
- Complete CRUD for studios and hourly slots with strict ownership validation.
- Server-side search, filtering, sorting, and pagination.
- Client-side and server-side validation (Zod).
- Complete hourly booking workflow with atomic double-booking prevention and booking status lifecycle.
- Server-verified Stripe sandbox payments, payment history, and admin payment monitoring.
- Responsive design with loading, empty, and error states.
- Meaningful Git commits, professional README, and deployment readiness.

## 2. Core MVP Features

- Multi-studio management per approved `STUDIO_OWNER`, each with at least one `StudioRoom` (extensible to multiple rooms).
- Public discovery showing only `APPROVED` and `isActive` studios owned by `APPROVED`, unblocked owners.
- Consecutive hourly slot booking, 10-minute temporary slot holds, safe expired-hold release, dynamic equipment add-ons, and server-calculated totals.
- Owner check-in, booking completion, studio earnings/occupancy views, and weekly availability rules + maintenance blocks.
- Verified reviews (one per `COMPLETED` booking), categories, facilities, audit logs, and cancellation workflows.

## 3. Bonus Features

- Email notifications (booking confirmation, password reset, status alerts).
- Cloud image uploads (studio cover + ordered gallery + user avatar).
- Downloadable PDF receipts with stored line-item snapshots.
- Real-time availability updates (live slot state refresh / SSE or WebSocket transport).
- TanStack Query caching, normalized keys, and optimistic/targeted invalidation.
- Smart consecutive slot recommendations (nearest open contiguous window on conflict).
- Automatic slot expiration reclamation (on-demand + scheduled cleanup).
- Interactive availability calendar, dynamic equipment pricing, favourite studios, and revenue analytics.

## 4. Future Enhancements (Out of Current Phase / Post-MVP)

- Fourth manager/staff sub-role (explicitly deferred unless requested).
- Automated Stripe Connect split payouts to Studio Owners.
- Automated platform commission/cancellation fee deduction rules (must be explicitly configured first).
- Multi-currency FX conversion and automated tax invoicing.

## 5. Documented Assumptions Requiring Confirmation

- **A1 (Cancellation & Refunds):** Cancellation windows, fee percentages, and automatic vs admin-reviewed refund triggers are not fixed; Phase 01 models `cancellationReason` and `REFUNDED`/`PARTIALLY_REFUNDED` statuses without assuming a fixed percentage (Rule #24).
- **A2 (Default Room Creation):** Every Studio has at least one `StudioRoom`. Single-room studios automatically provision a default room so slot/booking foreign keys remain uniform while supporting multi-room expansion.
- **A3 (Currency Support with Stripe):** Default marketplace display currency is `BDT` (`DEFAULT_CURRENCY=BDT`). Before live Stripe checkout testing, confirm Stripe test account currency settlement support (BDT vs USD test fallback—never silently relabel currency).
- **A4 (Owner Approval Gate):** A `STUDIO_OWNER` must have `StudioOwnerProfile.verificationStatus = APPROVED` and `User.status = ACTIVE` before their studios can be published (`APPROVED`).
