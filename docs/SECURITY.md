# Security Overview

## Design principles

- Security is a design requirement, not a final checklist.
- Row Level Security (RLS) on every exposed table — default deny.
- Never expose service-role key, Brevo API key, or admin secrets to the browser.
- Never trust client-supplied answers, dates, guess counts, streaks, roles, or result status — all validated server-side.
- Never send the daily answer, unpublished schedule, or future randomized order to the client.
- Admin authorization checked server-side on every privileged operation; never based on user-editable profile metadata.

## Baseline controls implemented (Phase 1)

- Secure headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, CSP.
- HSTS enforced in production.
- Auth callback URLs validated against an explicit allowlist.
- Structured logging that redacts secrets/PII.
- `.env*` gitignored; `.env.example` contains no real values.
- CI runs lint, typecheck, tests, and build on every PR.

## To be implemented in later phases

- RLS policies per role (Phase 2).
- Rate limiting enforcement on routes (Phase 2+).
- Guest session credential hashing (Phase 2).
- Automated security tests for RLS, authorization, input validation, answer secrecy (Phase 2).
- Secret scanning in CI (Phase 6).
- Incident response and secret rotation procedure (Phase 6).

## What still needs independent review

- Full RLS policy review against direct API/database access.
- Penetration test of auth, guess submission, and admin endpoints.
- Dependency vulnerability audit (`npm audit`).
- CSP compatibility with all frontend features.