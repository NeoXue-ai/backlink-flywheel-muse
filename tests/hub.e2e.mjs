import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 18788;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_TOKEN = 'local-dev-admin-token-change-in-prod';

async function mcpCall(token, method, params, id = 1) {
  const body = id === null ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id, method, params };
  return fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

function parseToolPayload(rpcJson) {
  const text = rpcJson.result?.content?.[0]?.text ?? '{}';
  return {
    isError: Boolean(rpcJson.result?.isError),
    data: JSON.parse(text),
  };
}

describe('Backlink Flywheel Hub E2E (Real Wrangler Workers Runtime + Local D1 + Remote MCP)', () => {
  let proc;
  let persistDir;

  before(async () => {
    persistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-hub-d1-'));
    // Apply migrations cleanly into isolated temporary local D1 state
    execSync(
      `npx wrangler d1 migrations apply backlink-flywheel-db --local --persist-to "${persistDir}"`,
      { stdio: 'pipe', input: 'y\n' }
    );

    proc = spawn(
      'npx',
      ['wrangler', 'dev', '--local', '--port', String(PORT), '--persist-to', persistDir, '--inspector-port', '0'],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    // Wait until /health responds 200
    const deadline = Date.now() + 25_000;
    let ready = false;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${BASE}/health`);
        if (res.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 400));
    }
    if (!ready) {
      throw new Error('wrangler dev failed to become healthy within 25s');
    }
  });

  after(async () => {
    if (proc) {
      proc.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 500));
    }
    if (persistDir) {
      fs.rmSync(persistDir, { recursive: true, force: true });
    }
  });

  it('verifies strict per-worker auth isolation, atomic zero-dup leasing, MCP flow, PSL dedup & admin export', async () => {
    const adminHeaders = {
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      'Content-Type': 'application/json',
    };

    // 1. Admin endpoint rejects unauthenticated requests
    const unauth = await fetch(`${BASE}/admin/stats`);
    assert.equal(unauth.status, 401);

    // 2. Provision 2 isolated Muse workers
    const provRes = await fetch(`${BASE}/admin/workers`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ prefix: 'muse', count: 2 }),
    });
    assert.equal(provRes.status, 201);
    const provData = await provRes.json();
    assert.equal(provData.workers.length, 2);
    const token1 = provData.workers[0].token;
    const token2 = provData.workers[1].token;

    // 3. Worker token CANNOT access admin API ("只能看到该看的内容")
    const workerOnAdmin = await fetch(`${BASE}/admin/export`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    assert.equal(workerOnAdmin.status, 401);

    // 4. MCP Streamable HTTP handshake & tool list (strictly zero server-side instructions)
    const initRes = await mcpCall(token1, 'initialize', { protocolVersion: '2025-03-26' });
    assert.equal(initRes.status, 200);
    const initJson = await initRes.json();
    assert.equal(initJson.result.serverInfo.name, 'backlink-flywheel-hub');
    assert.equal(initJson.result.instructions, undefined);

    // 4b. Console HTML & stats APIs contain zero tutorial docs or SOP text
    const homeHtml = await (await fetch(`${BASE}/`)).text();
    assert.equal(homeHtml.includes('快速接入指南'), false);
    assert.equal(homeHtml.includes('SOP'), false);
    const workerMe = await (await fetch(`${BASE}/worker/me`, { headers: { Authorization: `Bearer ${token1}` } })).json();
    assert.equal(workerMe.sop, undefined);
    const statsJson = await (await fetch(`${BASE}/admin/stats`, { headers: adminHeaders })).json();
    assert.equal(statsJson.sop, undefined);

    const notifRes = await mcpCall(token1, 'notifications/initialized', undefined, null);
    assert.equal(notifRes.status, 202);

    const listRes = await mcpCall(token1, 'tools/list');
    const listJson = await listRes.json();
    assert.deepEqual(
      listJson.result.tools.map((t) => t.name),
      ['claim_work', 'submit_directory_sites', 'submit_backlinks']
    );

    // 5. Admin seeds 1 directory
    const dirRes = await fetch(`${BASE}/admin/directories`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ url: 'https://www.toolify.ai/new' }),
    });
    assert.equal(dirRes.status, 201);

    // 6. Atomic directory claim: muse-01 wins toolify.ai; muse-02 gets idle (zero duplication)
    const claim1 = parseToolPayload(await (await mcpCall(token1, 'tools/call', { name: 'claim_work', arguments: {} })).json());
    assert.equal(claim1.isError, false);
    assert.equal(claim1.data.task_type, 'crawl_directory');
    assert.equal(claim1.data.domain, 'toolify.ai');
    const dirId = claim1.data.directory_id;

    const claim2 = parseToolPayload(await (await mcpCall(token2, 'tools/call', { name: 'claim_work', arguments: {} })).json());
    assert.equal(claim2.data.task_type, 'idle');

    // 7. muse-02 cannot hijack muse-01's leased directory
    const hijack = parseToolPayload(
      await (
        await mcpCall(token2, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: { directory_id: dirId, sites: ['hijack.ai'] },
        })
      ).json()
    );
    assert.equal(hijack.isError, true);

    // 8. muse-01 submits mined sites -> Hub deduplicates & immediately leases 2 to muse-01, leaves 2 ready
    const subDir = parseToolPayload(
      await (
        await mcpCall(token1, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: {
            directory_id: dirId,
            status: 'ok',
            sites: [
              'https://stackie.ai/?utm_source=toolify',
              'https://www.stackie.ai/',
              'https://onehop.ai/',
              'https://pwr.build/',
              'https://saparo.ai/',
              'https://github.com/org/repo',
              'https://www.toolify.ai/about',
            ],
          },
        })
      ).json()
    );
    assert.equal(subDir.isError, false);
    assert.equal(subDir.data.new_unique_sites, 4);
    assert.equal(subDir.data.assigned_sites.length, 4);
    const m1Domains = subDir.data.assigned_sites.map((s) => s.seed_domain);

    // Insert 2 more sites directly so muse-02 can claim disjoint seeds
    await fetch(`${BASE}/admin/directories`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ url: 'https://seconddir.example.com' }),
    });
    const claimDir2 = parseToolPayload(await (await mcpCall(token2, 'tools/call', { name: 'claim_work', arguments: {} })).json());
    assert.equal(claimDir2.data.task_type, 'crawl_directory');
    const subDir2 = parseToolPayload(
      await (
        await mcpCall(token2, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: {
            directory_id: claimDir2.data.directory_id,
            status: 'ok',
            sites: ['https://extra-a.ai/', 'https://extra-b.ai/'],
          },
        })
      ).json()
    );
    assert.equal(subDir2.data.assigned_sites.length, 2);
    const m2Domains = subDir2.data.assigned_sites.map((s) => s.seed_domain);
    for (const d of m2Domains) {
      assert.equal(m1Domains.includes(d), false);
    }

    // 10. muse-01 submits blocked -> released back to ready
    const blocked = parseToolPayload(
      await (
        await mcpCall(token1, 'tools/call', {
          name: 'submit_backlinks',
          arguments: { seed_domain: m1Domains[1], status: 'blocked', note: 'turnstile' },
        })
      ).json()
    );
    assert.equal(blocked.data.status, 'released');

    // 11. Both workers submit Ahrefs backlinks -> PSL dedup, same-seed dedup, spam/platform filter, co_occurrence=2
    const bl1 = parseToolPayload(
      await (
        await mcpCall(token1, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: m1Domains[0],
            status: 'ok',
            seed_dr: 24,
            linking_websites: 15,
            backlinks: [
              { referring_url: 'https://en.topai.tools/t/demo?utm_source=x#top', dr: 66 },
              { referring_url: 'https://www.topai.tools/t/duplicate-same-seed', dr: 62 },
              { referring_url: 'https://twelve.tools/discordcatalog', dr: 86 },
              { referring_url: 'https://10015.io/product-finder', dr: 53 },
              { referring_url: 'https://ainote.tw/stackie-ai-intelligent-note-taking-and-ai-content-management-tools-efficiently-organize-your-notes-and-ideas/', dr: 5 },
              { referring_url: 'https://2334173.xyz/spam', dr: 10 },
              { referring_url: 'https://pageseotoolkit.shop/706980d7-some-super-long-pbn-keyword-slug-for-seo-link-farm-network', dr: 0 },
              { referring_url: 'https://seoexpress-professional-white-hat-team.store/i-rememember-starting-out-with-zero-organic-visits-and-feeling-lost-about-how-to-get-google-ranking', dr: 48 },
              { referring_url: 'https://sitebacklinkchecker.space/dir/powerful-seo-backlinks-175203', dr: 12 },
              { referring_url: 'https://kfqz.blog2learn.com/85274824/integrated-marketing-communication-strategies-does-miraga-intimate-deliver', dr: 50 },
              { referring_url: 'https://ycm.info/4c543f3b5deac7b17f0f41f2fa036f08-l/', dr: 19 },
              { referring_url: 'https://way2check.art/page-2e86e698e80b92b12c2efc412b65af2b.html', dr: 4 },
              { referring_url: 'https://www.topbillion.net/domains/13636/99d21b5164a5633154728b846f0eea9d/', dr: 14 },
              { referring_url: 'https://uncledspizza.com/domain-authority-tools/expert-dofollow-link-building-for-higher-da-and-dr-scores-build-lasting-authority-with-safe-link-velocity-53195f.html', dr: 1 },
              { referring_url: 'https://xxvid.download/blog/5-free-face-swap-porn-tools-one-click-face-swapping', dr: 19 },
              { referring_url: 'https://www.wzz55.com/click/plrs-sh.html', dr: 16 },
              { referring_url: 'https://plrdownloadshub.com/all/1070/3.html', dr: 14 },
              { referring_url: 'https://normalblog.com/post-123', dr: 22, title: 'Buy Cheap Backlinks and PBN Links Fast' },
              { referring_url: 'https://www.forbes.com/sites/ai-news', dr: 94 },
              { referring_url: 'https://github.com/awesome/ai', dr: 96 },
              { referring_url: `https://${m1Domains[0]}/self`, dr: 24 },
            ],
          },
        })
      ).json()
    );
    assert.equal(bl1.data.saved_new_domains, 4);
    assert.equal(bl1.data.saved_new_edges, 4);

    const bl2 = parseToolPayload(
      await (
        await mcpCall(token2, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: m2Domains[0],
            status: 'ok',
            seed_dr: 18,
            backlinks: [
              { referring_url: 'https://zh.topai.tools/t/other', dr: 68 },
              { referring_url: 'https://fazier.com/launches/other', dr: 74 },
              { referring_url: 'https://pageseotoolkit.shop/repeat-spam', dr: 5 },
              { referring_url: 'https://github.com/another/repo', dr: 96 },
            ],
          },
        })
      ).json()
    );
    assert.equal(bl2.data.saved_new_domains, 1);
    assert.equal(bl2.data.saved_new_edges, 2);

    // 12. Admin export verifies clean output (topai.tools co=2, DR 68; spam, hacked URLs, forbes & github excluded)
    const expAllRes = await fetch(`${BASE}/admin/export?format=json&min_co=1&min_dr=0`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert.equal(expAllRes.status, 200);
    const expAllData = await expAllRes.json();
    assert.deepEqual(
      expAllData.items.map((i) => i.domain).sort(),
      ['10015.io', 'ainote.tw', 'fazier.com', 'topai.tools', 'twelve.tools']
    );

    const expRes = await fetch(`${BASE}/admin/export?format=json&min_co=2`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert.equal(expRes.status, 200);
    const expData = await expRes.json();
    assert.equal(expData.count, 1);
    assert.equal(expData.items[0].domain, 'topai.tools');
    assert.equal(expData.items[0].co_occurrence, 2);
    assert.equal(expData.items[0].dr, 68);

    // 12b. Admin clean & manual status PATCH work
    const cleanRes = await fetch(`${BASE}/admin/clean`, {
      method: 'POST',
      headers: adminHeaders,
      body: '{}',
    });
    assert.equal(cleanRes.status, 200);
    const cleanData = await cleanRes.json();
    assert.equal(cleanData.remaining_active, 5);

    const fazier = expAllData.items.find((i) => i.domain === 'fazier.com');
    const patchRes = await fetch(`${BASE}/admin/backlinks/${fazier.backlink_domain_id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ global_status: 'unsubmittable' }),
    });
    assert.equal(patchRes.status, 200);

    const expAfterPatch = await (
      await fetch(`${BASE}/admin/export?format=json&min_co=1&min_dr=0`, {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      })
    ).json();
    assert.equal(expAfterPatch.count, 4);
    assert.equal(expAfterPatch.items.some((i) => i.domain === 'topai.tools'), true);
    assert.equal(expAfterPatch.items.some((i) => i.domain === 'fazier.com'), false);

    // 12b-2. Dofollow PATCH, export link_type filter, CSV link_type column & /admin/stats counts
    const topai = expAfterPatch.items.find((i) => i.domain === 'topai.tools');
    const twelve = expAfterPatch.items.find((i) => i.domain === 'twelve.tools');
    const dfPatch = await fetch(`${BASE}/admin/backlinks/${topai.backlink_domain_id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ link_type: 'dofollow' }),
    });
    assert.equal(dfPatch.status, 200);
    assert.equal((await dfPatch.json()).link_type, 'dofollow');

    const nfPatch = await fetch(`${BASE}/admin/backlinks/${twelve.backlink_domain_id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ link_type: 'nofollow' }),
    });
    assert.equal(nfPatch.status, 200);

    const badLtPatch = await fetch(`${BASE}/admin/backlinks/${topai.backlink_domain_id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ link_type: 'invalid_val' }),
    });
    assert.equal(badLtPatch.status, 400);

    const expDfOnly = await (
      await fetch(`${BASE}/admin/export?format=json&link_type=dofollow&min_co=1&min_dr=0`, {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      })
    ).json();
    assert.deepEqual(expDfOnly.items.map((i) => i.domain), ['topai.tools']);
    assert.equal(expDfOnly.items[0].link_type, 'dofollow');

    const csvDfOnly = await (
      await fetch(`${BASE}/admin/export?format=csv&link_type=dofollow&min_co=1&min_dr=0`, {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      })
    ).text();
    assert.match(csvDfOnly, /link_type/);
    assert.match(csvDfOnly, /topai\.tools.*dofollow/);

    const statsAfterDf = await (await fetch(`${BASE}/admin/stats`, { headers: adminHeaders })).json();
    assert.equal(statsAfterDf.dofollow_backlinks, 1);
    assert.equal(statsAfterDf.nofollow_backlinks, 1);

    // 12c. Spam audit list shows reasons & manual restore (manual_keep) survives subsequent auto-clean
    const spamList = await (
      await fetch(`${BASE}/admin/export?format=json&status=spam&min_co=1&min_dr=0`, {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      })
    ).json();
    const spamByDomain = Object.fromEntries(spamList.items.map((i) => [i.domain, i]));
    assert.equal(spamByDomain['pageseotoolkit.shop']?.notes, 'auto:spam_tld');
    assert.equal(spamByDomain['seoexpress-professional-white-hat-team.store']?.notes, 'auto:spam_tld');
    assert.equal(spamByDomain['sitebacklinkchecker.space']?.notes, 'auto:spam_domain');
    assert.equal(spamByDomain['blog2learn.com']?.notes, 'auto:spam_domain');
    assert.equal(spamByDomain['ycm.info']?.notes, 'auto:spam_url_path');
    assert.equal(spamByDomain['way2check.art']?.notes, 'auto:spam_url_path');
    assert.equal(spamByDomain['topbillion.net']?.notes, 'auto:spam_url_path');
    assert.equal(spamByDomain['uncledspizza.com']?.notes, 'auto:spam_url_path');
    assert.equal(spamByDomain['xxvid.download']?.notes, 'auto:spam_tld');
    assert.equal(spamByDomain['wzz55.com']?.notes, 'auto:spam_url_path');
    assert.equal(spamByDomain['plrdownloadshub.com']?.notes, 'auto:spam_url_path');
    assert.equal(spamByDomain['normalblog.com']?.notes, 'auto:spam_title');

    const restoreRes = await fetch(`${BASE}/admin/backlinks/${spamByDomain['normalblog.com'].backlink_domain_id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ global_status: 'active' }),
    });
    assert.equal(restoreRes.status, 200);
    const restoreJson = await restoreRes.json();
    assert.equal(restoreJson.notes, 'manual_keep');

    // Re-running /admin/clean must NOT re-block a manually kept domain
    await fetch(`${BASE}/admin/clean`, { method: 'POST', headers: adminHeaders, body: '{}' });
    const afterCleanActive = await (
      await fetch(`${BASE}/admin/export?format=json&min_co=1&min_dr=0`, {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      })
    ).json();
    assert.equal(afterCleanActive.items.some((i) => i.domain === 'normalblog.com'), true);

    // 12d. Admin directory PATCH works
    const dirsList = await (await fetch(`${BASE}/admin/directories`, { headers: adminHeaders })).json();
    const firstDir = dirsList.items[0];
    const dirPatch = await fetch(`${BASE}/admin/directories/${firstDir.id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'rejected' }),
    });
    assert.equal(dirPatch.status, 200);
    assert.equal((await dirPatch.json()).status, 'rejected');

    // 13. Revoking muse-02 immediately blocks its token
    const revRes = await fetch(`${BASE}/admin/workers/muse-02`, {
      method: 'DELETE',
      headers: adminHeaders,
    });
    assert.equal(revRes.status, 200);
    const afterRevoke = await mcpCall(token2, 'ping');
    assert.equal(afterRevoke.status, 401);
  });

  it('enforces security audit fixes F-01 through F-09 end-to-end', async () => {
    const adminHeaders = {
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      'Content-Type': 'application/json',
    };

    // Provision 2 fresh workers for security regression tests
    const provRes = await fetch(`${BASE}/admin/workers`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ names: ['sec-a', 'sec-b'] }),
    });
    assert.equal(provRes.status, 201);
    const provData = await provRes.json();
    const tokenA = provData.workers[0].token;
    const tokenB = provData.workers[1].token;

    // F-04: Security response headers on /, /health, 404, 401, /admin/*, /worker/*, /mcp
    const checkSecHeaders = (res, expectNoStore = false) => {
      assert.match(res.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
      assert.match(res.headers.get('permissions-policy') ?? '', /camera=\(\)/);
      if (expectNoStore) {
        assert.equal(res.headers.get('cache-control'), 'no-store');
      }
    };

    const homeRes = await fetch(`${BASE}/`);
    assert.equal(homeRes.status, 200);
    checkSecHeaders(homeRes, false);
    const homeHtml = await homeRes.text();
    // F-05: Admin UI has no copyNewWorkerUrl / ?token= entry
    assert.equal(homeHtml.includes('copyNewWorkerUrl'), false);
    assert.equal(homeHtml.includes('/mcp?token='), false);

    checkSecHeaders(await fetch(`${BASE}/health`), false);
    const notFoundRes = await fetch(`${BASE}/.env`);
    assert.equal(notFoundRes.status, 404);
    checkSecHeaders(notFoundRes, false);

    const unauthAdminRes = await fetch(`${BASE}/admin/stats`);
    assert.equal(unauthAdminRes.status, 401);
    checkSecHeaders(unauthAdminRes, true);

    const exportRes = await fetch(`${BASE}/admin/export?format=json`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert.equal(exportRes.status, 200);
    checkSecHeaders(exportRes, true);

    const workerMeRes = await fetch(`${BASE}/worker/me`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(workerMeRes.status, 200);
    checkSecHeaders(workerMeRes, true);

    const mcpGetRes = await fetch(`${BASE}/mcp`);
    assert.equal(mcpGetRes.status, 405);
    checkSecHeaders(mcpGetRes, true);

    const mcpPingRes = await mcpCall(tokenA, 'ping');
    assert.equal(mcpPingRes.status, 200);
    checkSecHeaders(mcpPingRes, true);

    // F-05: Query token (?token=...) is rejected with 401 on /worker/me and /mcp
    const queryWorkerRes = await fetch(`${BASE}/worker/me?token=${encodeURIComponent(tokenA)}`);
    assert.equal(queryWorkerRes.status, 401);
    const queryMcpRes = await fetch(`${BASE}/mcp?token=${encodeURIComponent(tokenA)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    assert.equal(queryMcpRes.status, 401);

    // F-08: Invalid JSON on /admin/workers returns 500 with generic sanitized error (no SyntaxError leak)
    const badJsonRes = await fetch(`${BASE}/admin/workers`, {
      method: 'POST',
      headers: adminHeaders,
      body: '{invalid-json',
    });
    assert.equal(badJsonRes.status, 500);
    checkSecHeaders(badJsonRes, true);
    assert.deepEqual(await badJsonRes.json(), { error: 'Internal server error' });

    // F-01: Seed 2 fresh active directories & 1 paused directory
    await fetch(`${BASE}/admin/directories`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        urls: ['https://secdir-alpha.net/new', 'https://secdir-beta.net/new', 'https://secdir-paused.net/new'],
      }),
    });
    const dirs2 = (await (await fetch(`${BASE}/admin/directories`, { headers: adminHeaders })).json()).items;
    const dirAlpha = dirs2.find((d) => d.domain === 'secdir-alpha.net');
    const dirBeta = dirs2.find((d) => d.domain === 'secdir-beta.net');
    const dirPaused = dirs2.find((d) => d.domain === 'secdir-paused.net');
    assert.ok(dirAlpha && dirBeta && dirPaused);

    // Pause dirPaused
    const pauseRes = await fetch(`${BASE}/admin/directories/${dirPaused.id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'paused' }),
    });
    assert.equal(pauseRes.status, 200);

    // F-06: PATCH /admin/directories/:id rejects javascript:, //evil.com, internal & IP URLs with 400
    for (const badEntry of ['javascript:alert(1)', '//evil.com/x', 'http://127.0.0.1/', 'https://foo.internal/']) {
      const badPatch = await fetch(`${BASE}/admin/directories/${dirAlpha.id}`, {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({ entry_url: badEntry }),
      });
      assert.equal(badPatch.status, 400, `expected 400 for bad entry_url ${badEntry}`);
    }
    const okPatch = await fetch(`${BASE}/admin/directories/${dirAlpha.id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ entry_url: 'https://secdir-alpha.net/latest' }),
    });
    assert.equal(okPatch.status, 200);

    // F-01: Worker A CANNOT submit to an unleased active directory or a paused directory
    const submitUnleasedDir = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: { directory_id: dirAlpha.id, status: 'ok', sites: ['https://injected-unleased.org/'] },
        })
      ).json()
    );
    assert.equal(submitUnleasedDir.isError, true);

    const submitPausedDir = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: { directory_id: dirPaused.id, status: 'ok', sites: ['https://injected-paused.org/'] },
        })
      ).json()
    );
    assert.equal(submitPausedDir.isError, true);

    // F-01: Worker A CANNOT submit_backlinks for a nonexistent seed (auto-create worker_direct removed)
    const submitNonexistentSeed = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: 'nonexistent-forged-seed.org',
            status: 'ok',
            backlinks: [{ referring_url: 'https://poison-attacker.org/p', dr: 95 }],
          },
        })
      ).json()
    );
    assert.equal(submitNonexistentSeed.isError, true);

    // Worker A claims a directory; second directory claim while holding 1 must NOT hoard another directory
    const claimA1 = parseToolPayload(
      await (await mcpCall(tokenA, 'tools/call', { name: 'claim_work', arguments: { prefer: 'directory' } })).json()
    );
    assert.equal(claimA1.isError, false);
    assert.equal(claimA1.data.task_type, 'crawl_directory');
    const claimedDirId = claimA1.data.directory_id;

    const claimA2 = parseToolPayload(
      await (await mcpCall(tokenA, 'tools/call', { name: 'claim_work', arguments: { prefer: 'directory' } })).json()
    );
    assert.equal(claimA2.isError, false);
    assert.equal(claimA2.data.task_type, 'idle');

    // F-09: submit_directory_sites rejects > 200 sites without mutating lease
    const tooManySites = Array.from({ length: 201 }, (_, idx) => `https://bulk-site-${idx}.org/`);
    const overSites = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: { directory_id: claimedDirId, status: 'ok', sites: tooManySites },
        })
      ).json()
    );
    assert.equal(overSites.isError, true);

    // Worker A submits legitimately to its leased directory (verifying lease stayed intact after validation error)
    const validDirSub = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: {
            directory_id: claimedDirId,
            status: 'ok',
            sites: ['https://secseed-one.org/', 'https://secseed-two.org/'],
          },
        })
      ).json()
    );
    assert.equal(validDirSub.isError, false);
    const seedOne = validDirSub.data.assigned_sites.find((s) => s.seed_domain === 'secseed-one.org')?.seed_domain;
    const seedTwo = validDirSub.data.assigned_sites.find((s) => s.seed_domain === 'secseed-two.org')?.seed_domain;
    assert.ok(seedOne && seedTwo);

    // Worker B CANNOT submit to Worker A's leased seed
    const hijackSeed = parseToolPayload(
      await (
        await mcpCall(tokenB, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: seedOne,
            status: 'ok',
            backlinks: [{ referring_url: 'https://hijack-seed.org/a', dr: 80 }],
          },
        })
      ).json()
    );
    assert.equal(hijackSeed.isError, true);

    // Worker A releases seedTwo via blocked -> becomes ready; Worker B STILL cannot submit without claiming it
    const releaseSeedTwo = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: { seed_domain: seedTwo, status: 'blocked', note: 'captcha' },
        })
      ).json()
    );
    assert.equal(releaseSeedTwo.isError, false);
    assert.equal(releaseSeedTwo.data.status, 'released');

    const submitReadySeed = parseToolPayload(
      await (
        await mcpCall(tokenB, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: seedTwo,
            status: 'ok',
            backlinks: [{ referring_url: 'https://unclaimed-ready.org/a', dr: 50 }],
          },
        })
      ).json()
    );
    assert.equal(submitReadySeed.isError, true);

    // F-01: Out-of-range dr (9999 / -1) and seed_dr (150) are rejected with zero partial DB writes
    const badDr = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: seedOne,
            status: 'ok',
            backlinks: [
              { referring_url: 'https://should-not-partial-save.org/a', dr: 50 },
              { referring_url: 'https://bad-dr.org/a', dr: 9999 },
            ],
          },
        })
      ).json()
    );
    assert.equal(badDr.isError, true);

    const badSeedDr = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: seedOne,
            status: 'ok',
            seed_dr: 150,
            backlinks: [],
          },
        })
      ).json()
    );
    assert.equal(badSeedDr.isError, true);

    // F-09: > 500 backlinks and > 2048-char referring_url are rejected
    const overBacklinks = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: seedOne,
            status: 'ok',
            backlinks: Array.from({ length: 501 }, (_, i) => ({
              referring_url: `https://many-${i}.org/p`,
              dr: 10,
            })),
          },
        })
      ).json()
    );
    assert.equal(overBacklinks.isError, true);

    const longUrlRes = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: seedOne,
            status: 'ok',
            backlinks: [{ referring_url: 'https://longurl.org/' + 'a'.repeat(2050), dr: 10 }],
          },
        })
      ).json()
    );
    assert.equal(longUrlRes.isError, true);

    // F-02 & F-06: Submitting internal/IP/protocol-relative referring_urls does not insert them;
    // also submitting spam title for an existing active domain does not reject its active directory_monitor
    const ssrfSubmit = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: seedOne,
            status: 'ok',
            seed_dr: 30,
            backlinks: [
              { referring_url: 'https://foo.internal/admin', dr: 99 },
              { referring_url: 'https://localhost.localdomain/', dr: 99 },
              { referring_url: 'https://host.docker.internal/', dr: 99 },
              { referring_url: 'https://metadata.google.internal/', dr: 99 },
              { referring_url: 'https://intranet.corp/', dr: 99 },
              { referring_url: 'http://169.254.169.254/latest/meta-data/', dr: 99 },
              { referring_url: 'http://127.0.0.1/', dr: 99 },
              { referring_url: 'http://[::1]/', dr: 99 },
              { referring_url: 'http://0x7f000001/', dr: 99 },
              { referring_url: 'http://2130706433/', dr: 99 },
              { referring_url: 'http://0177.0.0.1/', dr: 99 },
              { referring_url: '//evil-proto-rel.org/x', dr: 99, title: 'Buy Cheap Backlinks' },
              { referring_url: 'https://topai.tools/pbn-backlinks', dr: 70, title: 'Buy Cheap Backlinks' },
              { referring_url: 'https://legit-sec-ref.org/list', dr: 42 },
            ],
          },
        })
      ).json()
    );
    assert.equal(ssrfSubmit.isError, false);
    assert.equal(ssrfSubmit.data.saved_new_domains, 1);

    // F-01: Submitting again to now-done seedOne must be rejected
    const resubmitDone = parseToolPayload(
      await (
        await mcpCall(tokenA, 'tools/call', {
          name: 'submit_backlinks',
          arguments: { seed_domain: seedOne, status: 'ok', backlinks: [] },
        })
      ).json()
    );
    assert.equal(resubmitDone.isError, true);

    // Verify none of the rejected/SSRF/poison domains entered backlink_domains (active or spam)
    const expActive = await (
      await fetch(`${BASE}/admin/export?format=json&status=active&min_co=1&min_dr=0`, {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      })
    ).json();
    const expSpam = await (
      await fetch(`${BASE}/admin/export?format=json&status=spam&min_co=1&min_dr=0`, {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      })
    ).json();
    const allDomains = new Set([...expActive.items, ...expSpam.items].map((i) => i.domain));

    for (const forbidden of [
      'poison-attacker.org',
      'hijack-seed.org',
      'unclaimed-ready.org',
      'should-not-partial-save.org',
      'bad-dr.org',
      'foo.internal',
      'localhost.localdomain',
      'docker.internal',
      'google.internal',
      'intranet.corp',
      'evil-proto-rel.org',
    ]) {
      assert.equal(allDomains.has(forbidden), false, `expected ${forbidden} NOT in backlink_domains`);
    }
    assert.equal(allDomains.has('legit-sec-ref.org'), true);
    // topai.tools must remain active (not downgraded by rogue spam title/path submission)
    assert.equal(expActive.items.some((i) => i.domain === 'topai.tools'), true);

    // F-09: MCP JSON-RPC batch > 20 items returns 400; empty batch returns 400; body > 256 KB returns 413
    const bigBatch = Array.from({ length: 21 }, (_, i) => ({ jsonrpc: '2.0', id: i + 1, method: 'ping' }));
    const bigBatchRes = await fetch(`${BASE}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify(bigBatch),
    });
    assert.equal(bigBatchRes.status, 400);

    const emptyBatchRes = await fetch(`${BASE}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: '[]',
    });
    assert.equal(emptyBatchRes.status, 400);

    const hugePayload = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { pad: 'x'.repeat(270_000) } });
    const hugeMcpRes = await fetch(`${BASE}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: hugePayload,
    });
    assert.equal(hugeMcpRes.status, 413);

    const hugeAdminRes = await fetch(`${BASE}/admin/workers`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ name: 'x'.repeat(270_000) }),
    });
    assert.equal(hugeAdminRes.status, 413);
  });
});
