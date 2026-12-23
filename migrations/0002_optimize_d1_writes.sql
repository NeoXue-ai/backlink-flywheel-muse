-- Optimize D1 rows_written by removing write-amplifying indexes and AUTOINCREMENT
-- overhead (sqlite_sequence writes) on high-write tables, and compacting backlink_edges
-- into a WITHOUT ROWID table clustered by (backlink_domain_id, seed_site_id).
--
-- Safe rebuild order: drop child tables (backlink_edges, submissions) BEFORE rebuilding
-- parent tables (backlink_domains, seed_sites) so ON DELETE CASCADE never triggers.

PRAGMA defer_foreign_keys = ON;

-- 1. Drop hot secondary indexes that amplified every INSERT/UPDATE on backlink_edges & backlink_domains
DROP INDEX IF EXISTS idx_edges_bd;
DROP INDEX IF EXISTS idx_bd_rank;

-- 2. Rebuild backlink_edges as WITHOUT ROWID clustered by (backlink_domain_id, seed_site_id)
--    Drops INSERT cost from 4 rows_written -> 1 row_written (75% reduction)
--    and keeps only active, deduplicated (backlink_domain_id, seed_site_id) edges.
CREATE TABLE backlink_edges_new (
  seed_site_id INTEGER NOT NULL,
  backlink_domain_id INTEGER NOT NULL,
  referring_url TEXT NOT NULL,
  referring_title TEXT NOT NULL DEFAULT '',
  anchor_text TEXT NOT NULL DEFAULT '',
  dr_at_fetch INTEGER NULL,
  submitted_by TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (backlink_domain_id, seed_site_id)
) WITHOUT ROWID;

INSERT OR IGNORE INTO backlink_edges_new
  (seed_site_id, backlink_domain_id, referring_url, referring_title, anchor_text, dr_at_fetch, submitted_by, fetched_at)
SELECT
  e.seed_site_id,
  e.backlink_domain_id,
  e.referring_url,
  e.referring_title,
  e.anchor_text,
  e.dr_at_fetch,
  e.submitted_by,
  e.fetched_at
FROM backlink_edges e
JOIN backlink_domains bd ON bd.id = e.backlink_domain_id
WHERE bd.global_status = 'active'
ORDER BY e.id DESC;

DROP TABLE backlink_edges;

