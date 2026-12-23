-- Initial D1 schema for Backlink Flywheel Hub (Multi-Muse Distributed Coordinator)

CREATE TABLE IF NOT EXISTS workers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active', -- active | revoked
  directories_crawled INTEGER NOT NULL DEFAULT 0,
  seeds_checked INTEGER NOT NULL DEFAULT 0,
  backlinks_submitted INTEGER NOT NULL DEFAULT 0,
  last_seen_at TEXT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS directory_monitors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain TEXT NOT NULL UNIQUE,
  entry_url TEXT NOT NULL,
  check_interval_hours INTEGER NOT NULL DEFAULT 24,
  status TEXT NOT NULL DEFAULT 'active', -- active | paused | error | rejected
  fail_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  leased_by TEXT NULL,
  lease_until TEXT NULL,
  last_checked_at TEXT NULL,
  next_check_at TEXT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS seed_sites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain TEXT NOT NULL UNIQUE,
  sample_url TEXT NOT NULL,
  source_directory TEXT NOT NULL,
  discovered_by TEXT NULL,
  status TEXT NOT NULL DEFAULT 'ready', -- ready | leased | done | skipped
  leased_by TEXT NULL,
  lease_until TEXT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  dr INTEGER NULL,
  linking_websites_count INTEGER NULL,
  backlink_count_fetched INTEGER NOT NULL DEFAULT 0,
  discovered_at TEXT NOT NULL,
  last_checked_at TEXT NULL
);

CREATE TABLE IF NOT EXISTS backlink_domains (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain TEXT NOT NULL UNIQUE,
  dr INTEGER NULL,
  co_occurrence INTEGER NOT NULL DEFAULT 0,
  sample_referring_url TEXT NULL,
  submit_url_hint TEXT NULL,
  has_sitemap INTEGER NOT NULL DEFAULT -1, -- -1=unprobed, 0=no, 1=yes
  detected_entry_url TEXT NULL,
  probed_at TEXT NULL,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  global_status TEXT NOT NULL DEFAULT 'active', -- active | unsubmittable | spam
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS backlink_edges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seed_site_id INTEGER NOT NULL REFERENCES seed_sites(id) ON DELETE CASCADE,
  backlink_domain_id INTEGER NOT NULL REFERENCES backlink_domains(id) ON DELETE CASCADE,
  referring_url TEXT NOT NULL,
  referring_title TEXT NOT NULL DEFAULT '',
  anchor_text TEXT NOT NULL DEFAULT '',
  dr_at_fetch INTEGER NULL,
  submitted_by TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  UNIQUE(seed_site_id, backlink_domain_id, referring_url)
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  domain TEXT NOT NULL UNIQUE,
  url TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  backlink_domain_id INTEGER NOT NULL REFERENCES backlink_domains(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'todo', -- todo | queued | submitted | live | failed | skipped
  queued_at TEXT NULL,
  submitted_at TEXT NULL,
  proof_url TEXT NULL,
  fail_reason TEXT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(project_id, backlink_domain_id)
);

CREATE INDEX IF NOT EXISTS idx_dir_claim ON directory_monitors(status, next_check_at, lease_until);
CREATE INDEX IF NOT EXISTS idx_seed_claim ON seed_sites(status, lease_until, discovered_at);
CREATE INDEX IF NOT EXISTS idx_bd_rank ON backlink_domains(global_status, co_occurrence DESC, dr DESC);
CREATE INDEX IF NOT EXISTS idx_edges_bd ON backlink_edges(backlink_domain_id);
CREATE INDEX IF NOT EXISTS idx_sub_proj_status ON submissions(project_id, status);
