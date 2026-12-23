import { registerHooks } from 'node:module';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && specifier.endsWith('.js')) {
      try {
        return nextResolve(specifier.replace(/\.js$/, '.ts'), context);
      } catch {}
    }
    return nextResolve(specifier, context);
  },
});

const coordinator = await import('../src/lib/coordinator.ts');
const snowball = await import('../src/lib/snowball.ts');
const cryptoLib = await import('../src/lib/crypto.ts');

const MIGRATION_0001 = fs.readFileSync(path.resolve('migrations/0001_init.sql'), 'utf8');
const MIGRATION_0002 = fs.readFileSync(path.resolve('migrations/0002_optimize_d1_writes.sql'), 'utf8');
const MIGRATION_0003 = fs.readFileSync(path.resolve('migrations/0003_submission_flywheel.sql'), 'utf8');
const MIGRATION_0004 = fs.readFileSync(path.resolve('migrations/0004_dofollow_detection.sql'), 'utf8');

function createSqliteD1Spy(sqliteDb) {
  const executed = [];

  function makePrepared(sql, boundArgs = []) {
    return {
      sql,
      boundArgs,
      bind(...args) {
        return makePrepared(sql, args);
      },
      async first() {
        executed.push({ sql, op: 'first' });
        const stmt = sqliteDb.prepare(sql);
        const row = stmt.get(...boundArgs);
        return row ?? null;
      },
      async all() {
        executed.push({ sql, op: 'all' });
        const stmt = sqliteDb.prepare(sql);
        const results = stmt.all(...boundArgs);
        return { results, success: true, meta: { changes: 0 } };
      },
      async run() {
        executed.push({ sql, op: 'run' });
        const stmt = sqliteDb.prepare(sql);
        const info = stmt.run(...boundArgs);
        return {
          success: true,
          meta: {
            changes: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
          },
        };
      },
    };
  }

  return {
    executed,
    clearLog() {
      executed.length = 0;
    },
    DB: {
      prepare(sql) {
        return makePrepared(sql);
      },
      async batch(stmts) {
        const out = [];
        for (const s of stmts) {
          out.push(await s.run());
        }
        return out;
      },
    },
  };
}

