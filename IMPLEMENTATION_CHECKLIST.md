# Implementation Checklist

## Phase 0 â€” Architecture Plan âœ… (presented, approved)

- [x] Repository audit (empty, fresh repo)
- [x] Architecture and directory structure
- [x] Database ER design
- [x] Threat model
- [x] Server-authoritative guessing + guest session design
- [x] Roster import / verification / change detection / admin approval / cycle management design
- [x] Migrations, tests, deployment, secrets, logging, rollback plan
- [x] Open questions resolved (admin email, cycle date, facts curation, photos, timezone)

## Phase 1 â€” Secure Project Foundation (in progress)

- [x] Next.js 15 + TypeScript + App Router scaffolded
- [x] ESLint + TypeScript strict mode configured
- [x] Vitest + Testing Library configured
- [x] `.env.example` with variable names/descriptions, no real values
- [x] `.gitignore` covers env files, build artifacts, credentials
- [x] `lib/env.ts` â€” Zod-validated env, fail-safe on missing config
- [x] `lib/supabase/server.ts` â€” service-role client (server-only)
- [x] `lib/supabase/client.ts` â€” anon-key client (RLS-governed)
- [x] `lib/db.ts` â€” parameterized query helper
- [x] `lib/crypto.ts` â€” token generation + hashing
- [x] `lib/logging.ts` â€” structured logging (no secrets/PII)
- [x] `lib/errors.ts` â€” safe error responses (no stack leaks)
- [x] `lib/rateLimit.ts` â€” in-memory rate limiter
- [x] `middleware.ts` â€” secure headers, CSP, HSTS, auth callback allowlist
- [x] `app/api/health/route.ts` â€” safe health check (no secrets)
- [x] `supabase/config.toml` â€” Supabase CLI config
- [x] `supabase/migrations/0001_initial_schema.sql` â€” initial schema with RLS enabled (default deny)
- [x] `.github/workflows/ci.yml` â€” lint, typecheck, test, build on PR/push
- [x] README, ENV_VARS.md, SECURITY.md, DEPLOYMENT.md
- [x] Run `npm run lint` â€” verify passes
- [x] Run `npm run typecheck` â€” verify passes
- [x] Run `npm run test` â€” verify passes
- [x] Run `npm run build` â€” verify passes

## Phase 2 â€” Database, Identity, and Access Control (planned)

- [x] RLS policies for anonymous, authenticated, admin roles
- [x] Supabase email magic-link auth
- [x] Brevo SMTP configuration (server-side)
- [x] Auth callback allowlist validation
- [x] Guest session credential issuance + hashing
- [x] Admin bootstrap script (gomoksh@gmail.com)
- [x] RLS tests (anonymous/authenticated/admin)
- [x] Service-role key absence from client bundles test

## Phase 3 â€” Core Daily Game (planned)

- [x] Game engine (server-authoritative)
- [x] Daily puzzle resolution (America/New_York from UTC server)
- [x] Guess validation, limits, photo clue sequence
- [x] Feedback calculations (state, party, chamber, age, gender, tenure)
- [x] State-border adjacency map
- [x] Configurable thresholds
- [x] Autocomplete (debounced, max 8, names only)
- [x] Game UI (responsive, accessible)
- [x] Answer reveal with curated facts

## Phase 4 â€” Roster, Admin, Cycle Management (complete)

- [x] Roster importer (congress.gov primary, fec.gov election confirmation) — services/roster/sources.ts, import.ts
- [x] Daily change detection (Supabase Cron) — services/roster/check.ts, app/api/cron/roster-check/route.ts
- [x] Admin dashboard + pending change queue — services/admin/roster-changes.ts, app/api/admin/roster/*
- [x] Brevo admin approval emails (only for new pending items) — email suppression logic, email_sent tracking
- [x] Cycle management (idempotent, no repeats) — services/roster/cycle.ts, app/api/admin/cycle/create/route.ts
- [x] Migration 0003: roster_verification_checks + daily_puzzles unique index
- [x] Env: CRON_SECRET, CONGRESS_GOV_API_KEY, ADMIN_NOTIFICATION_EMAIL

## Phase 5 â€” Profiles, Streaks, Sharing (complete)

- [x] Profile names + validation — services/profile.ts, app/api/profile/display-name/route.ts
- [x] User history, streaks, success rate — services/streaks.ts, services/history.ts
- [x] Archive play (no streak impact) — services/history.ts recordArchiveResult, app/api/game/archive/route.ts
- [x] Guest history transfer (with consent) — services/transfer.ts, app/api/guest/transfer/route.ts
- [x] Share button (Web Share API + clipboard fallback) — app/api/game/share/route.ts, AnswerReveal.tsx
- [x] PostHog events (privacy-conscious) — services/posthog.ts
- [x] Game engine supports registered users — services/game/engine.ts (userId support)
- [x] Migration 0004: user_daily_results temporary_guesses + finalized columns
- [x] Tests: streaks (8), profile validation (6) — 14 new tests

## Phase 6 â€” Hardening, QA, Launch (planned)

- [ ] RLS review via direct DB access
- [ ] Route auth/authz/validation/rate limit review
- [ ] Answer/schedule secrecy verification
- [ ] Security header / CSP review
- [ ] Dependency vulnerability audit
- [ ] Staging environment test
- [ ] Launch checklist

