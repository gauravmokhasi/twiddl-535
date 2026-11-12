-- Twiddl535 — Initial database schema
-- Migration: 0001_initial_schema.sql

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE congress_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  congress_number INTEGER NOT NULL UNIQUE,
  effective_date DATE NOT NULL,
  started_at TIMESTAMPTZ DEFAULT now(),
  ended_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('planning','active','ended')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE politicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bio_guide_id TEXT UNIQUE,
  name TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('male','female','nonbinary','other','unknown')),
  born_on DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE congressional_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  politician_id UUID NOT NULL REFERENCES politicians(id) ON DELETE CASCADE,
  chamber TEXT NOT NULL CHECK (chamber IN ('house','senate')),
  state TEXT NOT NULL,
  party TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  congress_number INTEGER NOT NULL,
  source_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE roster_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('official_congress','official_house','official_senate','fec','reference_dataset','other')),
  retrieved_at TIMESTAMPTZ DEFAULT now(),
  content_hash TEXT,
  notes TEXT
);

CREATE TABLE politician_confirmations (
  politician_id UUID NOT NULL REFERENCES politicians(id) ON DELETE CASCADE,
  congress_cycle_id UUID NOT NULL REFERENCES congress_cycles(id) ON DELETE CASCADE,
  source_id UUID NOT NULL REFERENCES roster_sources(id) ON DELETE CASCADE,
  confirmation_status TEXT NOT NULL CHECK (confirmation_status IN ('confirmed','pending','projected','rejected')),
  confirmed_at TIMESTAMPTZ,
  reason TEXT NOT NULL,
  verification_timestamp TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (politician_id, congress_cycle_id)
);

CREATE TABLE curated_facts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  politician_id UUID NOT NULL REFERENCES politicians(id) ON DELETE CASCADE,
  fact_text TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_type TEXT NOT NULL,
  verification_date DATE NOT NULL,
  verified_by TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE eligible_roster (
  cycle_id UUID NOT NULL REFERENCES congress_cycles(id) ON DELETE CASCADE,
  politician_id UUID NOT NULL REFERENCES politicians(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'eligible' CHECK (status IN ('eligible','retired','deceased','removed')),
  added_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (cycle_id, politician_id)
);

CREATE TABLE unpublished_queue (
  cycle_id UUID NOT NULL REFERENCES congress_cycles(id) ON DELETE CASCADE,
  politician_id UUID NOT NULL REFERENCES politicians(id) ON DELETE CASCADE,
  assigned_order INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','removed')),
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (cycle_id, politician_id),
  UNIQUE (cycle_id, assigned_order)
);

CREATE TABLE puzzle_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_puzzle_id UUID NOT NULL UNIQUE REFERENCES daily_puzzles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  party TEXT NOT NULL,
  chamber TEXT NOT NULL,
  gender TEXT NOT NULL,
  born_on DATE,
  photo_url TEXT,
  terms_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE daily_puzzles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  congress_cycle_id UUID NOT NULL REFERENCES congress_cycles(id) ON DELETE CASCADE,
  puzzle_date DATE NOT NULL UNIQUE,
  politician_id UUID NOT NULL REFERENCES politicians(id),
  puzzle_snapshot_id UUID NOT NULL REFERENCES puzzle_snapshots(id),
  published_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE guest_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  last_active_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE guest_game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_session_id UUID NOT NULL REFERENCES guest_sessions(id) ON DELETE CASCADE,
  daily_puzzle_id UUID NOT NULL REFERENCES daily_puzzles(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ DEFAULT now(),
  temporary_guesses JSONB NOT NULL DEFAULT '[]',
  result TEXT CHECK (result IN ('win','loss')),
  used_photo_clue BOOLEAN NOT NULL DEFAULT false,
  finalized BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  UNIQUE (guest_session_id, daily_puzzle_id)
);

CREATE TABLE finalized_daily_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_session_id UUID NOT NULL REFERENCES guest_sessions(id) ON DELETE CASCADE,
  daily_puzzle_id UUID NOT NULL REFERENCES daily_puzzles(id) ON DELETE CASCADE,
  result TEXT NOT NULL CHECK (result IN ('win','loss')),
  guess_count INTEGER NOT NULL CHECK (guess_count BETWEEN 1 AND 6),
  used_photo_clue BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (guest_session_id, daily_puzzle_id)
);

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE admin_memberships (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES auth.users(id),
  granted_at TIMESTAMPTZ DEFAULT now(),
  reason TEXT NOT NULL,
  PRIMARY KEY (user_id)
);

CREATE TABLE user_daily_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_puzzle_id UUID NOT NULL REFERENCES daily_puzzles(id) ON DELETE CASCADE,
  result TEXT NOT NULL CHECK (result IN ('win','loss')),
  guess_count INTEGER NOT NULL CHECK (guess_count BETWEEN 1 AND 6),
  used_photo_clue BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, daily_puzzle_id)
);

CREATE TABLE user_archive_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  puzzle_date DATE NOT NULL,
  politician_id UUID NOT NULL REFERENCES politicians(id),
  result TEXT NOT NULL CHECK (result IN ('win','loss')),
  guess_count INTEGER NOT NULL CHECK (guess_count BETWEEN 1 AND 6),
  completed_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE user_streaks (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_solved_date DATE,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE pending_roster_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  change_type TEXT NOT NULL CHECK (change_type IN ('add','remove','reactivate','correct')),
  politician_id UUID REFERENCES politicians(id) ON DELETE CASCADE,
  congress_cycle_id UUID REFERENCES congress_cycles(id) ON DELETE CASCADE,
  source_id UUID REFERENCES roster_sources(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','applied')),
  evidence_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id),
  email_sent BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE admin_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id UUID,
  before JSONB,
  after JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_daily_puzzles_date ON daily_puzzles(puzzle_date);
CREATE INDEX idx_eligible_roster_cycle_status ON eligible_roster(cycle_id, status);
CREATE INDEX idx_unpublished_queue_cycle ON unpublished_queue(cycle_id, status, assigned_order);
CREATE INDEX idx_guest_sessions_hash ON guest_sessions(credential_hash);
CREATE INDEX idx_user_daily_results_user ON user_daily_results(user_id, completed_at);
CREATE INDEX idx_finalized_daily_results_session ON finalized_daily_results(guest_session_id);
CREATE INDEX idx_politician_confirmations_cycle ON politician_confirmations(congress_cycle_id);
CREATE INDEX idx_admin_audit_created ON admin_audit_events(created_at);
CREATE INDEX idx_pending_roster_changes_status ON pending_roster_changes(status);

ALTER TABLE congress_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE politicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE congressional_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE roster_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE politician_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE curated_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE eligible_roster ENABLE ROW LEVEL SECURITY;
ALTER TABLE unpublished_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_puzzles ENABLE ROW LEVEL SECURITY;
ALTER TABLE puzzle_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE finalized_daily_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_daily_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_archive_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE pending_roster_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_events ENABLE ROW LEVEL SECURITY;