describe('D1 Migration 0002: Populated Upgrade Safety & Schema Invariants', () => {
  it('upgrades a populated 0001 database with zero cascade data loss, drops hot indexes, and compacts backlink_edges', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(MIGRATION_0001);

    // Populate representative production data across ALL tables including submissions
    db.exec(`
      INSERT INTO workers (id, name, token_hash, status, created_at)
        VALUES (1, 'muse-01', 'hash1', 'active', '2026-12-16T00:00:00Z');
      INSERT INTO directory_monitors (id, domain, entry_url, status, created_at)
        VALUES (1, 'toolify.ai', 'https://toolify.ai/new', 'active', '2026-12-16T00:00:00Z');
      INSERT INTO seed_sites (id, domain, sample_url, source_directory, status, discovered_at)
        VALUES (10, 'seed-a.ai', 'https://seed-a.ai/', 'toolify.ai', 'done', '2026-12-16T00:00:00Z'),
               (11, 'seed-b.ai', 'https://seed-b.ai/', 'toolify.ai', 'done', '2026-12-16T00:00:00Z');
      INSERT INTO backlink_domains (id, domain, dr, co_occurrence, sample_referring_url, first_seen_at, last_seen_at, global_status, notes)
        VALUES (100, 'topai.tools', 68, 2, 'https://topai.tools/t/a', '2026-12-16T00:00:00Z', '2026-12-16T01:00:00Z', 'active', ''),
               (101, 'spamfarm.shop', 10, 1, 'https://spamfarm.shop/x', '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z', 'spam', 'auto:spam_tld'),
               (102, 'github.com', 96, 2, 'https://github.com/a/b', '2026-12-16T00:00:00Z', '2026-12-16T01:00:00Z', 'unsubmittable', 'auto:unsubmittable_platform');
      INSERT INTO backlink_edges (id, seed_site_id, backlink_domain_id, referring_url, referring_title, anchor_text, dr_at_fetch, submitted_by, fetched_at)
        VALUES (1, 10, 100, 'https://topai.tools/t/old', 'Old', '', 60, 'muse-01', '2026-12-16T00:00:00Z'),
               (2, 10, 100, 'https://topai.tools/t/new', 'New', '', 66, 'muse-01', '2026-12-16T00:30:00Z'),
               (3, 11, 100, 'https://topai.tools/t/b', 'B', '', 68, 'muse-01', '2026-12-16T01:00:00Z'),
               (4, 10, 101, 'https://spamfarm.shop/x', 'Spam', '', 10, 'muse-01', '2026-12-16T00:00:00Z'),
               (5, 10, 102, 'https://github.com/a/b', 'GH', '', 96, 'muse-01', '2026-12-16T00:00:00Z');
      INSERT INTO projects (id, name, domain, url, created_at)
        VALUES (1, 'MySaaS', 'mysaas.io', 'https://mysaas.io', '2026-12-16T00:00:00Z');
      INSERT INTO submissions (id, project_id, backlink_domain_id, status, updated_at)
        VALUES (5, 1, 100, 'submitted', '2026-12-16T02:00:00Z');
    `);

    // Apply migration 0002 inside a transaction (matching D1 migration execution)
    db.exec('BEGIN;');
    db.exec(MIGRATION_0002);
    db.exec('COMMIT;');

    // Foreign key check must pass with zero violations
    const fkViolations = db.prepare('PRAGMA foreign_key_check;').all();
    assert.deepEqual(fkViolations, []);

    // All parent + submissions rows preserved with original IDs (zero cascade loss!)
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM backlink_domains').get().c, 3);
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM seed_sites').get().c, 2);
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM directory_monitors').get().c, 1);
    const subRow = db.prepare('SELECT id, project_id, backlink_domain_id, status FROM submissions').get();
    assert.deepEqual({ ...subRow }, { id: 5, project_id: 1, backlink_domain_id: 100, status: 'submitted' });

    // backlink_edges contains ONLY active deduplicated (backlink_domain_id, seed_site_id) rows keeping newest URL
    const edges = db.prepare('SELECT seed_site_id, backlink_domain_id, referring_url FROM backlink_edges ORDER BY seed_site_id ASC').all();
    assert.equal(edges.length, 2);
    assert.equal(edges[0].seed_site_id, 10);
    assert.equal(edges[0].referring_url, 'https://topai.tools/t/new');
    assert.equal(edges[1].seed_site_id, 11);
    assert.equal(edges[1].referring_url, 'https://topai.tools/t/b');

    // Verify schema invariants: hot indexes dropped, WITHOUT ROWID on backlink_edges, no AUTOINCREMENT on rebuilt tables
    const indexes = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL").all().map((r) => r.name);
    assert.equal(indexes.includes('idx_edges_bd'), false);
    assert.equal(indexes.includes('idx_bd_rank'), false);
    assert.equal(indexes.includes('idx_seed_claim'), true);
    assert.equal(indexes.includes('idx_dir_claim'), true);
    assert.equal(indexes.includes('idx_sub_proj_status'), true);

    const edgesSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'backlink_edges'").get().sql;
    assert.match(edgesSql, /WITHOUT ROWID/i);
    assert.doesNotMatch(edgesSql, /AUTOINCREMENT/i);

    for (const tbl of ['backlink_domains', 'seed_sites', 'directory_monitors', 'submissions']) {
      const tblSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(tbl).sql;
      assert.doesNotMatch(tblSql, /AUTOINCREMENT/i, `${tbl} must not use AUTOINCREMENT`);
    }

    // Subsequent INSERT allocates MAX(id) + 1 cleanly
    const insInfo = db.prepare(
      "INSERT INTO backlink_domains (domain, dr, co_occurrence, first_seen_at, last_seen_at) VALUES ('fresh.tools', 50, 1, '2026-12-16T03:00:00Z', '2026-12-16T03:00:00Z')"
    ).run();
    assert.equal(Number(insInfo.lastInsertRowid), 103);

    // Apply migration 0003 cleanly on top of populated 0002 state
    db.exec('BEGIN;');
    db.exec(MIGRATION_0003);
    db.exec('COMMIT;');

    assert.deepEqual(db.prepare('PRAGMA foreign_key_check;').all(), []);
    const wRow = db.prepare("SELECT name, role, submissions_completed, submissions_attempted FROM workers WHERE name = 'muse-01'").get();
    assert.deepEqual({ ...wRow }, { name: 'muse-01', role: 'collector', submissions_completed: 0, submissions_attempted: 0 });
    const pRow = db.prepare('SELECT id, name, status, daily_target, min_dr, pricing_model FROM projects WHERE id = 1').get();
    assert.deepEqual({ ...pRow }, { id: 1, name: 'MySaaS', status: 'active', daily_target: 5, min_dr: 10, pricing_model: 'freemium' });
    const bdRow = db.prepare("SELECT domain, pricing_type, pricing_note FROM backlink_domains WHERE domain = 'topai.tools'").get();
    assert.deepEqual({ ...bdRow }, { domain: 'topai.tools', pricing_type: 'unknown', pricing_note: '' });
    const subRow3 = db.prepare('SELECT id, status, pricing_tag, leased_by, submitted_day FROM submissions WHERE id = 5').get();
    assert.deepEqual({ ...subRow3 }, { id: 5, status: 'submitted', pricing_tag: 'unknown', leased_by: null, submitted_day: null });

    const indexes3 = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL").all().map((r) => r.name);
    assert.equal(indexes3.includes('idx_sub_proj_day'), true);
    assert.equal(indexes3.includes('idx_sub_lease'), true);
    assert.equal(indexes3.includes('idx_edges_bd'), false);
    assert.equal(indexes3.includes('idx_bd_rank'), false);

    // Apply migration 0004 cleanly on top of populated 0003 state (preserves all 0002 D1 write invariants)
    db.exec('BEGIN;');
    db.exec(MIGRATION_0004);
    db.exec('COMMIT;');

    assert.deepEqual(db.prepare('PRAGMA foreign_key_check;').all(), []);
    const bdRow4 = db.prepare("SELECT domain, link_type, link_checked_at FROM backlink_domains WHERE domain = 'topai.tools'").get();
    assert.deepEqual({ ...bdRow4 }, { domain: 'topai.tools', link_type: 'unknown', link_checked_at: null });
    const indexes4 = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL").all().map((r) => r.name);
    assert.deepEqual(indexes4, indexes3);
  });
});

