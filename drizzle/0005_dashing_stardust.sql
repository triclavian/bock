-- Additive migration: retains all history and keeps foreign keys enabled.
ALTER TABLE progress_snapshots ADD COLUMN chart TEXT
  CONSTRAINT progress_snapshots_chart_json CHECK(chart IS NULL OR json_valid(chart));
