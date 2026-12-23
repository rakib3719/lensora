---
name: lensora-requirements
description: >-
  Authoritative business requirements, MVP scope, user roles, permission matrix,
  business rules, booking/payment workflows, database architecture, and roadmap
  for Lensora. Consult before planning or implementing any feature or schema change.
---

# Lensora Requirements

Authoritative product, domain, and technical requirements reference for **Lensora** — an hourly creative studio booking marketplace (Dhaka default timezone `Asia/Dhaka`, UTC database storage, integer minor-unit money with explicit currency).

## Activation Conditions

Activate this skill whenever you:
- Plan a new vertical slice, feature module, API endpoint, or UI route.
- Design or modify Prisma models, database constraints, or migrations.
- Implement authentication, role-based access control, ownership checks, or moderation.
- Build studio discovery, availability/slot management, 10-minute holds, Stripe sandbox checkout, webhooks, notifications, or dashboards.
- Audit MVP completeness, assignment deliverables, or bonus features.

## Reference Documents

Read only the specific reference files needed for your task under `references/`:

| Reference | Scope |
| :--- | :--- |
| [project-overview.md](references/project-overview.md) | Vision, studio categories, target architecture, timezone & currency standards |
| [mvp-scope.md](references/mvp-scope.md) | Mandatory assignment requirements vs Core MVP vs Bonus vs Future enhancements & assumptions |
| [user-roles.md](references/user-roles.md) | Capabilities and dashboard pages for `CREATOR`, `STUDIO_OWNER`, and `ADMIN` |
| [permission-matrix.md](references/permission-matrix.md) | Resource-level RBAC and ownership enforcement matrix |
| [business-rules.md](references/business-rules.md) | All 24 non-negotiable domain, pricing, locking, security, and timezone rules |
| [booking-workflow.md](references/booking-workflow.md) | Hourly slot model, consecutive selection, 10-minute holds, conflict handling, check-in, cancellation |
| [payment-workflow.md](references/payment-workflow.md) | Server quotes, Stripe sandbox checkout, webhook idempotency, reconciliation, refunds, receipts |
| [database-design.md](references/database-design.md) | Relational model overview, enums, integrity constraints, schema deviations & assumptions |
| [feature-checklist.md](references/feature-checklist.md) | Trackable MVP & bonus feature checklist (only mark done after tests pass) |
| [assignment-requirements.md](references/assignment-requirements.md) | Mandatory submission, repository, README, demo, and deployment readiness rules |
| [implementation-roadmap.md](references/implementation-roadmap.md) | Phased vertical-slice delivery sequence from Phase 01 foundation onward |

## Core Guardrails

1. **Three Roles Only in MVP:** `CREATOR`, `STUDIO_OWNER`, `ADMIN`. Never add a 4th manager role unless explicitly requested.
2. **Requirement Classification:** Clearly separate mandatory assignment features, core MVP, bonus features, future enhancements, and assumptions requiring confirmation.
3. **Server Authority:** Prices, totals, slot eligibility, hold expiration, payment verification, and permissions are always enforced on the server.
4. **Honest Status:** Never mark any checklist item as complete until implemented and verified with real tests.
