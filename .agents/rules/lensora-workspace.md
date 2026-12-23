---
trigger: always_on
description: Lensora workspace rule for Google Antigravity and Codex compatibility. Enforces reading AGENTS.md, using consolidated skills under .agents/skills/, and preserving the Lensora design system.
---

# Lensora Workspace Rule

1. **Read Root Instructions First**: Before planning or modifying code, read [AGENTS.md](../../AGENTS.md) at the repository root and follow all Lensora workspace rules (work from the parent of `frontend/` and `backend/`, keep `frontend/` and `backend/` independent, use UTC for storage, `Asia/Dhaka` for display, and integer minor units with explicit currency for money).
2. **Use Consolidated Skills in `.agents/skills/`**: Consult `lensora-requirements` first for MVP scope, roles, permissions, and business rules, then load the relevant domain/engineering `SKILL.md` files before starting work:
   - **Requirements & Roadmap**: `lensora-requirements`
   - **Domain & Platform**: `lensora-design`, `lensora-web`, `lensora-api`, `lensora-access`, `lensora-booking`, `lensora-payments`, `lensora-qa`
   - **Engineering Standards**: `lensora-architecture`, `lensora-clean-code`, `lensora-debugging`, `lensora-testing`, `lensora-git`
   - **External References**: `vercel-react-best-practices`, `web-design-guidelines`, `prisma-client-api`, `stripe-best-practices`
3. **Preserve the Lensora Design System**: For any UI or styling work, follow `lensora-design` and inspect `docs/lensora/homepage.png` first. Preserve the dark editorial palette (`#090909` canvas, `#151311` raised surface, `#38332F` line, `#FAF7F2` text, `#C3BDB7` muted, `#FF7000` accent), typography hierarchy, and responsive layouts—do not revert visual pages to the starter light template defaults.
4. **Enforce Engineering & Security Guardrails**:
   - Follow installed framework versions (`Next.js 16` / `React 19` / `Tailwind CSS 4` / `TanStack Query 5` / `Vitest 4` in `frontend/`; `Express 5` / `TypeScript` / `Prisma 7` with `@prisma/adapter-pg` / `Zod 4` / `Jest 30` in `backend/`).
   - Keep strict TypeScript (`strict: true`), modular separation of concerns, and no unnecessary complexity.
   - Never commit or expose `.env` files, secrets, or credentials, and never run `git commit` or `git push` automatically without explicit user permission.
   - Before finishing code changes, run each affected app's actual `lint`, typecheck, `test`, and `build` scripts and report exact results without modifying `frontend/` or `backend/` unnecessarily.