describe('D1 Write Optimization Verification (Coordinator & Snowball)', () => {
  it('minimizes write queries on brand-new active, existing active, duplicate same-seed, and repeat spam domains', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(MIGRATION_0001);
    db.exec(MIGRATION_0002);

    const spy = createSqliteD1Spy(db);
    const env = { DB: spy.DB, MAX_AUTO_DIRECTORIES: '2' };
    const token = 'bfw_test_token_123';
    const tokenHash = await cryptoLib.sha256Hex(token);
    const futureLease = new Date(Date.now() + 30 * 60_000).toISOString();

    db.prepare(
      "INSERT INTO workers (id, name, token_hash, status, created_at) VALUES (1, 'muse-01', ?, 'active', '2026-12-16T00:00:00Z')"
    ).run(tokenHash);
    db.prepare(
      "INSERT INTO seed_sites (id, domain, sample_url, source_directory, status, leased_by, lease_until, discovered_at) VALUES (1, 'seed1.ai', 'https://seed1.ai/', 'dir.ai', 'leased', 'muse-01', ?, '2026-12-16T00:00:00Z'), (2, 'seed2.ai', 'https://seed2.ai/', 'dir.ai', 'leased', 'muse-01', ?, '2026-12-16T00:00:00Z')"
    ).run(futureLease, futureLease);

    const worker = { id: 1, name: 'muse-01' };

    // 1. Seed 1 submits:
    //    - 2 URLs from SAME active domain (topai.tools, DR 60 and DR 66) -> deduped to 1 domain INSERT + 1 edge INSERT + 0 domain UPDATEs
    //    - 1 brand-new spam domain (spam.shop) -> 1 domain INSERT (co=1) + 0 edge INSERTs + 0 domain UPDATEs
    //    - 1 brand-new ignored platform (github.com) -> 1 domain INSERT (co=1) + 0 edge INSERTs + 0 domain UPDATEs
    spy.clearLog();
    const res1 = await coordinator.submitBacklinks(env, worker, {
      seed_domain: 'seed1.ai',
      status: 'ok',
      backlinks: [
        { referring_url: 'https://en.topai.tools/t/a', dr: 60 },
        { referring_url: 'https://www.topai.tools/t/b', dr: 66 },
        { referring_url: 'https://spam.shop/link', dr: 10 },
        { referring_url: 'https://github.com/org/repo', dr: 96 },
      ],
    });
    assert.equal(res1.saved_new_domains, 1);
    assert.equal(res1.saved_new_edges, 1);
    assert.equal(res1.filtered_noise, 2);

    const writes1 = spy.executed.filter((q) => q.op === 'run').map((q) => q.sql.trim());
    // Must have ZERO UPDATE backlink_domains (no separate co_occurrence recompute!)
    assert.equal(writes1.filter((s) => s.startsWith('UPDATE backlink_domains')).length, 0);
    // Must have ZERO COUNT(DISTINCT seed_site_id) queries
    assert.equal(spy.executed.filter((q) => q.sql.includes('COUNT(DISTINCT')).length, 0);
    // Only 1 backlink_edges INSERT (active only, deduped across the 2 topai.tools URLs; spam & github skipped!)
    assert.equal(writes1.filter((s) => s.includes('INTO backlink_edges')).length, 1);
    // 3 backlink_domains INSERTs (topai.tools, spam.shop, github.com)
    assert.equal(writes1.filter((s) => s.includes('INTO backlink_domains')).length, 3);

    // 2. Seed 2 submits:
    //    - Existing active domain (topai.tools, DR 70) -> 1 edge INSERT + 1 merged domain UPDATE (co_occurrence = 2, DR = 70)
    //    - Repeat spam domain (spam.shop) -> 0 writes!
    //    - Repeat unsubmittable domain (github.com) -> 0 writes!
    spy.clearLog();
    const res2 = await coordinator.submitBacklinks(env, worker, {
      seed_domain: 'seed2.ai',
      status: 'ok',
      backlinks: [
        { referring_url: 'https://zh.topai.tools/t/c', dr: 70 },
        { referring_url: 'https://spam.shop/other', dr: 12 },
        { referring_url: 'https://github.com/other/repo', dr: 96 },
      ],
    });
    assert.equal(res2.saved_new_domains, 0);
    assert.equal(res2.saved_new_edges, 1);
    assert.equal(res2.filtered_noise, 2);

    const writes2 = spy.executed.filter((q) => q.op === 'run').map((q) => q.sql.trim());
    assert.equal(writes2.filter((s) => s.includes('INTO backlink_domains')).length, 0);
    assert.equal(writes2.filter((s) => s.includes('INTO backlink_edges')).length, 1);
    assert.equal(writes2.filter((s) => s.startsWith('UPDATE backlink_domains')).length, 1);

    const topaiRow = db.prepare("SELECT dr, co_occurrence FROM backlink_domains WHERE domain = 'topai.tools'").get();
    assert.equal(topaiRow.dr, 70);
    assert.equal(topaiRow.co_occurrence, 2);

    const spamRow = db.prepare("SELECT co_occurrence, global_status FROM backlink_domains WHERE domain = 'spam.shop'").get();
    assert.equal(spamRow.co_occurrence, 1);
    assert.equal(spamRow.global_status, 'spam');

    // 3. authenticateWorker skips last_seen_at write within 5-minute throttle window (already updated by submitBacklinks!)
    spy.clearLog();
    const authW = await coordinator.authenticateWorker(env, token);
    assert.equal(authW?.name, 'muse-01');
    assert.equal(spy.executed.filter((q) => q.op === 'run').length, 0);

    // 4. probeAndSnowballDirectories skips all probing when skipIfAtDirectoryCap=true and active >= MAX_AUTO_DIRECTORIES
    db.exec(`
      INSERT INTO directory_monitors (domain, entry_url, status, created_at) VALUES
        ('d1.ai', 'https://d1.ai/', 'active', '2026-12-16T00:00:00Z'),
        ('d2.ai', 'https://d2.ai/', 'active', '2026-12-16T00:00:00Z');
    `);
    spy.clearLog();
    const snowRes = await snowball.probeAndSnowballDirectories(env, 5, { skipIfAtDirectoryCap: true });
    assert.equal(snowRes.probed, 0);
    assert.equal(spy.executed.filter((q) => q.op === 'run').length, 0);
    // Only ran the single COUNT(*) on directory_monitors; did NOT scan backlink_domains!
    assert.equal(spy.executed.length, 1);
  });

  it('remains 100% compatible with unmigrated 0001 schema (safe to deploy Worker before running migration 0002)', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(MIGRATION_0001); // Intentionally do NOT apply 0002

    const spy = createSqliteD1Spy(db);
    const env = { DB: spy.DB };
    const futureLease = new Date(Date.now() + 30 * 60_000).toISOString();

    db.exec("INSERT INTO workers (id, name, token_hash, status, created_at) VALUES (1, 'muse-01', 'h', 'active', '2026-12-16T00:00:00Z')");
    db.prepare(
      "INSERT INTO seed_sites (id, domain, sample_url, source_directory, status, leased_by, lease_until, discovered_at) VALUES (1, 's1.ai', 'https://s1.ai/', 'd.ai', 'leased', 'muse-01', ?, '2026-12-16T00:00:00Z'), (2, 's2.ai', 'https://s2.ai/', 'd.ai', 'leased', 'muse-01', ?, '2026-12-16T00:00:00Z')"
    ).run(futureLease, futureLease);

    const worker = { id: 1, name: 'muse-01' };
    await coordinator.submitBacklinks(env, worker, {
      seed_domain: 's1.ai',
      status: 'ok',
      backlinks: [{ referring_url: 'https://dir.tools/a', dr: 50 }],
    });
    await coordinator.submitBacklinks(env, worker, {
      seed_domain: 's2.ai',
      status: 'ok',
      backlinks: [{ referring_url: 'https://dir.tools/b', dr: 55 }],
    });

    const row = db.prepare("SELECT dr, co_occurrence FROM backlink_domains WHERE domain = 'dir.tools'").get();
    assert.equal(row.dr, 55);
    assert.equal(row.co_occurrence, 2);

    const cleaned = await coordinator.cleanExistingBacklinkPool(env);
    assert.equal(cleaned.remaining_active, 1);
  });
});
