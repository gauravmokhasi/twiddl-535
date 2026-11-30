-- Twiddl535 — Database seed data for launch
-- Run this in the Supabase SQL Editor against your production project.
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
  INSERT INTO congress_cycles (congress_number, effective_date, status)
  VALUES (120, '2027-01-03', 'active')
  RETURNING id INTO v_cycle_id;

  INSERT INTO roster_sources (name, url, source_type, notes)
  VALUES ('Seed launch data', 'https://example.com/seed', 'reference_dataset', 'Initial seed data; replace with official source')
  RETURNING id INTO v_source_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-BALDWIN',  'Tammy Baldwin',  'female', '1962-02-11')
  RETURNING id INTO v_baldwin_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-BARRASSO', 'John Barrasso', 'male',   '1952-07-21')
  RETURNING id INTO v_barrasso_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-BENNET',   'Michael Bennet', 'male',   '1964-11-28')
  RETURNING id INTO v_bennet_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-BLUMENTHAL', 'Richard Blumenthal', 'male', '1946-02-13')
  RETURNING id INTO v_blumenthal_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-BOOKER',   'Cory Booker', 'male', '1969-04-27')
  RETURNING id INTO v_booker_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-BOZMAN',   'John Boozman', 'male', '1950-12-10')
  RETURNING id INTO v_boozman_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-BRAUN',    'Mike Braun', 'male', '1964-04-24')
  RETURNING id INTO v_braun_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-DUCKWORTH','Tammy Duckworth','female','1968-03-12')
  RETURNING id INTO v_duckworth_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-DURBIN',   'Dick Durbin', 'male', '1944-11-21')
  RETURNING id INTO v_durbin_id;

  INSERT INTO politicians (id, bio_guide_id, name, gender, born_on)
  VALUES (gen_random_uuid(), 'SEED-ERNST',    'Joni Ernst', 'female', '1970-07-01')
  RETURNING id INTO v_ernst_id;

  INSERT INTO congressional_terms (politician_id, chamber, state, party, start_date, end_date, congress_number, source_url)
  VALUES (v_baldwin_id,  'senate', 'WI', 'Democrat', '2013-01-03', NULL, 120, 'https://www.congress.gov/senator/tammy-baldwin'),
         (v_barrasso_id, 'senate', 'WY', 'Republican', '2007-01-03', NULL, 120, 'https://www.congress.gov/senator/john-barrasso'),
         (v_bennet_id,    'senate', 'CO', 'Democrat', '2009-01-21', NULL, 120, 'https://www.congress.gov/senator/michael-bennet'),
         (v_blumenthal_id,'senate', 'CT', 'Democrat', '2011-01-03', NULL, 120, 'https://www.congress.gov/senator/richard-blumenthal'),
         (v_booker_id,    'senate', 'NJ', 'Democrat', '2013-10-31', NULL, 120, 'https://www.congress.gov/senator/cory-booker'),
         (v_boozman_id,   'senate', 'AR', 'Republican', '2011-01-03', NULL, 120, 'https://www.congress.gov/senator/john-boozman'),
         (v_braun_id,     'senate', 'IN', 'Republican', '2019-01-03', NULL, 120, 'https://www.congress.gov/senator/mike-braun'),
         (v_duckworth_id, 'senate', 'IL', 'Democrat', '2017-01-03', NULL, 120, 'https://www.congress.gov/senator/tammy-duckworth'),
         (v_durbin_id,    'senate', 'IL', 'Democrat', '1997-01-03', NULL, 120, 'https://www.congress.gov/senator/dick-durbin'),
         (v_ernst_id,     'senate', 'IA', 'Republican', '2015-01-03', NULL, 120, 'https://www.congress.gov/senator/joni-ernst');

  INSERT INTO politician_confirmations (politician_id, congress_cycle_id, source_id, confirmation_status, reason)
  VALUES
    (v_baldwin_id,  v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_barrasso_id, v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_bennet_id,   v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_blumenthal_id, v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_booker_id,   v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_boozman_id,  v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_braun_id,    v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_duckworth_id,v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_durbin_id,   v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch'),
    (v_ernst_id,    v_cycle_id, v_source_id, 'confirmed', 'Seeded for launch');
  INSERT INTO curated_facts (politician_id, fact_text, source_url, source_type, verification_date, verified_by, is_active)
  VALUES
    (v_baldwin_id,  'First woman elected to the U.S. Senate from Wisconsin.', 'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_barrasso_id, 'Orthopedic surgeon before entering the U.S. Senate.',    'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_bennet_id,   'Former superintendent of Denver Public Schools.',        'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_blumenthal_id,'Former Attorney General of Connecticut.',              'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_booker_id,   'Former Mayor of Newark, New Jersey.',                    'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_boozman_id,  'Optometrist before entering the U.S. Senate.',           'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_braun_id,    'Farmer and businessman before entering the U.S. Senate.', 'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_duckworth_id,'First Thai-American woman elected to Congress.',         'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_durbin_id,   'Senate Majority Whip.',                                   'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true),
    (v_ernst_id,    'First female combat veteran elected to the U.S. Senate.', 'https://example.com/seed', 'reference_dataset', v_today, 'Seed', true);

  INSERT INTO eligible_roster (cycle_id, politician_id, status)
  VALUES
    (v_cycle_id, v_baldwin_id,  'eligible'),
    (v_cycle_id, v_barrasso_id, 'eligible'),
    (v_cycle_id, v_bennet_id,   'eligible'),
    (v_cycle_id, v_blumenthal_id, 'eligible'),
    (v_cycle_id, v_booker_id,   'eligible'),
    (v_cycle_id, v_boozman_id,  'eligible'),
    (v_cycle_id, v_braun_id,    'eligible'),
    (v_cycle_id, v_duckworth_id,'eligible'),
    (v_cycle_id, v_durbin_id,   'eligible'),
    (v_cycle_id, v_ernst_id,    'eligible');

  ALTER TABLE daily_puzzles ALTER COLUMN puzzle_snapshot_id DROP NOT NULL;

  INSERT INTO daily_puzzles (congress_cycle_id, puzzle_date, politician_id, published_at)
  VALUES (v_cycle_id, v_today, v_baldwin_id, now())
  RETURNING id INTO v_puzzle_id;

  INSERT INTO puzzle_snapshots (
    daily_puzzle_id, name, state, party, chamber, gender, born_on, photo_url, terms_snapshot
  )
  VALUES (
    v_puzzle_id,
    'Tammy Baldwin',
    'WI',
    'Democrat',
    'senate',
    'female',
    '1962-02-11',
    NULL,
    '{"congress_number": 120, "chamber": "senate", "state": "WI", "party": "Democrat", "start_date": "2013-01-03"}'::jsonb
  )
  RETURNING id INTO v_snapshot_id;

  UPDATE daily_puzzles SET puzzle_snapshot_id = v_snapshot_id WHERE id = v_puzzle_id;

  ALTER TABLE daily_puzzles ALTER COLUMN puzzle_snapshot_id SET NOT NULL;

  RAISE NOTICE 'Seed complete. Cycle: %, Puzzle: %, Date: %', v_cycle_id, v_puzzle_id, v_today;
END $$;

-- Verify the seed
SELECT 'congress_cycles' AS table_name, count(*) AS row_count FROM congress_cycles
UNION ALL SELECT 'politicians', count(*) FROM politicians
UNION ALL SELECT 'congressional_terms', count(*) FROM congressional_terms
UNION ALL SELECT 'eligible_roster', count(*) FROM eligible_roster
UNION ALL SELECT 'curated_facts', count(*) FROM curated_facts
UNION ALL SELECT 'politician_confirmations', count(*) FROM politician_confirmations
UNION ALL SELECT 'daily_puzzles', count(*) FROM daily_puzzles
UNION ALL SELECT 'puzzle_snapshots', count(*) FROM puzzle_snapshots
ORDER BY table_name;

-- Show today's puzzle
SELECT dp.id, dp.puzzle_date, dp.published_at, p.name AS answer_name, ct.state, p.party, 'senate' AS chamber
FROM daily_puzzles dp
JOIN politicians p ON p.id = dp.politician_id
JOIN congressional_terms ct ON ct.politician_id = p.id AND ct.congress_number = 120
WHERE dp.puzzle_date = CURRENT_DATE
  AND dp.published_at IS NOT NULL;