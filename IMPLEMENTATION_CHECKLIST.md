# Implementation Checklist

## Phase 0 — Architecture Plan ✅ (presented, approved)

- [x] Repository audit (empty, fresh repo)
- [x] Architecture and directory structure
- [x] Database ER design
- [x] Threat model
- [x] Server-authoritative guessing + guest session design
- [x] Roster import / verification / change detection / admin approval / cycle management design
- [x] Migrations, tests, deployment, secrets, logging, rollback plan
- [x] Open questions resolved (admin email, cycle date, facts curation, photos, timezone)

## Phase 1 — Secure Project Foundation (in progress)

- [x] Next.js 15 + TypeScript + App Router scaffolded
- [x] ESLint + TypeScript strict mode configured
- [x] Vitest + Testing Library configured
- [x] `.env.example` with variable names/descriptions, no real values
- [x] `.gitignore` covers env files, build artifacts, credentials
- [x] `lib/env.ts` — Zod-validated env, fail-safe on missing config
- [x] `lib/supabase/server.ts` — service-role client (server-only)
- [x] `lib/supabase/client.ts` — anon-key client (RLS-governed)
- [x] `lib/db.ts` — parameterized query helper
- [x] `lib/crypto.ts` — token generation + hashing
- [x] `lib/logging.ts` — structured logging (no secrets/PII)
- [x] `lib/errors.ts` — safe error responses (no stack leaks)
- [x] `lib/rateLimit.ts` — in-memory rate limiter
- [x] `middleware.ts` — secure headers, CSP, HSTS, auth callback allowlist
- [x] `app/api/health/route.ts` — safe health check (no secrets)
- [x] `supabase/config.toml` — Supabase CLI config
- [x] `supabase/migrations/0001_initial_schema.sql` — initial schema with RLS enabled (default deny)
- [x] `.github/workflows/ci.yml` — lint, typecheck, test, build on PR/push
- [x] README, ENV_VARS.md, SECURITY.md, DEPLOYMENT.md
- [ ] Run `npm run lint` — verify passes
- [ ] Run `npm run typecheck` — verify passes
- [ ] Run `npm run test` — verify passes
- [ ] Run `npm run build` — verify passes

## Phase 2 — Database, Identity, and Access Control (planned)

- [ ] RLS policies for anonymous, authenticated, admin roles
- [ ] Supabase email magic-link auth
- [ ] Brevo SMTP configuration (server-side)
- [ ] Auth callback allowlist validation
- [ ] Guest session credential issuance + hashing
- [ ] Admin bootstrap script (gomoksh@gmail.com)
- [ ] RLS tests (anonymous/authenticated/admin)
- [ ] Service-role key absence from client bundles test

## Phase 3 — Core Daily Game (planned)

- [ ] Game engine (server-authoritative)
- [ ] Daily puzzle resolution (America/New_York from UTC server)
- [ ] Guess validation, limits, photo clue sequence
- [ ] Feedback calculations (state, party, chamber, age, gender, tenure)
- [ ] State-border adjacency map
- [ ] Configurable thresholds
- [ ] Autocomplete (debounced, max 8, names only)
- [ ] Game UI (responsive, accessible)
- [ ] Answer reveal with curated facts

## Phase 4 — Roster, Admin, Cycle Management (planned)

- [ ] Roster importer (congress.gov primary, fec.gov election confirmation)
- [ ] Daily change detection (Supabase Cron)
- [ ] Admin dashboard + pending change queue
- [ ] Brevo admin approval emails (only for new pending items)
- [ ] Cycle management (idempotent, no repeats)

## Phase 5 — Profiles, Streaks, Sharing (planned)

- [ ] Profile names + validation
- [ ] User history, streaks, success rate
- [ ] Archive play (no streak impact)
- [ ] Guest history transfer (with consent)
- [ ] Share button (Web Share API + clipboard fallback)
- [ ] PostHog events (privacy-conscious)

## Phase 6 — Hardening, QA, Launch (planned)

- [ ] RLS review via direct DB access
- [ ] Route auth/authz/validation/rate limit review
- [ ] Answer/schedule secrecy verification
- [ ] Security header / CSP review
- [ ] Dependency vulnerability audit
- [ ] Staging environment test
- [ ] Launch checklist