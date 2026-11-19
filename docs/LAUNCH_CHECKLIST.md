# Twiddl535 Launch Checklist

This checklist must be completed before promoting to production. It is not a
guarantee of vulnerability-free software — it documents which checks were run
and their results.

> **WARNING**: Do not describe the application as "completely secure" or
> "vulnerability-free." State precisely which checks were run, their results,
> and what still requires independent review.

## Pre-Launch (Staging)

### Code Quality

- [ ] `npm run lint` — 0 errors (warnings acceptable; document them)
- [ ] `npm run typecheck` — 0 errors
- [ ] `npm run test` — all tests pass
- [ ] `npm run build` — production build succeeds
- [ ] `npm audit` — review all vulnerabilities; document high/critical findings

### Security

- [ ] RLS policies reviewed against migration files (tests/rls/)
- [ ] Route authorization verified (tests/security/route-authorization.test.ts)
- [ ] Answer/schedule secrecy verified (tests/security/answer-secrecy.test.ts)
- [ ] Input validation verified on all mutating routes (tests/security/input-validation.test.ts)
- [ ] Service-role key absent from client bundles (tests/security/service-role-key.test.ts)
- [ ] No `NEXT_PUBLIC_` env var contains a secret
- [ ] Secure headers configured (middleware.ts: CSP, HSTS, X-Frame-Options, etc.)
- [ ] Auth callback allowlist configured
- [ ] Rate limiting on all mutating routes
- [ ] Admin endpoints require `admin_memberships` check (not profile metadata)
- [ ] Guest session credentials hashed server-side (not stored in plaintext)
- [ ] Logging redacts secrets/PII (lib/logging.ts)

### Database

- [ ] All migrations applied to staging Supabase project
- [ ] Migration 0004 applied (user_daily_results tracking columns)
- [ ] Migration 0003 applied (roster_verification_checks + unique index)
- [ ] RLS enabled on all tables (default deny)
- [ ] `admin_memberships` bootstrapped with the first admin user
- [ ] `congress_cycles` row for 120th Congress created (effective 2027-01-03)

### Configuration

- [ ] `.env.local` / staging env vars set (no real values in Git)
- [ ] `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` set
- [ ] `SUPABASE_SERVICE_ROLE_KEY` set (server-only, not in `NEXT_PUBLIC_`)
- [ ] `BREVO_SMTP_*` credentials set (server-only)
- [ ] `GUEST_SESSION_SECRET` set (32+ random chars)
- [ ] `CRON_SECRET` set (32+ random chars)
- [ ] `ADMIN_BOOTSTRAP_EMAIL` set
- [ ] `AUTH_CALLBACK_ALLOWLIST` set to staging URL
- [ ] `NODE_ENV=staging`

### Functionality

- [ ] Magic-link sign-in works (Brevo SMTP)
- [ ] Guest session creation works
- [ ] Daily puzzle loads without revealing answer
- [ ] Guess submission, limits, photo clue sequence work
- [ ] Game finalization writes result correctly
- [ ] Streak calculation correct (win increases, miss/loss resets)
- [ ] Archive play does not affect streaks
- [ ] Guest history transfer works with consent
- [ ] Share payload contains no answer/name/photo
- [ ] Admin bootstrap script runs
- [ ] Admin approve/reject roster changes works
- [ ] Admin approval email sent only for new pending items
- [ ] Cron roster-check route protected by CRON_SECRET

### Deployment

- [ ] Staging environment tested end-to-end
- [ ] Vercel production project configured
- [ ] Production Supabase project provisioned (separate from staging)
- [ ] Production env vars set in Vercel
- [ ] Custom domain configured (if applicable)
- [ ] SSL/TLS enabled (Vercel automatic)

## Launch Day

- [ ] Deploy to production via Vercel
- [ ] Smoke test: health endpoint returns `{"status":"ok"}`
- [ ] Smoke test: sign in via magic link works
- [ ] Smoke test: daily puzzle loads and game is playable
- [ ] Monitor application errors (Vercel logs)
- [ ] Monitor scheduled job failures (Supabase Cron logs)
- [ ] Monitor email delivery failures (Brevo logs)
- [ ] Monitor database capacity (Supabase dashboard)

## Post-Launch

- [ ] 24-hour review: no critical errors in logs
- [ ] 7-day review: schedule independent security review
- [ ] Plan `npm audit` cadence (weekly)
- [ ] Plan secret rotation (annually or on compromise)

## What Still Requires Independent Review

- Full RLS policy review against direct API/database access
- Penetration test of auth, guess submission, and admin endpoints
- CSP compatibility with all frontend features
- Dependency vulnerability assessment beyond `npm audit`
- Accessibility audit (WCAG 2.1 AA)

## Rollback Procedure

1. Revert application code via `git revert` or redeploy previous commit.
2. Database rollback: apply migration DOWN sections in reverse order.
3. Rotate secrets immediately if any credential is suspected compromised.
4. Communicate incident per `docs/INCIDENT_RESPONSE.md`.
