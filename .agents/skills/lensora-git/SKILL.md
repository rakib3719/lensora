---
name: lensora-git
description: >-
  Enforce safe Git hygiene, meaningful commit conventions, secret protection,
  and repository integrity for Lensora. Use when checking git status, staging
  files, preparing commit messages, inspecting diffs, or handling Git workflows.
---

# Lensora Git

Keep the Lensora repository clean, secure, and well-structured without exposing secrets or creating unwanted commits, pushes, or nested Git submodules.

## Activation Conditions

Activate this skill when:
- Inspecting repository state (`git status`, `git diff`, `git log`).
- Staging files, preparing commit messages, or resolving `.gitignore` / submodule issues.
- The user explicitly asks to commit or push changes.

## Actionable Instructions

1. **Permission Gate (Mandatory)**:
   - **NEVER** run `git commit`, `git push`, `git reset --hard`, or `git push --force` unless the user explicitly asks you to commit or push.
   - Read-only checks (`git status`, `git diff`, `git log`, `git check-ignore`) are always safe.
2. **Protect Secrets & Ignored Files**:
   - Before staging or suggesting a commit, verify `git status --short` and `git diff` contain **zero** `.env`, `.env.*` (except templates `.env.example` / `env.example`), API keys, private keys (`*.pem`, `*.key`, `*.p12`), `node_modules/`, `.next/`, `dist/`, `uploads/`, or `.DS_Store`.
   - If a sensitive file is accidentally tracked, advise removing it from the index (`git rm --cached <file>`) and rotating any exposed credential immediately.
3. **Prevent Nested Repo / Gitlink Issues**:
   - Confirm neither `frontend/` nor `backend/` introduces an unintended `.git/` folder if tracked from the root repository (a `160000` gitlink breaks GitHub folder browsing). Keep root `.gitignore` and app `.gitignore` files aligned.
4. **Respect Pre-Commit Tooling**:
   - Note that `frontend/.husky/pre-commit` and `frontend/package.json` (`lint-staged`) run `eslint --fix` and `prettier --write` on staged frontend files. Ensure frontend lint/format passes before committing.
5. **Meaningful Commit Conventions**:
   - Use concise, imperative Conventional Commit subjects scoped to the app or area when preparing commits:
     - `feat(booking): enforce atomic 10-minute slot holds`
     - `fix(api): return 409 on overlapping room availability`
     - `chore(skills): consolidate workspace rules and skills`
   - Group logical vertical-slice changes cleanly; avoid mixing unrelated formatting churn with feature edits.

## Examples

```bash
# Safe pre-commit inspection workflow (run before any user-approved commit)
git status --short
git ls-files --stage | grep "^160000" || echo "No unintended gitlinks"
git diff --stat
```

## Verification Checklist

- [ ] No `git commit` or `git push` executed without explicit user instruction.
- [ ] `git status` and `git diff` reviewed; zero secrets, `.env` files, or build artifacts staged.
- [ ] Zero unintended `160000` submodule gitlinks in `git ls-files --stage`.
- [ ] Proposed or created commit message follows Conventional Commits (`type(scope): summary`).
