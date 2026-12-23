import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 18789;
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

describe('Submitter Flywheel E2E (Role Isolation, Daily Quota Anti-Overshoot, Paid/Reciprocal Learning & Admin Records)', () => {
  let proc;
  let persistDir;

  before(async () => {
    persistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-sub-d1-'));
    execSync(
      `npx wrangler d1 migrations apply backlink-flywheel-db --local --persist-to "${persistDir}"`,
      { stdio: 'pipe', input: 'y\n' }
    );

    proc = spawn(
      'npx',
      ['wrangler', 'dev', '--local', '--port', String(PORT), '--persist-to', persistDir, '--inspector-port', '0'],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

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

  it('enforces role isolation, atomic daily-quota pacing, paid/reciprocal pool learning, and full admin tracking', async () => {
    const adminHeaders = {
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      'Content-Type': 'application/json',
    };

    // 1. Provision 1 collector + 2 submitter workers
    const colRes = await fetch(`${BASE}/admin/workers`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ name: 'collector-01', role: 'collector' }),
    });
    assert.equal(colRes.status, 201);
    const collectorToken = (await colRes.json()).workers[0].token;

    const subRes = await fetch(`${BASE}/admin/workers`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ prefix: 'poster', count: 2, role: 'submitter' }),
    });
    assert.equal(subRes.status, 201);
    const subWorkers = (await subRes.json()).workers;
    assert.equal(subWorkers.length, 2);
    assert.equal(subWorkers[0].role, 'submitter');
    const poster1Token = subWorkers[0].token;
    const poster2Token = subWorkers[1].token;

    // 2. Verify strict role isolation on tools/list, tools/call, and /admin/*
    assert.equal((await fetch(`${BASE}/admin/projects`, { headers: { Authorization: `Bearer ${poster1Token}` } })).status, 401);
    assert.equal((await fetch(`${BASE}/admin/submissions`, { headers: { Authorization: `Bearer ${poster1Token}` } })).status, 401);

    const colTools = (await (await mcpCall(collectorToken, 'tools/list', {})).json()).result.tools.map((t) => t.name);
    assert.deepEqual(colTools, ['claim_work', 'submit_directory_sites', 'submit_backlinks']);

    const subTools = (await (await mcpCall(poster1Token, 'tools/list', {})).json()).result.tools.map((t) => t.name);
    assert.deepEqual(subTools, ['list_projects', 'claim_submission_tasks', 'report_submission']);

    const forbiddenColCall = parseToolPayload(
      await (await mcpCall(collectorToken, 'tools/call', { name: 'claim_submission_tasks', arguments: {} })).json()
    );
    assert.equal(forbiddenColCall.isError, true);

    const forbiddenSubCall = parseToolPayload(
      await (await mcpCall(poster1Token, 'tools/call', { name: 'claim_work', arguments: {} })).json()
    );
    assert.equal(forbiddenSubCall.isError, true);

    // 3. Seed 6 clean active backlink domains via collector workflow so the backlink pool is populated realistically
    await fetch(`${BASE}/admin/directories`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ url: 'https://seeddir.tools/new' }),
    });
    const claimDir = parseToolPayload(
      await (await mcpCall(collectorToken, 'tools/call', { name: 'claim_work', arguments: { prefer: 'directory' } })).json()
    );
    assert.equal(claimDir.data.task_type, 'crawl_directory');
    const subDir = parseToolPayload(
      await (
        await mcpCall(collectorToken, 'tools/call', {
          name: 'submit_directory_sites',
          arguments: {
            directory_id: claimDir.data.directory_id,
            status: 'ok',
            sites: ['https://peer-app-1.io/', 'https://peer-app-2.io/'],
          },
        })
      ).json()
    );
    assert.equal(subDir.data.assigned_sites.length, 2);

    // Submit 6 candidate directories with distinct root domains (varying DR)
    const submitPeer1 = parseToolPayload(
      await (
        await mcpCall(collectorToken, 'tools/call', {
          name: 'submit_backlinks',
          arguments: {
            seed_domain: 'peer-app-1.io',
            status: 'ok',
            backlinks: [
              { referring_url: 'https://paid-dir.tools/tool/p1', dr: 80 },
              { referring_url: 'https://recip-dir.tools/tool/p1', dr: 75 },
              { referring_url: 'https://free-dir-1.tools/tool/p1', dr: 70 },
              { referring_url: 'https://free-dir-2.tools/tool/p1', dr: 65 },
              { referring_url: 'https://dead-dir.tools/tool/p1', dr: 60 },
              { referring_url: 'https://keep-dir.tools/tool/p1', dr: 55 },
            ],
          },
        })
      ).json()
    );
    assert.equal(submitPeer1.data.saved_new_domains, 6);

    // Mark keep-dir.tools as manual_keep via admin PATCH
    const exportRes = await fetch(`${BASE}/admin/export?format=json&min_dr=0`, { headers: adminHeaders });
    const exported = (await exportRes.json()).items;
    const keepBd = exported.find((i) => i.domain === 'keep-dir.tools');
    assert.ok(keepBd, 'keep-dir.tools should be in active backlink pool');
    const keepPatch = await fetch(`${BASE}/admin/backlinks/${keepBd.backlink_domain_id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ global_status: 'active' }),
    });
    assert.equal(keepPatch.status, 200);
    assert.equal((await keepPatch.json()).notes, 'manual_keep');

    // 4. Create 2 websites in Admin Projects API (daily_target = 2 each)
    const projARes = await fetch(`${BASE}/admin/projects`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        name: 'Site Alpha',
        url: 'https://alpha-app.io/',
        daily_target: 2,
        min_dr: 10,
        tagline: 'Best AI toolkit for builders',
        description: 'Detailed pitch for Site Alpha',
        contact_email: 'support@alpha-app.io',
        categories: 'AI Tool, SaaS',
        logo_url: 'https://alpha-app.io/logo.png',
        pricing_model: 'freemium',
        extra_notes: 'X: @sitealpha',
      }),
    });
    assert.equal(projARes.status, 201);
    const projA = await projARes.json();
    assert.equal(projA.domain, 'alpha-app.io');
    assert.equal(projA.daily_target, 2);

    // Duplicate domain is rejected cleanly with 400
    const dupProjRes = await fetch(`${BASE}/admin/projects`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ name: 'Dup Alpha', url: 'https://www.alpha-app.io/' }),
    });
    assert.equal(dupProjRes.status, 400);

    const projBRes = await fetch(`${BASE}/admin/projects`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        name: 'Site Beta',
        url: 'https://beta-app.io/',
        daily_target: 2,
        min_dr: 10,
        tagline: 'Beta product tagline',
        contact_email: 'hello@beta-app.io',
      }),
    });
    assert.equal(projBRes.status, 201);
    const projB = await projBRes.json();

    // 5. Submitter lists active projects
    const listProj = parseToolPayload(
      await (await mcpCall(poster1Token, 'tools/call', { name: 'list_projects', arguments: {} })).json()
    );
    assert.equal(listProj.isError, false);
    assert.equal(listProj.data.projects.length, 2);
    assert.equal(listProj.data.projects[0].today_remaining, 2);

    // 6. Concurrent claim test on Site Alpha (daily_target = 2):
    //    2 submitters request batch_size=3 simultaneously -> total claimed across BOTH must NEVER exceed daily_target (2),
    //    and zero duplicate backlink_domain_id leases!
    const [race1Raw, race2Raw] = await Promise.all([
      mcpCall(poster1Token, 'tools/call', {
        name: 'claim_submission_tasks',
        arguments: { project_domain: 'alpha-app.io', batch_size: 3 },
      }),
      mcpCall(poster2Token, 'tools/call', {
        name: 'claim_submission_tasks',
        arguments: { project_domain: 'alpha-app.io', batch_size: 3 },
      }),
    ]);
    const race1 = parseToolPayload(await race1Raw.json());
    const race2 = parseToolPayload(await race2Raw.json());
    const claimed1 = race1.data.task_type === 'submit_backlinks' ? race1.data.targets : [];
    const claimed2 = race2.data.task_type === 'submit_backlinks' ? race2.data.targets : [];
    const allClaimed = [...claimed1, ...claimed2];
    assert.equal(allClaimed.length, 2, `Expected exact daily_target=2 combined leases, got ${allClaimed.length}`);
    assert.equal(new Set(allClaimed.map((t) => t.backlink_domain_id)).size, 2, 'Concurrent leases must not duplicate domains');

    // Verify rich site profile was returned
    const winnerPayload = claimed1.length > 0 ? race1.data : race2.data;
    assert.equal(winnerPayload.project.tagline, 'Best AI toolkit for builders');
    assert.equal(winnerPayload.project.contact_email, 'support@alpha-app.io');
    assert.equal(winnerPayload.project.extra_notes, 'X: @sitealpha');

    // Verify /worker/me shows submitter role and leased submissions
    const activeTokenForRace = claimed1.length > 0 ? poster1Token : poster2Token;
    const meRes = await fetch(`${BASE}/worker/me`, { headers: { Authorization: `Bearer ${activeTokenForRace}` } });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.worker_role, 'submitter');
    assert.ok(meData.current_tasks.submissions.length >= 1);

    // Helper: find which token holds a specific target domain
    const ownerOf = (domain) => {
      if (claimed1.some((t) => t.domain === domain)) return { token: poster1Token, target: claimed1.find((t) => t.domain === domain) };
      if (claimed2.some((t) => t.domain === domain)) return { token: poster2Token, target: claimed2.find((t) => t.domain === domain) };
      return null;
    };

    // By DR order (80, 75), the 2 leased targets are paid-dir.tools and recip-dir.tools
    const paidOwner = ownerOf('paid-dir.tools');
    const recipOwner = ownerOf('recip-dir.tools');
    assert.ok(paidOwner, 'paid-dir.tools (DR 80) should be claimed first');
    assert.ok(recipOwner, 'recip-dir.tools (DR 75) should be claimed second');

    // Unauthorized worker cannot report another worker's lease
    const wrongToken = paidOwner.token === poster1Token ? poster2Token : poster1Token;
    const wrongReport = parseToolPayload(
      await (
        await mcpCall(wrongToken, 'tools/call', {
          name: 'report_submission',
          arguments: {
            project_id: projA.id,
            backlink_domain_id: paidOwner.target.backlink_domain_id,
            status: 'skipped_paid',
          },
        })
      ).json()
    );
    assert.equal(wrongReport.isError, true);

    // Malicious proof_url rejected cleanly
    const evilProofReport = parseToolPayload(
      await (
        await mcpCall(paidOwner.token, 'tools/call', {
          name: 'report_submission',
          arguments: {
            project_id: projA.id,
            backlink_domain_id: paidOwner.target.backlink_domain_id,
            status: 'live',
            proof_url: 'javascript:alert(1)',
          },
        })
      ).json()
    );
    assert.equal(evilProofReport.isError, true);

    // 7. Report paid-dir as skipped_paid (with off-domain URL stripe.com that MUST NOT pollute submit_url_hint)
    const paidRep = parseToolPayload(
      await (
        await mcpCall(paidOwner.token, 'tools/call', {
          name: 'report_submission',
          arguments: {
            project_id: projA.id,
            backlink_domain_id: paidOwner.target.backlink_domain_id,
            status: 'skipped_paid',
            pricing_note: '$29 one-time',
            submit_url: 'https://checkout.stripe.com/pay/cs_test',
            fail_reason: 'Paid listing only ($29)',
          },
        })
      ).json()
    );
    assert.equal(paidRep.isError, false);
    assert.equal(paidRep.data.pricing_tag, 'paid');
    assert.equal(paidRep.data.today_succeeded, 0);
    assert.equal(paidRep.data.today_remaining, 2);

    // 8. Report recip-dir as needs_reciprocal first -> frees slot -> then test admin reset to todo!
    const recipNeedRep = parseToolPayload(
      await (
        await mcpCall(recipOwner.token, 'tools/call', {
          name: 'report_submission',
          arguments: {
            project_id: projA.id,
            backlink_domain_id: recipOwner.target.backlink_domain_id,
            status: 'needs_reciprocal',
            submit_url: 'https://recip-dir.tools/submit-tool',
            reciprocal_note: '<a href="https://recip-dir.tools">Featured on RecipDir</a>',
            fail_reason: 'Requires badge live on homepage first',
          },
        })
      ).json()
    );
    assert.equal(recipNeedRep.isError, false);
    assert.equal(recipNeedRep.data.pricing_tag, 'reciprocal');
    assert.equal(recipNeedRep.data.today_succeeded, 0);

    // Verify backlink pool was enriched: paid-dir is paid (and submit_url_hint NOT polluted by stripe.com!),
    // recip-dir is reciprocal with submit_url_hint saved!
    const poolAfter1 = (await (await fetch(`${BASE}/admin/export?format=json&min_dr=0`, { headers: adminHeaders })).json()).items;
    const paidBdAfter = poolAfter1.find((i) => i.domain === 'paid-dir.tools');
    assert.equal(paidBdAfter.pricing_type, 'paid');
    assert.equal(paidBdAfter.pricing_note, '$29 one-time');
    assert.equal(paidBdAfter.submit_url_hint, null);

    const recipBdAfter = poolAfter1.find((i) => i.domain === 'recip-dir.tools');
    assert.equal(recipBdAfter.pricing_type, 'reciprocal');
    assert.equal(recipBdAfter.submit_url_hint, 'https://recip-dir.tools/submit-tool');

    // Admin resets recip-dir submission back to todo (e.g., user added the badge on their site!)
    const subsNeedRes = await fetch(`${BASE}/admin/submissions?project_id=${projA.id}&status=needs_reciprocal`, {
      headers: adminHeaders,
    });
    const subsNeed = (await subsNeedRes.json()).items;
    assert.equal(subsNeed.length, 1);
    const resetRes = await fetch(`${BASE}/admin/submissions/${subsNeed[0].id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'todo' }),
    });
    assert.equal(resetRes.status, 200);

    // 9. Claim next 2 for Site Alpha: recip-dir (proven reciprocal + submit_url_hint!) comes FIRST, then free-dir-1 (DR 70)
    const claimNextA = parseToolPayload(
      await (
        await mcpCall(poster1Token, 'tools/call', {
          name: 'claim_submission_tasks',
          arguments: { project_domain: 'alpha-app.io', batch_size: 3 },
        })
      ).json()
    );
    assert.equal(claimNextA.data.task_type, 'submit_backlinks');
    assert.equal(claimNextA.data.targets.length, 2);
    assert.equal(claimNextA.data.targets[0].domain, 'recip-dir.tools');
    assert.equal(claimNextA.data.targets[0].open_url, 'https://recip-dir.tools/submit-tool');
    assert.equal(claimNextA.data.targets[1].domain, 'free-dir-1.tools');

    // Report recip-dir as submitted (reciprocal) and free-dir-1 as live (free) -> Site Alpha hits 2/2 daily_target!
    const repA1 = parseToolPayload(
      await (
        await mcpCall(poster1Token, 'tools/call', {
          name: 'report_submission',
          arguments: {
            project_id: projA.id,
            backlink_domain_id: claimNextA.data.targets[0].backlink_domain_id,
            status: 'submitted',
            pricing_tag: 'reciprocal',
            submit_url: 'https://recip-dir.tools/submit-tool',
            reciprocal_note: 'Footer badge placed',
          },
        })
      ).json()
    );
    assert.equal(repA1.data.today_succeeded, 1);
    assert.equal(repA1.data.today_remaining, 1);
    assert.equal(repA1.data.remaining_targets.length, 1);

    const repA2 = parseToolPayload(
      await (
        await mcpCall(poster1Token, 'tools/call', {
          name: 'report_submission',
          arguments: {
            project_id: projA.id,
            backlink_domain_id: claimNextA.data.targets[1].backlink_domain_id,
            status: 'live',
            pricing_tag: 'free',
            submit_url: 'https://free-dir-1.tools/add',
            proof_url: 'https://free-dir-1.tools/tool/site-alpha',
          },
        })
      ).json()
    );
    assert.equal(repA2.data.today_succeeded, 2);
    assert.equal(repA2.data.today_remaining, 0);
    assert.equal(repA2.data.remaining_targets.length, 0);

    // 10. Auto-rotation without project_domain: Site Alpha is full (2/2), so Hub automatically assigns Site Beta!
    //     And Site Beta MUST skip paid-dir.tools and prioritize proven reciprocal/free domains (recip-dir & free-dir-1) FIRST!
    const claimAutoB = parseToolPayload(
      await (await mcpCall(poster2Token, 'tools/call', { name: 'claim_submission_tasks', arguments: { batch_size: 3 } })).json()
    );
    assert.equal(claimAutoB.data.task_type, 'submit_backlinks');
    assert.equal(claimAutoB.data.project.domain, 'beta-app.io');
    assert.equal(claimAutoB.data.targets.length, 2);
    const betaDomains1 = claimAutoB.data.targets.map((t) => t.domain);
    assert.equal(betaDomains1.includes('paid-dir.tools'), false, 'Paid domain must be globally skipped for Site Beta');
    assert.deepEqual(
      new Set(betaDomains1),
      new Set(['recip-dir.tools', 'free-dir-1.tools']),
      'Proven free/reciprocal domains should be prioritized for Site Beta'
    );

    // Complete Site Beta's 2 targets so BOTH sites hit 2/2 daily_target
    for (const t of claimAutoB.data.targets) {
      const r = parseToolPayload(
        await (
          await mcpCall(poster2Token, 'tools/call', {
            name: 'report_submission',
            arguments: {
              project_id: projB.id,
              backlink_domain_id: t.backlink_domain_id,
              status: 'submitted',
              pricing_tag: t.known_pricing_type,
            },
          })
        ).json()
      );
      assert.equal(r.isError, false);
    }

    // 11. Now ALL active sites met today's quota -> returns idle (daily_targets_met)
    const idleRes = parseToolPayload(
      await (await mcpCall(poster1Token, 'tools/call', { name: 'claim_submission_tasks', arguments: {} })).json()
    );
    assert.equal(idleRes.data.task_type, 'idle');
    assert.equal(idleRes.data.reason, 'daily_targets_met');

    // 12. Raise Site Beta daily_target to 5 to verify unsubmittable downgrade + manual_keep protection
    await fetch(`${BASE}/admin/projects/${projB.id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ daily_target: 5 }),
    });
    const claimBMore = parseToolPayload(
      await (
        await mcpCall(poster2Token, 'tools/call', {
          name: 'claim_submission_tasks',
          arguments: { project_domain: 'beta-app.io', batch_size: 3 },
        })
      ).json()
    );
    assert.equal(claimBMore.data.targets.length, 3); // free-dir-2 (65), dead-dir (60), keep-dir (55)
    const deadT = claimBMore.data.targets.find((t) => t.domain === 'dead-dir.tools');
    const keepT = claimBMore.data.targets.find((t) => t.domain === 'keep-dir.tools');
    assert.ok(deadT && keepT);

    await mcpCall(poster2Token, 'tools/call', {
      name: 'report_submission',
      arguments: {
        project_id: projB.id,
        backlink_domain_id: deadT.backlink_domain_id,
        status: 'unsubmittable',
        fail_reason: 'Site returns 404 / shut down',
      },
    });
    await mcpCall(poster2Token, 'tools/call', {
      name: 'report_submission',
      arguments: {
        project_id: projB.id,
        backlink_domain_id: keepT.backlink_domain_id,
        status: 'unsubmittable',
        fail_reason: 'Could not find form',
      },
    });

    // dead-dir is globally unsubmittable, while keep-dir (manual_keep) stays active!
    const unsubPool = (
      await (await fetch(`${BASE}/admin/export?format=json&status=unsubmittable&min_dr=0`, { headers: adminHeaders })).json()
    ).items;
    assert.equal(unsubPool.some((i) => i.domain === 'dead-dir.tools' && i.notes === 'submitter:unsubmittable'), true);
    const activePool2 = (
      await (await fetch(`${BASE}/admin/export?format=json&status=active&min_dr=0`, { headers: adminHeaders })).json()
    ).items;
    assert.equal(activePool2.some((i) => i.domain === 'keep-dir.tools'), true);

    // 13. Admin stats, submissions filtering, manual promote submitted -> live, and CSV export
    const statsData = await (await fetch(`${BASE}/admin/stats`, { headers: adminHeaders })).json();
    assert.equal(statsData.submissions.today_succeeded, 4);
    assert.equal(statsData.submissions.today_target_total, 7); // 2 + 5
    assert.equal(statsData.submissions.total_succeeded, 4);
    assert.equal(statsData.submissions.active_projects, 2);

    const recipSubs = await (
      await fetch(`${BASE}/admin/submissions?pricing_tag=reciprocal&status=success&day=today`, { headers: adminHeaders })
    ).json();
    assert.equal(recipSubs.items.length, 2);

    // Promote Site Alpha's reciprocal submission to live with proof_url
    const alphaRecipSub = recipSubs.items.find((s) => s.project_domain === 'alpha-app.io');
    const livePatch = await fetch(`${BASE}/admin/submissions/${alphaRecipSub.id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'live', proof_url: 'https://recip-dir.tools/tool/site-alpha' }),
    });
    assert.equal(livePatch.status, 200);
    assert.equal((await livePatch.json()).status, 'live');

    // CSV export works cleanly with UTF-8 BOM and columns
    const csvRes = await fetch(`${BASE}/admin/submissions?format=csv`, { headers: adminHeaders });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('project_name,project_domain,backlink_domain'));
    assert.ok(csvText.includes('recip-dir.tools'));
    assert.ok(csvText.includes('https://recip-dir.tools/tool/site-alpha'));
  });
});
