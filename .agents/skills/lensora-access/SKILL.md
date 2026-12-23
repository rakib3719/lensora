---
name: lensora-access
description: "Implement or test Lensora email and Google login, JWT, Creator, Studio Owner and Admin permissions, blocking and ownership."
---

# lensora-access

- Public registration allows Creator or pending Studio Owner only. Seed an initial admin through existing private tooling. Hash passwords using the project library. Verify Google identity using the configured provider flow and map the trusted provider identifier. Prevent accidental account merging. Keep secrets server-side.
- Authenticate private APIs, validate tokens with configured issuer, audience and expiration, then check current block and role status. Apply the project session revocation strategy after block or role changes. Protect frontend routes for UX. Enforce actual permissions in server queries. Keep provider webhooks on their own verified signature path.
- Creator reads own bookings, receipts, favourites and payments. Allow one review per completed owned booking. Owner manages own studios, equipment, prices, calendar and operational bookings. Owner sees only necessary customer details. Admin manages users, role changes, suspensions, approvals, categories, bookings and transaction oversight. Log privileged actions. No fourth dashboard in MVP.
- Derive actor ID from authentication. Scope child resources through parent ownership. Allowlist writes, excluding ownerId, role, approval and paid fields from regular edit requests. Prevent accidental removal of the last active admin.
- Verify anonymous denial, blocked session, pending owner, cross-owner edits, cross-creator receipts and direct private URL loads. Assert rejected writes leave data unchanged.
