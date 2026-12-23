-- Additive schema migration for Submitter Flywheel:
-- role-isolated submitter workers, rich project submission profiles,
-- global pricing/reciprocal backlink tags, and daily-quota leased submissions.
-- Preserves 0002 D1 write optimizations (no table rebuilds, no hot mining index changes).

-- 1. Workers: role isolation & submission counters
ALTER TABLE workers ADD COLUMN role TEXT NOT NULL DEFAULT 'collector';
ALTER TABLE workers ADD COLUMN submissions_completed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE workers ADD COLUMN submissions_attempted INTEGER NOT NULL DEFAULT 0;

-- 2. Projects: centralized submission profile & daily pacing controls
ALTER TABLE projects ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE projects ADD COLUMN daily_target INTEGER NOT NULL DEFAULT 5;
ALTER TABLE projects ADD COLUMN min_dr INTEGER NOT NULL DEFAULT 10;
ALTER TABLE projects ADD COLUMN min_co_occurrence INTEGER NOT NULL DEFAULT 1;
ALTER TABLE projects ADD COLUMN tagline TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN contact_email TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN categories TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN logo_url TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN screenshot_url TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN pricing_model TEXT NOT NULL DEFAULT 'freemium';
ALTER TABLE projects ADD COLUMN extra_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN updated_at TEXT NULL;

-- 3. Backlink domains: global pricing / reciprocal discovery tags
ALTER TABLE backlink_domains ADD COLUMN pricing_type TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE backlink_domains ADD COLUMN pricing_note TEXT NOT NULL DEFAULT '';

-- 4. Submissions: atomic leasing, worker attribution, UTC+8 daily quota tracking & proof details
ALTER TABLE submissions ADD COLUMN leased_by TEXT NULL;
ALTER TABLE submissions ADD COLUMN lease_until TEXT NULL;
ALTER TABLE submissions ADD COLUMN submitted_by TEXT NULL;
ALTER TABLE submissions ADD COLUMN submitted_day TEXT NULL;
ALTER TABLE submissions ADD COLUMN submit_url TEXT NULL;
ALTER TABLE submissions ADD COLUMN pricing_tag TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE submissions ADD COLUMN reciprocal_note TEXT NULL;

-- 5. Indexes on low-write submissions table only (zero impact on mining hot paths)
CREATE INDEX IF NOT EXISTS idx_sub_proj_day ON submissions(project_id, submitted_day);
CREATE INDEX IF NOT EXISTS idx_sub_lease ON submissions(status, lease_until);
