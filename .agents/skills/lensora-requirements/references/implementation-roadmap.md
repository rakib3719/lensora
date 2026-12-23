# Lensora — Implementation Roadmap

Follow a strict vertical-slice progression after Phase 01:

1. **Phase 01 — Project Foundation & Database Architecture (Current):**
   - Requirements skill, centralized Zod env/config, Neon PostgreSQL + Prisma 7 schema, Express health/readiness foundation, diagnostic `npm run check`, and architecture documentation.
2. **Phase 02 — Identity, Authentication & Access Control:**
   - Email/password & Google OAuth, JWT issuance/refresh, `BLOCKED` user & role revocation checks, Admin seed, Studio Owner verification workflow, and Admin user management APIs/UI.
3. **Phase 03 — Studio Catalog, Moderation & Public Discovery:**
   - Categories & facilities, owner-scoped Studio/Room/Equipment/Image CRUD, Admin listing approval/suspension/featuring, Lensora dark homepage (`docs/lensora/homepage.png`), Explore URL filters, Studio detail page, and Favourites.
4. **Phase 04 — Availability, Consecutive Slots & Atomic Booking Holds:**
   - Weekly rules, hourly slot generation, maintenance blocks, transactional 10-minute holds, smart consecutive slot suggestions on `409`, expired-hold reclamation, and concurrency race tests.
5. **Phase 05 — Stripe Sandbox Payments, Webhooks, Receipts & Real-Time Updates:**
   - Server-quoted Checkout Sessions, raw-body webhook verification & `PaymentEvent` idempotency, late-payment reconciliation, email confirmations, PDF receipt downloads, and live availability refresh.
6. **Phase 06 — Three Dashboards, Reviews, Analytics & Final QA:**
   - Complete Creator, Studio Owner (check-in, completion, revenue/occupancy), and Admin (cancellations, refunds, moderation, audit logs, analytics) dashboards + end-to-end QA and deployment verification.
