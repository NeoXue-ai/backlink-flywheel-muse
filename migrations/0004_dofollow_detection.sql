-- Additive schema migration for automatic Dofollow / Nofollow verification.
-- Preserves 0002 D1 write optimizations (no table rebuilds, no hot secondary indexes).

ALTER TABLE backlink_domains ADD COLUMN link_type TEXT NOT NULL DEFAULT 'unknown'; -- unknown | dofollow | nofollow
ALTER TABLE backlink_domains ADD COLUMN link_checked_at TEXT NULL;
