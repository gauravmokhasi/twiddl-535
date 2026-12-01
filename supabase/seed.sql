-- Twiddl535 — Database seed data for launch
-- Run this in the Supabase SQL Editor against your production project.
-- Idempotent: safe to re-run if some data already exists.
-- Populates the minimum data needed for both games:
--   1. 120th Congress cycle (active)
--   2. 10 U.S. Senators (eligible_roster)
--   3. Daily puzzle for today (published)
--   4. Curated facts for answer reveals
--
-- WARNING: Seed data for initial launch. Replace with real 120th Congress
-- roster data as it becomes available.

DO $$
DECLARE
  v_cycle_id      UUID;
  v_source_id     UUID;
  v_baldwin_id    UUID;
  v_barrasso_id   UUID;
  v_bennet_id     UUID;
  v_blumenthal_id UUID;
  v_booker_id     UUID;
  v_boozman_id    UUID;
  v_braun_id      UUID;
  v_duckworth_id  UUID;
  v_durbin_id     UUID;
  v_ernst_id      UUID;
  v_puzzle_id     UUID;
  v_snapshot_id   UUID;
  v_today         DATE := CURRENT_DATE;
BEGIN
  -------------------------------------------------------------------------
  -- 1. Congress cycle — 120th Congress, active (idempotent)
  -------------------------------------------------------------------------
  SELECT id INTO v_cycle_id
  FROM congress_cycles
  WHERE congress_number = 120
  LIMIT 1;

  IF v_cycle_id IS NULL THEN
    INSERT INTO congress_cycles (congress_number, effective_date, status)
    VALUES (120, '2027-01-03', 'active')
    RETURNING id INTO v_cycle_id;
  ELSE
    UPDATE congress_cycles SET status = 'active' WHERE id = v_cycle_id;
  END IF;

  -------------------------------------------------------------------------
  -- 2. Roster source (idempotent)
  -------------------------------------------------------------------------
  SELECT id INTO v_source_id
  FROM roster_sources
  WHERE name = 'Seed launch data'
  LIMIT 1;

  IF v_source_id IS NULL THEN
    INSERT INTO roster_sources (name, url, source_type, notes)
    VALUES ('Seed launch data', 'https://example.com/seed', 'reference_dataset', 'Initial seed data; replace with official source')
    RETURNING id INTO v_source_id;
  END IF;

  -------------------------------------------------------------------------
  -- 3. Politicians — 10 U.S. Senators (idempotent via bio_guide_id)
  --    INSERT then SELECT to avoid RETURNING INTO issues
  -------------------------------------------------------------------------
  SELECT id INTO v_baldwin_id FROM politicians WHERE bio_guide_id = 'SEED-BALDWIN';
  IF v_baldwin_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-BALDWIN', 'Tammy Baldwin', 'female', '1962-02-11');
    SELECT id INTO v_baldwin_id FROM politicians WHERE bio_guide_id = 'SEED-BALDWIN';
  END IF;

  SELECT id INTO v_barrasso_id FROM politicians WHERE bio_guide_id = 'SEED-BARRASSO';
  IF v_barrasso_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-BARRASSO', 'John Barrasso', 'male', '1952-07-21');
    SELECT id INTO v_barrasso_id FROM politicians WHERE bio_guide_id = 'SEED-BARRASSO';
  END IF;

  SELECT id INTO v_bennet_id FROM politicians WHERE bio_guide_id = 'SEED-BENNET';
  IF v_bennet_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-BENNET', 'Michael Bennet', 'male', '1964-11-28');
    SELECT id INTO v_bennet_id FROM politicians WHERE bio_guide_id = 'SEED-BENNET';
  END IF;

  SELECT id INTO v_blumenthal_id FROM politicians WHERE bio_guide_id = 'SEED-BLUMENTHAL';
  IF v_blumenthal_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-BLUMENTHAL', 'Richard Blumenthal', 'male', '1946-02-13');
    SELECT id INTO v_blumenthal_id FROM politicians WHERE bio_guide_id = 'SEED-BLUMENTHAL';
  END IF;

  SELECT id INTO v_booker_id FROM politicians WHERE bio_guide_id = 'SEED-BOOKER';
  IF v_booker_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-BOOKER', 'Cory Booker', 'male', '1969-04-27');
    SELECT id INTO v_booker_id FROM politicians WHERE bio_guide_id = 'SEED-BOOKER';
  END IF;

  SELECT id INTO v_boozman_id FROM politicians WHERE bio_guide_id = 'SEED-BOZMAN';
  IF v_boozman_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-BOZMAN', 'John Boozman', 'male', '1950-12-10');
    SELECT id INTO v_boozman_id FROM politicians WHERE bio_guide_id = 'SEED-BOZMAN';
  END IF;

  SELECT id INTO v_braun_id FROM politicians WHERE bio_guide_id = 'SEED-BRAUN';
  IF v_braun_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-BRAUN', 'Mike Braun', 'male', '1964-04-24');
    SELECT id INTO v_braun_id FROM politicians WHERE bio_guide_id = 'SEED-BRAUN';
  END IF;

  SELECT id INTO v_duckworth_id FROM politicians WHERE bio_guide_id = 'SEED-DUCKWORTH';
  IF v_duckworth_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-DUCKWORTH', 'Tammy Duckworth', 'female', '1968-03-12');
    SELECT id INTO v_duckworth_id FROM politicians WHERE bio_guide_id = 'SEED-DUCKWORTH';
  END IF;

  SELECT id INTO v_durbin_id FROM politicians WHERE bio_guide_id = 'SEED-DURBIN';
  IF v_durbin_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-DURBIN', 'Dick Durbin', 'male', '1944-11-21');
    SELECT id INTO v_durbin_id FROM politicians WHERE bio_guide_id = 'SEED-DURBIN';
  END IF;

  SELECT id INTO v_ernst_id FROM politicians WHERE bio_guide_id = 'SEED-ERNST';
  IF v_ernst_id IS NULL THEN
    INSERT INTO politicians (bio_guide_id, name, gender, born_on)
    VALUES ('SEED-ERNST', 'Joni Ernst', 'female', '1970-07-01');
    SELECT id INTO v_ernst_id FROM politicians WHERE bio_guide_id = 'SEED-ERNST';
  END IF;

  -------------------------------------------------------------------------
  -- 4. Congressional terms (120th Congress, Senate) — idempotent
  -------------------------------------------------------------------------
  DELETE FROM congressional_terms
  WHERE politician_id IN (SELECT id FROM politicians WHERE bio_guide_id LIKE 'SEED-%')
    AND congress_number = 120;

  INSERT INTO congressional_terms (politician_id, chamber, state, party, start_date, end_date, congress_number, source_url)
  VALUES
    (v_baldwin_id,  'senate', 'WI', 'Democrat', '2013-01-03', NULL, 120, 'https://www.congress.gov/senator/tammy-baldwin'),
    (v_barrasso_id, 'senate', 'WY', 'Republican', '2007-01-03', NULL, 120, 'https://www.congress.gov/senator/john-barrasso'),
    (v_bennet_id,    'senate', 'CO', 'Democrat', '2009-01-21', NULL, 120, 'https://www.congress.gov/senator/michael-bennet'),
    (v_blumenthal_id,'senate', 'CT', 'Democrat', '2011-01-03', NULL, 120, 'https://www.congress.gov/senator/richard-blumenthal'),
    (v_booker_id,    'senate', 'NJ', 'Democrat', '2013-10-31', NULL, 120, 'https://www.congress.gov/senator/cory-booker'),
    (v_boozman_id,   'senate', 'AR', 'Republican', '2011-01-03', NULL, 120, 'https://www.congress.gov/senator/john-boozman'),
    (v_braun_id,     'senate', 'IN', 'Republican', '2019-01-03', NULL, 120, 'https://www.congress.gov/senator/mike-braun'),
    (v_duckworth_id, 'senate', 'IL', 'Democrat', '2017-01-03', NULL, 120, 'https://www.congress.gov/senator/tammy-duckworth'),
    (v_durbin_id,    'senate', 'IL', 'Democrat', '1997-01-03', NULL, 120, 'https://www.congress.gov/senator/dick-durbin'),
    (v_ernst_id,     'senate', 'IA', 'Republican', '2015-01-03', NULL, 120, 'https://www.congress.gov/senator/joni-ernst');

  -------------------------------------------------------------------------
  -- 5. Politician confirmations (confirmed for 120th cycle) — idempotent
  -------------------------------------------------------------------------
  DELETE FROM politician_confirmations
  WHERE congress_cycle_id = v_cycle_id
    AND politician_id IN (SELECT id FROM politicians WHERE bio_guide_id LIKE 'SEED-%');

  INSERT INTO politician_confirmations (politician_id, congress_cycle_id, source_id, confirmation_status, reason)
  SELECT id, v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'
  FROM politicians
  WHERE bio_guide_id LIKE 'SEED-%';

  -------------------------------------------------------------------------
  -- 6. Curated facts (for answer reveals) — idempotent
  -------------------------------------------------------------------------
  DELETE FROM curated_facts
  WHERE politician_id IN (SELECT id FROM politicians WHERE bio_guide_id LIKE 'SEED-%')
    AND source_type = 'reference_dataset';

  INSERT INTO curated_facts (politician_id, fact_text, source_url, source_type, verification_date, verified_by, is_active)
  SELECT p.id, f.fact_text, 'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true
  FROM politicians p
  JOIN (VALUES
    ('SEED-BALDWIN',  'First woman elected to the U.S. Senate from Wisconsin.'),
    ('SEED-BARRASSO', 'Orthopedic surgeon before entering the U.S. Senate.'),
    ('SEED-BENNET',   'Former superintendent of Denver Public Schools.'),
    ('SEED-BLUMENTHAL', 'Former Attorney General of Connecticut.'),
    ('SEED-BOOKER',   'Former Mayor of Newark, New Jersey.'),
    ('SEED-BOZMAN',   'Optometrist before entering the U.S. Senate.'),
    ('SEED-BRAUN',    'Farmer and businessman before entering the U.S. Senate.'),
    ('SEED-DUCKWORTH','First Thai-American woman elected to Congress.'),
    ('SEED-DURBIN',   'Senate Majority Whip.'),
    ('SEED-ERNST',    'First female combat veteran elected to the U.S. Senate.')
  ) AS f(bg, fact_text) ON p.bio_guide_id = f.bg;

  -------------------------------------------------------------------------
  -- 7. Eligible roster — all 10 senators eligible for 120th cycle (idempotent)
  -------------------------------------------------------------------------
  DELETE FROM eligible_roster
  WHERE cycle_id = v_cycle_id
    AND politician_id IN (SELECT id FROM politicians WHERE bio_guide_id LIKE 'SEED-%');

  INSERT INTO eligible_roster (cycle_id, politician_id, status)
  SELECT v_cycle_id, id, 'eligible'
  FROM politicians
  WHERE bio_guide_id LIKE 'SEED-%';

  -------------------------------------------------------------------------
  -- 8. Daily puzzle for today (published) — idempotent
  --    Handles circular FK: daily_puzzles.puzzle_snapshot_id <-> puzzle_snapshots.daily_puzzle_id
  -------------------------------------------------------------------------
  SELECT id INTO v_puzzle_id
  FROM daily_puzzles
  WHERE puzzle_date = v_today
  AND published_at IS NOT NULL
  LIMIT 1;

  IF v_puzzle_id IS NULL THEN
    ALTER TABLE daily_puzzles ALTER COLUMN puzzle_snapshot_id DROP NOT NULL;

    INSERT INTO daily_puzzles (congress_cycle_id, puzzle_date, politician_id, published_at)
    SELECT v_cycle_id, v_today, id, now()
    FROM politicians
    WHERE bio_guide_id = 'SEED-BALDWIN'
    RETURNING id INTO v_puzzle_id;

    INSERT INTO puzzle_snapshots (
      daily_puzzle_id, name, state, party, chamber, gender, born_on, photo_url, terms_snapshot
    )
    SELECT
      v_puzzle_id,
      'Tammy Baldwin',
      'WI',
      'Democrat',
      'senate',
      'female',
      '1962-02-11',
      NULL,
      '{"congress_number": 120, "chamber": "senate", "state": "WI", "party": "Democrat", "start_date": "2013-01-03"}'::jsonb
    RETURNING id INTO v_snapshot_id;

    UPDATE daily_puzzles SET puzzle_snapshot_id = v_snapshot_id WHERE id = v_puzzle_id;

    ALTER TABLE daily_puzzles ALTER COLUMN puzzle_snapshot_id SET NOT NULL;
  END IF;

  RAISE NOTICE 'Seed complete. Cycle: %, Puzzle: %, Date: %', v_cycle_id, v_puzzle_id, v_today;
END $$;

SELECT 'congress_cycles' AS table_name, count(*) AS row_count FROM congress_cycles
UNION ALL SELECT 'politicians', count(*) FROM politicians
UNION ALL SELECT 'congressional_terms', count(*) FROM congressional_terms
UNION ALL SELECT 'eligible_roster', count(*) FROM eligible_roster
UNION ALL SELECT 'curated_facts', count(*) FROM curated_facts
UNION ALL SELECT 'politician_confirmations', count(*) FROM politician_confirmations
UNION ALL SELECT 'daily_puzzles', count(*) FROM daily_puzzles
UNION ALL SELECT 'puzzle_snapshots', count(*) FROM puzzle_snapshots
ORDER BY table_name;

SELECT dp.id, dp.puzzle_date, dp.published_at, p.name AS answer_name, ct.state, ct.party, 'senate' AS chamber
FROM daily_puzzles dp
JOIN politicians p ON p.id = dp.politician_id
JOIN congressional_terms ct ON ct.politician_id = p.id AND ct.congress_number = 120
WHERE dp.puzzle_date = CURRENT_DATE
  AND dp.published_at IS NOT NULL;
