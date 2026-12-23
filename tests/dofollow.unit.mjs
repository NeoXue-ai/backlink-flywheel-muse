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

const dofollow = await import('../src/lib/dofollow.ts');
const net = await import('../src/lib/net.ts');

const MIGRATION_0001 = fs.readFileSync(path.resolve('migrations/0001_init.sql'), 'utf8');
const MIGRATION_0002 = fs.readFileSync(path.resolve('migrations/0002_optimize_d1_writes.sql'), 'utf8');
const MIGRATION_0003 = fs.readFileSync(path.resolve('migrations/0003_submission_flywheel.sql'), 'utf8');
const MIGRATION_0004 = fs.readFileSync(path.resolve('migrations/0004_dofollow_detection.sql'), 'utf8');

function createSqliteD1(sqliteDb) {
  function makePrepared(sql, boundArgs = []) {
    return {
      bind(...args) {
        return makePrepared(sql, args);
      },
      async first() {
        return sqliteDb.prepare(sql).get(...boundArgs) ?? null;
      },
      async all() {
        return { results: sqliteDb.prepare(sql).all(...boundArgs), success: true, meta: { changes: 0 } };
      },
      async run() {
        const info = sqliteDb.prepare(sql).run(...boundArgs);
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
    prepare: (sql) => makePrepared(sql),
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      return out;
    },
  };
}

describe('Dofollow HTML Analyzer', () => {
  it('detects standard dofollow links (no rel, rel=noopener, subdomain & query params)', () => {
    const html1 = '<html><body><a href="https://www.mytool.ai/?ref=dir&amp;utm=1" rel="noopener noreferrer" target="_blank">Visit</a></body></html>';
    const r1 = dofollow.analyzeHtmlForDofollow(html1, 'https://dir.tools/tool/mytool', 'mytool.ai');
    assert.equal(r1.link_type, 'dofollow');
    assert.equal(r1.dofollow_matches, 1);
    assert.equal(r1.nofollow_matches, 0);

    const html2 = `<a target=_blank href='https://app.mytool.ai/start'>Launch</a>`;
    const r2 = dofollow.analyzeHtmlForDofollow(html2, 'https://dir.tools/tool/mytool', 'mytool.ai');
    assert.equal(r2.link_type, 'dofollow');
  });

  it('detects nofollow, ugc, sponsored, unquoted rel, and attribute order variations', () => {
    for (const tag of [
      '<a rel="nofollow noopener" href="https://mytool.ai/">Go</a>',
      "<a href='https://mytool.ai/' rel='ugc'>Go</a>",
      '<a href="https://mytool.ai/" rel="sponsored noopener">Go</a>',
      '<a href=https://mytool.ai/ rel=nofollow>Go</a>',
    ]) {
      const res = dofollow.analyzeHtmlForDofollow(`<html><body>${tag}</body></html>`, 'https://dir.tools/item', 'mytool.ai');
      assert.equal(res.link_type, 'nofollow', `expected nofollow for ${tag}`);
      assert.equal(res.nofollow_matches, 1);
      assert.equal(res.dofollow_matches, 0);
    }
  });

  it('prefers dofollow when a page contains both a nofollow link and a dofollow link to the same seed', () => {
    const html = `
      <a href="https://mytool.ai/" rel="nofollow">Logo</a>
      <a href="https://www.mytool.ai/?ref=badge" rel="noopener">Visit Site</a>
    `;
    const res = dofollow.analyzeHtmlForDofollow(html, 'https://dir.tools/item', 'mytool.ai');
    assert.equal(res.link_type, 'dofollow');
    assert.equal(res.dofollow_matches, 1);
    assert.equal(res.nofollow_matches, 1);
  });

  it('respects page-wide <meta name="robots" content="nofollow"> and X-Robots-Tag: nofollow', () => {
    const htmlMeta = '<html><head><meta name="robots" content="index, nofollow"></head><body><a href="https://mytool.ai/">Visit</a></body></html>';
    const rMeta = dofollow.analyzeHtmlForDofollow(htmlMeta, 'https://dir.tools/item', 'mytool.ai');
    assert.equal(rMeta.link_type, 'nofollow');
    assert.equal(rMeta.page_wide_nofollow, true);

    const htmlClean = '<html><body><a href="https://mytool.ai/">Visit</a></body></html>';
    const rHeader = dofollow.analyzeHtmlForDofollow(htmlClean, 'https://dir.tools/item', 'mytool.ai', 'googlebot: nofollow');
    assert.equal(rHeader.link_type, 'nofollow');
    assert.equal(rHeader.page_wide_nofollow, true);
  });

  it('returns unknown when seed link is absent (JS SPA / challenge / scrolled off)', () => {
    const html = '<html><body><a href="https://othertool.ai/">Other</a></body></html>';
    const res = dofollow.analyzeHtmlForDofollow(html, 'https://dir.tools/', 'mytool.ai');
    assert.equal(res.link_type, 'unknown');
  });
});

describe('checkDofollowBatch (D1 integration, deep-page priority, multi-seed single-fetch & SSRF safety)', () => {
  it('checks unchecked active domains, prefers deep pages, handles 403/404/SPA, and updates D1 in batch', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(MIGRATION_0001);
    db.exec(MIGRATION_0002);
    db.exec(MIGRATION_0003);
    db.exec(MIGRATION_0004);

    db.exec(`
      INSERT INTO seed_sites (id, domain, sample_url, source_directory, status, discovered_at) VALUES
        (1, 'seed-one.ai', 'https://seed-one.ai/', 'dir.ai', 'done', '2026-12-16T00:00:00Z'),
        (2, 'seed-two.ai', 'https://seed-two.ai/', 'dir.ai', 'done', '2026-12-16T00:00:00Z');
      INSERT INTO backlink_domains (id, domain, dr, co_occurrence, sample_referring_url, first_seen_at, last_seen_at, global_status) VALUES
        (10, 'gooddir.tools', 70, 2, 'https://gooddir.tools/', '2026-12-16T00:00:00Z', '2026-12-16T01:00:00Z', 'active'),
        (11, 'nfdir.tools', 60, 1, 'https://nfdir.tools/item/one', '2026-12-16T00:00:00Z', '2026-12-16T01:00:00Z', 'active'),
        (12, 'cfblocked.tools', 50, 1, 'https://cfblocked.tools/item/one', '2026-12-16T00:00:00Z', '2026-12-16T01:00:00Z', 'active'),
        (13, 'spamdir.shop', 40, 2, 'https://spamdir.shop/item', '2026-12-16T00:00:00Z', '2026-12-16T01:00:00Z', 'spam');
      INSERT INTO backlink_edges (seed_site_id, backlink_domain_id, referring_url, submitted_by, fetched_at) VALUES
        (1, 10, 'https://gooddir.tools/', 'muse-01', '2026-12-16T02:00:00Z'),
        (2, 10, 'https://gooddir.tools/tool/seed-two', 'muse-01', '2026-12-16T01:00:00Z'),
        (1, 11, 'https://nfdir.tools/item/one', 'muse-01', '2026-12-16T01:00:00Z'),
        (1, 12, 'https://cfblocked.tools/item/one', 'muse-01', '2026-12-16T01:00:00Z');
    `);

    const fetchedUrls = [];
    const mockFetch = async (url) => {
      fetchedUrls.push(String(url));
      if (url === 'https://gooddir.tools/tool/seed-two') {
        return new Response('<a href="https://seed-two.ai/?ref=gooddir">Visit</a>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        });
      }
      if (url === 'https://nfdir.tools/item/one') {
        return new Response('<a href="https://seed-one.ai/" rel="nofollow ugc">Visit</a>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        });
      }
      if (url === 'https://cfblocked.tools/item/one') {
        return new Response('Just a moment...', { status: 403 });
      }
      return new Response('Not found', { status: 404 });
    };

    const env = { DB: createSqliteD1(db) };
    const result = await dofollow.checkDofollowBatch(env, 10, {
      fetchDeps: {
        fetchImpl: mockFetch,
        resolveHost: async () => ['93.184.216.34'],
      },
    });

    assert.equal(result.checked, 3);
    assert.equal(result.dofollow, 1);
    assert.equal(result.nofollow, 1);
    assert.equal(result.unknown, 1);
    assert.equal(result.remaining_unchecked, 0);

    // Must have preferred deep page /tool/seed-two over homepage / for gooddir.tools (never even fetched /)
    assert.equal(fetchedUrls.includes('https://gooddir.tools/tool/seed-two'), true);
    assert.equal(fetchedUrls.includes('https://gooddir.tools/'), false);

    const rows = Object.fromEntries(
      db.prepare('SELECT domain, link_type, link_checked_at FROM backlink_domains').all().map((r) => [r.domain, r])
    );
    assert.equal(rows['gooddir.tools'].link_type, 'dofollow');
    assert.ok(rows['gooddir.tools'].link_checked_at);
    assert.equal(rows['nfdir.tools'].link_type, 'nofollow');
    assert.ok(rows['nfdir.tools'].link_checked_at);
    assert.equal(rows['cfblocked.tools'].link_type, 'unknown');
    assert.ok(rows['cfblocked.tools'].link_checked_at);
    // Spam domain was untouched
    assert.equal(rows['spamdir.shop'].link_checked_at, null);

    // Calling again with default options does 0 work (already checked)
    fetchedUrls.length = 0;
    const second = await dofollow.checkDofollowBatch(env, 10, {
      fetchDeps: { fetchImpl: mockFetch, resolveHost: async () => ['93.184.216.34'] },
    });
    assert.equal(second.checked, 0);
    assert.equal(fetchedUrls.length, 0);
  });

  it('uses workerd-compatible redirect:manual for DoH and rejects 3xx DoH responses', async () => {
    const seenRedirects = [];
    const ips = await net.resolveHostIpsViaDoh('twelve.tools', async (url, init) => {
      seenRedirects.push(init?.redirect);
      if (String(url).includes('type=A&') || String(url).endsWith('type=A')) {
        return new Response(JSON.stringify({ Status: 0, Answer: [{ type: 1, data: '104.21.83.166' }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ Status: 0, Answer: [] }), { status: 200 });
    });
    assert.deepEqual(seenRedirects, ['manual', 'manual']);
    assert.deepEqual(ips, ['104.21.83.166']);

    const redirected = await net.resolveHostIpsViaDoh('twelve.tools', async () => {
      return new Response('', { status: 302, headers: { location: 'https://evil.example/' } });
    });
    assert.equal(redirected, null);
  });
});