-- 3. Stage submissions without foreign keys before rebuilding backlink_domains
CREATE TABLE _mig_submissions (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL,
  backlink_domain_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'todo',
  queued_at TEXT NULL,
  submitted_at TEXT NULL,
  proof_url TEXT NULL,
  fail_reason TEXT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO _mig_submissions
  (id, project_id, backlink_domain_id, status, queued_at, submitted_at, proof_url, fail_reason, updated_at)
SELECT
  id, project_id, backlink_domain_id, status, queued_at, submitted_at, proof_url, fail_reason, updated_at
FROM submissions;

DROP TABLE submissions;

-- 4. Rebuild backlink_domains without AUTOINCREMENT (drops INSERT cost from 4 -> 2 rows_written, UPDATE from 2 -> 1)
CREATE TABLE backlink_domains_new (
  id INTEGER PRIMARY KEY,
  domain TEXT NOT NULL UNIQUE,
  dr INTEGER NULL,
  co_occurrence INTEGER NOT NULL DEFAULT 0,
  sample_referring_url TEXT NULL,
  submit_url_hint TEXT NULL,
  has_sitemap INTEGER NOT NULL DEFAULT -1,
  detected_entry_url TEXT NULL,
  probed_at TEXT NULL,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  global_status TEXT NOT NULL DEFAULT 'active',
  notes TEXT NOT NULL DEFAULT ''
);

INSERT INTO backlink_domains_new
  (id, domain, dr, co_occurrence, sample_referring_url, submit_url_hint, has_sitemap, detected_entry_url, probed_at, first_seen_at, last_seen_at, global_status, notes)
SELECT
  id, domain, dr, co_occurrence, sample_referring_url, submit_url_hint, has_sitemap, detected_entry_url, probed_at, first_seen_at, last_seen_at, global_status, notes
FROM backlink_domains;

DROP TABLE backlink_domains;
ALTER TABLE backlink_domains_new RENAME TO backlink_domains;

-- 5. Rebuild seed_sites without AUTOINCREMENT (drops INSERT cost from 4 -> 3 rows_written)
CREATE TABLE seed_sites_new (
  id INTEGER PRIMARY KEY,
  domain TEXT NOT NULL UNIQUE,
  sample_url TEXT NOT NULL,
  source_directory TEXT NOT NULL,
  discovered_by TEXT NULL,
  status TEXT NOT NULL DEFAULT 'ready',
  leased_by TEXT NULL,
  lease_until TEXT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  dr INTEGER NULL,
  linking_websites_count INTEGER NULL,
  backlink_count_fetched INTEGER NOT NULL DEFAULT 0,
  discovered_at TEXT NOT NULL,
  last_checked_at TEXT NULL
);

INSERT INTO seed_sites_new
  (id, domain, sample_url, source_directory, discovered_by, status, leased_by, lease_until, retry_count, dr, linking_websites_count, backlink_count_fetched, discovered_at, last_checked_at)
SELECT
  id, domain, sample_url, source_directory, discovered_by, status, leased_by, lease_until, retry_count, dr, linking_websites_count, backlink_count_fetched, discovered_at, last_checked_at
FROM seed_sites;

DROP TABLE seed_sites;
ALTER TABLE seed_sites_new RENAME TO seed_sites;
CREATE INDEX IF NOT EXISTS idx_seed_claim ON seed_sites(status, lease_until, discovered_at);

-- 6. Rebuild directory_monitors without AUTOINCREMENT (drops INSERT cost from 4 -> 3 rows_written)
CREATE TABLE directory_monitors_new (
  id INTEGER PRIMARY KEY,
  domain TEXT NOT NULL UNIQUE,
  entry_url TEXT NOT NULL,
  check_interval_hours INTEGER NOT NULL DEFAULT 24,
  status TEXT NOT NULL DEFAULT 'active',
  fail_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  leased_by TEXT NULL,
  lease_until TEXT NULL,
  last_checked_at TEXT NULL,
  next_check_at TEXT NULL,
  created_at TEXT NOT NULL
);

INSERT INTO directory_monitors_new
  (id, domain, entry_url, check_interval_hours, status, fail_count, last_error, leased_by, lease_until, last_checked_at, next_check_at, created_at)
SELECT
  id, domain, entry_url, check_interval_hours, status, fail_count, last_error, leased_by, lease_until, last_checked_at, next_check_at, created_at
FROM directory_monitors;

DROP TABLE directory_monitors;
ALTER TABLE directory_monitors_new RENAME TO directory_monitors;
CREATE INDEX IF NOT EXISTS idx_dir_claim ON directory_monitors(status, next_check_at, lease_until);

-- 7. Finalize backlink_edges & restore submissions with foreign keys intact
ALTER TABLE backlink_edges_new RENAME TO backlink_edges;

CREATE TABLE submissions (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  backlink_domain_id INTEGER NOT NULL REFERENCES backlink_domains(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'todo',
  queued_at TEXT NULL,
  submitted_at TEXT NULL,
  proof_url TEXT NULL,
  fail_reason TEXT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(project_id, backlink_domain_id)
);

INSERT INTO submissions
  (id, project_id, backlink_domain_id, status, queued_at, submitted_at, proof_url, fail_reason, updated_at)
SELECT
  id, project_id, backlink_domain_id, status, queued_at, submitted_at, proof_url, fail_reason, updated_at
FROM _mig_submissions;

DROP TABLE _mig_submissions;
CREATE INDEX IF NOT EXISTS idx_sub_proj_status ON submissions(project_id, status);

PRAGMA defer_foreign_keys = OFF;
