-- Twiddl535 — Row Level Security policies
-- Migration: 0002_rls_policies.sql
-- Default deny enabled on all tables from 0001.

CREATE POLICY congress_cycles_select_public ON congress_cycles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY congress_cycles_insert_admin ON congress_cycles FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY congress_cycles_update_admin ON congress_cycles FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY congress_cycles_delete_admin ON congress_cycles FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

CREATE POLICY politicians_select_public ON politicians FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY politicians_insert_admin ON politicians FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY politicians_update_admin ON politicians FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY politicians_delete_admin ON politicians FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

CREATE POLICY congressional_terms_select_public ON congressional_terms FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY congressional_terms_insert_admin ON congressional_terms FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY congressional_terms_update_admin ON congressional_terms FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY congressional_terms_delete_admin ON congressional_terms FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

CREATE POLICY roster_sources_select_public ON roster_sources FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY roster_sources_insert_admin ON roster_sources FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY roster_sources_update_admin ON roster_sources FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY roster_sources_delete_admin ON roster_sources FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

CREATE POLICY politician_confirmations_select_public ON politician_confirmations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY politician_confirmations_insert_admin ON politician_confirmations FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY politician_confirmations_update_admin ON politician_confirmations FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

CREATE POLICY curated_facts_select_public ON curated_facts FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY curated_facts_insert_admin ON curated_facts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY curated_facts_update_admin ON curated_facts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

CREATE POLICY eligible_roster_select_public ON eligible_roster FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY eligible_roster_insert_admin ON eligible_roster FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY eligible_roster_update_admin ON eligible_roster FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY eligible_roster_delete_admin ON eligible_roster FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
-- unpublished_queue — NO public read (private, server-only)
CREATE POLICY unpublished_queue_insert_admin ON unpublished_queue FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY unpublished_queue_update_admin ON unpublished_queue FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY unpublished_queue_delete_admin ON unpublished_queue FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

-- daily_puzzles — public read (published only)
CREATE POLICY daily_puzzles_select_public ON daily_puzzles FOR SELECT TO anon, authenticated USING (published_at IS NOT NULL);
CREATE POLICY daily_puzzles_insert_admin ON daily_puzzles FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY daily_puzzles_update_admin ON daily_puzzles FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

-- puzzle_snapshots — public read via published daily_puzzles
CREATE POLICY puzzle_snapshots_select_public ON puzzle_snapshots FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM daily_puzzles dp WHERE dp.id = puzzle_snapshots.daily_puzzle_id AND dp.published_at IS NOT NULL));
CREATE POLICY puzzle_snapshots_insert_admin ON puzzle_snapshots FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

-- profiles — public read, owner write, admin write
CREATE POLICY profiles_select_public ON profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY profiles_insert_owner ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_owner ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_insert_admin ON profiles FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY profiles_update_admin ON profiles FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

-- user_daily_results — owner only
CREATE POLICY user_daily_results_select_owner ON user_daily_results FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY user_daily_results_insert_owner ON user_daily_results FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_daily_results_update_owner ON user_daily_results FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- user_archive_results — owner only
CREATE POLICY user_archive_results_select_owner ON user_archive_results FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY user_archive_results_insert_owner ON user_archive_results FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- user_streaks — owner only
CREATE POLICY user_streaks_select_owner ON user_streaks FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY user_streaks_insert_owner ON user_streaks FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_streaks_update_owner ON user_streaks FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- pending_roster_changes — admin only
CREATE POLICY pending_roster_changes_select_admin ON pending_roster_changes FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY pending_roster_changes_insert_admin ON pending_roster_changes FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY pending_roster_changes_update_admin ON pending_roster_changes FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));

