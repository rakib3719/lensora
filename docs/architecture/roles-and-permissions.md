# Lensora — Roles and Permissions

## Three MVP Roles

1. **`CREATOR`**: Browses approved studios, creates 10-minute slot holds, completes Stripe sandbox checkout, downloads PDF receipts, manages favourites/cancellations, and leaves 1 review per `COMPLETED` booking.
2. **`STUDIO_OWNER`**: Submits `StudioOwnerProfile` for Admin approval, manages owned studios/rooms/galleries/equipment/availability/slots, tracks bookings, handles check-in (`CHECKED_IN`) & completion (`COMPLETED`), and views studio revenue/occupancy.
3. **`ADMIN`**: Controlled via seed (`prisma/seed.ts`); manages user roles & blocking, approves/rejects owners and studio listings, suspends studios, manages categories/facilities/featured flags, monitors bookings/payments/refunds, moderates reviews, and logs privileged actions (`AuditLog`).

## Security Invariants

- Public registration may only assign `CREATOR` or pending `STUDIO_OWNER` — never `ADMIN`.
- Every protected endpoint verifies JWT validity **and** checks live `User.status === 'ACTIVE'` and current `User.role` against the database.
- Ownership is derived from authenticated `userId` and scoped through parent records (`Studio.ownerId`, `Booking.creatorId`).
- Blocked users (`UserStatus.BLOCKED`) lose private API access immediately.
- Frontend route guards protect UX only; the backend enforces all authorization.
