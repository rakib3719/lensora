# Lensora — Permission Matrix

All permissions are enforced on the backend after verifying JWT + current `User.status === ACTIVE` and `User.role`. Frontend route guards exist for UX only.

| Resource / Action | Public (Anon) | CREATOR | STUDIO_OWNER | ADMIN | Scoping / Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Register as `CREATOR` / `STUDIO_OWNER` | Allow | — | — | — | Public `ADMIN` registration forbidden |
| Browse/Search approved active studios | Allow | Allow | Allow | Allow | Must filter `status=APPROVED`, `isActive=true`, `deletedAt=null`, owner `APPROVED` & `ACTIVE` |
| Manage own profile & avatar | Deny | Allow | Allow | Allow | Actor derived from JWT `userId`; `role`/`status` excluded from edit |
| Save/Remove Favourite studios | Deny | Own | Own | Own | Scoped by `userId` |
| Create Hold & Booking | Deny | Allow | Own-excluded? (Confirm) | Allow | Must use server pricing & atomic slot lock |
| Read own Bookings & PDF Receipts | Deny | Own | Owned Studio | All | Owner sees only necessary customer details |
| Cancel Booking | Deny | Own (eligible) | Owned Studio (policy) | Any (policy) | Preserves `BookingSlot` history |
| Submit Review | Deny | Own (`COMPLETED`) | Deny | Deny | Max 1 review per completed booking |
| Submit / Update `StudioOwnerProfile` | Deny | Deny | Own | View/Moderate | Admin approves/rejects verification |
| Create / Edit / Archive Studio, Room, Gallery, Equipment | Deny | Deny | Own + Approved Owner | All (moderate) | Hard delete only if unreferenced |
| Create / Edit / Block Slots & Availability Rules | Deny | Deny | Own | Override | Cannot invalidate `BOOKED`/`HELD` slots |
| Check-in / Complete Booking | Deny | Deny | Owned Studio | Override | Transitions `CONFIRMED → CHECKED_IN → COMPLETED` |
| Manage Categories & Facilities | Read | Read | Read | Full CRUD | Admin-controlled taxonomy |
| Approve Owners / Approve & Feature Studios / Suspend | Deny | Deny | Deny | Allow | Must write `AuditLog` |
| View All Users / Change Role / Block User | Deny | Deny | Deny | Allow | Cannot block/demote last active `ADMIN`; revoke sessions on block/role change |
| Monitor All Payments / Process Refunds | Deny | Own only | Owned Studio | All | Stripe webhooks verified by signature only |
| View Platform Analytics & Audit Logs | Deny | Deny | Own Revenue | Platform-wide | Secrets and raw PII redacted from logs |
