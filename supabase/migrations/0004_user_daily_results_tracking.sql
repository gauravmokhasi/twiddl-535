-- Twiddl535 — Add temporary_guesses and finalized columns to user_daily_results
-- Migration: 0004_user_daily_results_tracking.sql
--
-- Supports tracking in-progress game state for registered users,
-- mirroring the guest_game_sessions pattern.
-- Temporary state is discarded at finalization (permanent result
-- columns remain: result, guess_count, used_photo_clue, completed_at).

ALTER TABLE user_daily_results
  ADD COLUMN IF NOT EXISTS temporary_guesses JSONB NOT NULL DEFAULT '[]';

ALTER TABLE user_daily_results
  ADD COLUMN IF NOT EXISTS finalized BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_user_daily_results_finalized
  ON user_daily_results(user_id, finalized);

-- DOWN migration
ALTER TABLE user_daily_results
  DROP COLUMN IF EXISTS finalized;

ALTER TABLE user_daily_results
  DROP COLUMN IF EXISTS temporary_guesses;

DROP INDEX IF EXISTS idx_user_daily_results_finalized;
