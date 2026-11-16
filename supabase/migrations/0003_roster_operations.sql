-- Twiddl535 — Roster operations, daily change detection, cycle management
-- Migration: 0003_roster_operations.sql
--
-- Adds:
--   roster_verification_checks — record of every scheduled roster check
--     (success / failure / ambiguous), with sources and timestamps.
--   DB-level enforcement that a politician is assigned at most once per
--     cycle in daily_puzzles (no repeats within a cycle).
--
-- NOTE ON SCHEDULING (Supabase Cron):
-- This migration does NOT create the cron job itself, because the cron
-- secret must never be committed to Git. Operators must:
--
--   1. Set the cron secret on the Supabase project (never in Git):
--        ALTER SYSTEM SET cron.secret = '<long-random-value>';
--        SELECT pg_reload_conf();
--
--   2. Schedule the daily check (example, runs 05:00 UTC daily — just after
--      midnight America/New_York in both EST and EDT):
--        SELECT cron.schedule(
--          'daily-roster-check',
--          '0 5 * * *',
--          $$
--          SELECT net.http_post(
--            url := '<NEXT_PUBLIC_SITE_URL>/api/cron/roster-check',
--            method := 'POST',
--            headers := jsonb_build_object(
--              'Content-Type', 'application/json',
--              'Authorization', 'Bearer ' || current_setting('cron.secret', true)
--            ),
--            body := jsonb_build_object('trigger', 'supabase-cron')
--          );
--          $$
--        );
--
-- Alternatively use Vercel Cron on the same route (Vercel sends
-- x-vercel-cron on scheduled invocations); see vercel.json example in docs.
--
-- The route /api/cron/roster-check is protected by CRON_SECRET (env) and/or
-- the x-vercel-cron header. No secret is stored in this migration.

CREATE TABLE roster_verification_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  congress_cycle_id UUID NOT NULL REFERENCES congress_cycles(id) ON DELETE CASCADE,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL CHECK (status IN ('success','failure','ambiguous')),
  sources_checked TEXT[] NOT NULL DEFAULT '{}',
  summary TEXT NOT NULL DEFAULT '',
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enforce "no politician repeated within a cycle" at the database level for
-- published daily puzzles. eligible_roster(cycle_id, politician_id) and
-- unpublished_queue(cycle_id, politician_id) already enforce uniqueness via
-- their composite primary keys.
CREATE UNIQUE INDEX idx_daily_puzzles_one_politician_per_cycle
  ON daily_puzzles(congress_cycle_id, politician_id);

CREATE INDEX idx_roster_verification_checks_cycle
  ON roster_verification_checks(congress_cycle_id, checked_at DESC);

ALTER TABLE roster_verification_checks ENABLE ROW LEVEL SECURITY;

-- Verification log is readable by anyone (public accountability of the
-- roster process), but only admins/service-role may write it.
CREATE POLICY roster_verification_checks_select_public
  ON roster_verification_checks FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY roster_verification_checks_insert_admin
  ON roster_verification_checks FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

-- DOWN migration
DROP POLICY IF EXISTS roster_verification_checks_insert_admin ON roster_verification_checks;
DROP POLICY IF EXISTS roster_verification_checks_select_public ON roster_verification_checks;
DROP INDEX IF EXISTS idx_roster_verification_checks_cycle;
DROP INDEX IF EXISTS idx_daily_puzzles_one_politician_per_cycle;
DROP TABLE IF EXISTS roster_verification_checks;