-- admin_audit_events — admin read, service write
CREATE POLICY admin_audit_events_select_admin ON admin_audit_events FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
CREATE POLICY admin_audit_events_insert_admin ON admin_audit_events FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()));
-- DOWN MIGRATION
DROP POLICY IF EXISTS admin_audit_events_insert_admin ON admin_audit_events;
DROP POLICY IF EXISTS admin_audit_events_select_admin ON admin_audit_events;
DROP POLICY IF EXISTS pending_roster_changes_update_admin ON pending_roster_changes;
DROP POLICY IF EXISTS pending_roster_changes_insert_admin ON pending_roster_changes;
DROP POLICY IF EXISTS pending_roster_changes_select_admin ON pending_roster_changes;
DROP POLICY IF EXISTS user_streaks_update_owner ON user_streaks;
DROP POLICY IF EXISTS user_streaks_insert_owner ON user_streaks;
DROP POLICY IF EXISTS user_streaks_select_owner ON user_streaks;
DROP POLICY IF EXISTS user_archive_results_insert_owner ON user_archive_results;
DROP POLICY IF EXISTS user_archive_results_select_owner ON user_archive_results;
DROP POLICY IF EXISTS user_daily_results_update_owner ON user_daily_results;
DROP POLICY IF EXISTS user_daily_results_insert_owner ON user_daily_results;
DROP POLICY IF EXISTS user_daily_results_select_owner ON user_daily_results;
DROP POLICY IF EXISTS profiles_update_admin ON profiles;
DROP POLICY IF EXISTS profiles_insert_admin ON profiles;
DROP POLICY IF EXISTS profiles_update_owner ON profiles;
DROP POLICY IF EXISTS profiles_insert_owner ON profiles;
DROP POLICY IF EXISTS profiles_select_public ON profiles;
DROP POLICY IF EXISTS puzzle_snapshots_insert_admin ON puzzle_snapshots;
DROP POLICY IF EXISTS puzzle_snapshots_select_public ON puzzle_snapshots;
DROP POLICY IF EXISTS daily_puzzles_update_admin ON daily_puzzles;
DROP POLICY IF EXISTS daily_puzzles_insert_admin ON daily_puzzles;
DROP POLICY IF EXISTS daily_puzzles_select_public ON daily_puzzles;
DROP POLICY IF EXISTS unpublished_queue_delete_admin ON unpublished_queue;
DROP POLICY IF EXISTS unpublished_queue_update_admin ON unpublished_queue;
DROP POLICY IF EXISTS unpublished_queue_insert_admin ON unpublished_queue;
DROP POLICY IF EXISTS eligible_roster_delete_admin ON eligible_roster;
DROP POLICY IF EXISTS eligible_roster_update_admin ON eligible_roster;
DROP POLICY IF EXISTS eligible_roster_insert_admin ON eligible_roster;
DROP POLICY IF EXISTS eligible_roster_select_public ON eligible_roster;
DROP POLICY IF EXISTS curated_facts_update_admin ON curated_facts;
DROP POLICY IF EXISTS curated_facts_insert_admin ON curated_facts;
DROP POLICY IF EXISTS curated_facts_select_public ON curated_facts;
DROP POLICY IF EXISTS politician_confirmations_update_admin ON politician_confirmations;
DROP POLICY IF EXISTS politician_confirmations_insert_admin ON politician_confirmations;
DROP POLICY IF EXISTS politician_confirmations_select_public ON politician_confirmations;
DROP POLICY IF EXISTS roster_sources_delete_admin ON roster_sources;
DROP POLICY IF EXISTS roster_sources_update_admin ON roster_sources;
DROP POLICY IF EXISTS roster_sources_insert_admin ON roster_sources;
DROP POLICY IF EXISTS roster_sources_select_public ON roster_sources;
DROP POLICY IF EXISTS congressional_terms_delete_admin ON congressional_terms;
DROP POLICY IF EXISTS congressional_terms_update_admin ON congressional_terms;
DROP POLICY IF EXISTS congressional_terms_insert_admin ON congressional_terms;
DROP POLICY IF EXISTS congressional_terms_select_public ON congressional_terms;
DROP POLICY IF EXISTS politicians_delete_admin ON politicians;
DROP POLICY IF EXISTS politicians_update_admin ON politicians;
DROP POLICY IF EXISTS politicians_insert_admin ON politicians;
DROP POLICY IF EXISTS politicians_select_public ON politicians;
DROP POLICY IF EXISTS congress_cycles_delete_admin ON congress_cycles;
DROP POLICY IF EXISTS congress_cycles_update_admin ON congress_cycles;
DROP POLICY IF EXISTS congress_cycles_insert_admin ON congress_cycles;
DROP POLICY IF EXISTS congress_cycles_select_public ON congress_cycles;
