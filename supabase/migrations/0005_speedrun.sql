-- Twiddl535 — Senate Speedrun tables
-- Migration: 0005_speedrun.sql

CREATE TABLE IF NOT EXISTS speedrun_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_time TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','failed')),
  senator_count INTEGER NOT NULL DEFAULT 0,
  identified_count INTEGER NOT NULL DEFAULT 0,
  correct_guesses INTEGER NOT NULL DEFAULT 0,
  incorrect_guesses INTEGER NOT NULL DEFAULT 0,
  roster_version TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS speedrun_run_senators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES speedrun_runs(id) ON DELETE CASCADE,
  politician_id UUID NOT NULL REFERENCES politicians(id) ON DELETE CASCADE,
  assigned_order INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','identified','failed')),
  identified_at TIMESTAMPTZ,
  guesses_made INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (run_id, politician_id),
  UNIQUE (run_id, assigned_order)
);

CREATE TABLE IF NOT EXISTS speedrun_personal_bests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE CASCADE,
  milestone_count INTEGER NOT NULL CHECK (milestone_count IN (10,30,60,100)),
  best_time_seconds INTEGER NOT NULL,
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, milestone_count),
  UNIQUE (guest_session_id, milestone_count)
);

ALTER TABLE speedrun_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE speedrun_run_senators ENABLE ROW LEVEL SECURITY;
ALTER TABLE speedrun_personal_bests ENABLE ROW LEVEL SECURITY;

-- speedrun_runs: owner only
DROP POLICY IF EXISTS speedrun_runs_select_owner ON speedrun_runs;
DROP POLICY IF EXISTS speedrun_runs_insert_owner ON speedrun_runs;
CREATE POLICY speedrun_runs_insert_owner ON speedrun_runs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS speedrun_runs_update_owner ON speedrun_runs;
CREATE POLICY speedrun_runs_update_owner ON speedrun_runs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- speedrun_run_senators: owner only
DROP POLICY IF EXISTS speedrun_run_senators_select_owner ON speedrun_run_senators;
CREATE POLICY speedrun_run_senators_select_owner ON speedrun_run_senators FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM speedrun_runs WHERE id = speedrun_run_senators.run_id AND user_id = auth.uid()));
DROP POLICY IF EXISTS speedrun_run_senators_insert_owner ON speedrun_run_senators;
CREATE POLICY speedrun_run_senators_insert_owner ON speedrun_run_senators FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM speedrun_runs WHERE id = speedrun_run_senators.run_id AND user_id = auth.uid()));
DROP POLICY IF EXISTS speedrun_run_senators_update_owner ON speedrun_run_senators;
CREATE POLICY speedrun_run_senators_update_owner ON speedrun_run_senators FOR UPDATE TO authenticated USING (EXISTS (
    SELECT 1 FROM speedrun_runs WHERE id = speedrun_run_senators.run_id AND user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM speedrun_runs WHERE id = speedrun_run_senators.run_id AND user_id = auth.uid()
  ));

-- speedrun_personal_bests: owner only
DROP POLICY IF EXISTS speedrun_personal_bests_select_owner ON speedrun_personal_bests;
CREATE POLICY speedrun_personal_bests_select_owner ON speedrun_personal_bests FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS speedrun_personal_bests_insert_owner ON speedrun_personal_bests;
CREATE POLICY speedrun_personal_bests_insert_owner ON speedrun_personal_bests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS speedrun_personal_bests_update_owner ON speedrun_personal_bests;
CREATE POLICY speedrun_personal_bests_update_owner ON speedrun_personal_bests FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- DOWN migration
DROP POLICY IF EXISTS speedrun_runs_update_owner ON speedrun_runs;
DROP POLICY IF EXISTS speedrun_runs_insert_owner ON speedrun_runs;
DROP POLICY IF EXISTS speedrun_runs_select_owner ON speedrun_runs;
DROP POLICY IF EXISTS speedrun_run_senators_update_owner ON speedrun_run_senators;
DROP POLICY IF EXISTS speedrun_run_senators_insert_owner ON speedrun_run_senators;
DROP POLICY IF EXISTS speedrun_run_senators_select_owner ON speedrun_run_senators;
DROP POLICY IF EXISTS speedrun_personal_bests_update_owner ON speedrun_personal_bests;
DROP POLICY IF EXISTS speedrun_personal_bests_insert_owner ON speedrun_personal_bests;
DROP POLICY IF EXISTS speedrun_personal_bests_select_owner ON speedrun_personal_bests;
DROP TABLE IF EXISTS speedrun_personal_bests;
DROP TABLE IF EXISTS speedrun_run_senators;
DROP TABLE IF EXISTS speedrun_runs;