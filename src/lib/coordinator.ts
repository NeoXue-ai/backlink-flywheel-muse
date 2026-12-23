import { sha256Hex } from './crypto.js';
import {
  buildEntryUrl,
  classifyBacklinkDetailed,
  cleanReferringUrl,
  isIgnoredPlatformDomain,
  isSameOrSubdomain,
  normalizeDomain,
  type ClassificationResult,
} from './domain.js';
import { checkDofollowBatch, type LinkType } from './dofollow.js';
import { MAX_URL_LENGTH, validatePublicHttpUrl } from './net.js';
import { probeAndSnowballDirectories } from './snowball.js';

export const MAX_DIRECTORY_SITES = 200;
export const MAX_BACKLINKS_PER_SUBMISSION = 500;
export const MAX_ACTIVE_DIR_LEASES_PER_WORKER = 1;
export const MAX_ACTIVE_SEED_LEASES_PER_WORKER = 10;
const LAST_SEEN_THROTTLE_MS = 5 * 60_000;
const SQL_IN_CHUNK_SIZE = 80;
const D1_BATCH_CHUNK_SIZE = 50;

export class CoordinatorValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CoordinatorValidationError';
  }
}

function parseValidDr(value: unknown, fieldName: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new CoordinatorValidationError(`${fieldName} 必须是 0 到 100 之间的有效数字`);
  }
  return Math.round(value);
}

function parseNonNegativeInt(value: unknown, fieldName: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1_000_000_000) {
    throw new CoordinatorValidationError(`${fieldName} 必须是非负有效数字`);
  }
  return Math.round(value);
}

export type WorkerRole = 'collector' | 'submitter' | 'both';

export function normalizeWorkerRole(raw: unknown): WorkerRole {
  if (raw === 'submitter' || raw === 'both' || raw === 'collector') return raw;
  return 'collector';
}

export interface AuthenticatedWorker {
  id: number;
  name: string;
  role: WorkerRole;
}

export async function authenticateWorker(env: Env, rawToken: string): Promise<AuthenticatedWorker | null> {
  if (!rawToken.trim()) return null;
  const hash = await sha256Hex(rawToken.trim());
  let row: { id: number; name: string; role?: string | null; last_seen_at: string | null } | null = null;
  try {
    row = await env.DB.prepare(
      "SELECT id, name, role, last_seen_at FROM workers WHERE token_hash = ? AND status = 'active'"
    )
      .bind(hash)
      .first<{ id: number; name: string; role: string | null; last_seen_at: string | null }>();
  } catch (err) {
    // Graceful fallback if deployed before migration 0003 runs
    const msg = err instanceof Error ? err.message : String(err);
    if (!/no such column/i.test(msg)) throw err;
    row = await env.DB.prepare(
      "SELECT id, name, last_seen_at FROM workers WHERE token_hash = ? AND status = 'active'"
    )
      .bind(hash)
      .first<{ id: number; name: string; last_seen_at: string | null }>();
  }

  if (!row) return null;

  const nowMs = Date.now();
  const lastSeenMs = row.last_seen_at ? Date.parse(row.last_seen_at) : 0;
  if (!Number.isFinite(lastSeenMs) || nowMs - lastSeenMs >= LAST_SEEN_THROTTLE_MS) {
    await env.DB.prepare('UPDATE workers SET last_seen_at = ? WHERE id = ?')
      .bind(new Date(nowMs).toISOString(), row.id)
      .run();
  }

  return { id: row.id, name: row.name, role: normalizeWorkerRole(row.role) };
}

function addMinutesIso(baseIso: string, minutes: number): string {
  return new Date(Date.parse(baseIso) + minutes * 60_000).toISOString();
}

function addHoursIso(baseIso: string, hours: number): string {
  return new Date(Date.parse(baseIso) + hours * 3_600_000).toISOString();
}

function buildAhrefsUrl(domain: string): string {
  return `https://ahrefs.com/backlink-checker/?input=${encodeURIComponent(domain)}&mode=subdomains`;
}

export type ClaimWorkResult =
  | {
      task_type: 'crawl_directory';
      directory_id: number;
      domain: string;
      open_url: string;
      lease_expires_at: string;
    }
  | {
      task_type: 'check_backlinks';
      sites: Array<{ seed_domain: string; ahrefs_url: string }>;
      lease_expires_at: string;
    }
  | {
      task_type: 'idle';
    };

export async function claimWork(
  env: Env,
  worker: AuthenticatedWorker,
  options?: { maxSeeds?: number; prefer?: 'auto' | 'directory' | 'backlinks' }
): Promise<ClaimWorkResult> {
  const nowIso = new Date().toISOString();
  const leaseMinutes = Math.max(5, Number(env.DEFAULT_LEASE_MINUTES || '20'));
  const leaseUntil = addMinutesIso(nowIso, leaseMinutes);
  const prefer = options?.prefer ?? 'auto';
  const defaultBatch = Math.max(1, Number(env.DEFAULT_SEED_BATCH_SIZE || '5'));
  const maxSeeds = Math.min(Math.max(1, options?.maxSeeds ?? defaultBatch), 10);

  // Enforce per-worker concurrent lease caps to prevent a single token from hoarding the pool
  const [activeDirLeaseRow, activeSeedLeaseRow] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) AS c FROM directory_monitors
       WHERE status = 'active' AND leased_by = ? AND lease_until > ?`
    )
      .bind(worker.name, nowIso)
      .first<{ c: number }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS c FROM seed_sites
       WHERE status = 'leased' AND leased_by = ? AND lease_until > ?`
    )
      .bind(worker.name, nowIso)
      .first<{ c: number }>(),
  ]);
  const activeDirLeases = Number(activeDirLeaseRow?.c ?? 0);
  const activeSeedLeases = Number(activeSeedLeaseRow?.c ?? 0);

  // 1. Priority: Claim 1 due directory unless caller explicitly asked for backlinks only or already at cap
  // Backpressure: if >= 50 ready seeds are already queued, drain Ahrefs backlinks first in auto mode
  let shouldCheckDirFirst = prefer !== 'backlinks' && activeDirLeases < MAX_ACTIVE_DIR_LEASES_PER_WORKER;
  if (shouldCheckDirFirst && prefer === 'auto') {
    const readyCnt = await env.DB.prepare(
      "SELECT COUNT(*) AS c FROM seed_sites WHERE status = 'ready'"
    ).first<{ c: number }>();
    if (Number(readyCnt?.c ?? 0) >= 50) {
      shouldCheckDirFirst = false;
    }
  }

  if (shouldCheckDirFirst) {
    const dueDirs = await env.DB.prepare(
      `SELECT id, domain, entry_url
       FROM directory_monitors
       WHERE status = 'active'
         AND (next_check_at IS NULL OR next_check_at <= ?)
         AND (lease_until IS NULL OR lease_until <= ?)
       ORDER BY COALESCE(last_checked_at, '1970-01-01') ASC, id ASC
       LIMIT 5`
    )
      .bind(nowIso, nowIso)
      .all<{ id: number; domain: string; entry_url: string }>();

    for (const dir of dueDirs.results ?? []) {
      // Conditional atomic lease update: only 1 concurrent worker can win meta.changes === 1
      const upd = await env.DB.prepare(
        `UPDATE directory_monitors
         SET leased_by = ?, lease_until = ?
         WHERE id = ?
           AND status = 'active'
           AND (lease_until IS NULL OR lease_until <= ?)`
      )
        .bind(worker.name, leaseUntil, dir.id, nowIso)
        .run();

      if ((upd.meta?.changes ?? 0) === 1) {
        console.log(
          JSON.stringify({
            event: 'directory_claimed',
            worker: worker.name,
            directory_id: dir.id,
            domain: dir.domain,
          })
        );
        return {
          task_type: 'crawl_directory',
          directory_id: dir.id,
          domain: dir.domain,
          open_url: dir.entry_url,
          lease_expires_at: leaseUntil,
        };
      }
    }
  }

  // 2. Claim up to remaining seed capacity of ready or lease-expired seed_sites for Ahrefs checking
  const remainingSeedCapacity = Math.max(0, MAX_ACTIVE_SEED_LEASES_PER_WORKER - activeSeedLeases);
  const effectiveMaxSeeds = Math.min(maxSeeds, remainingSeedCapacity);
  if (prefer !== 'directory' && effectiveMaxSeeds > 0) {
    const candidates = await env.DB.prepare(
      `SELECT id, domain
       FROM seed_sites
       WHERE status = 'ready'
          OR (status = 'leased' AND lease_until <= ?)
       ORDER BY retry_count ASC, discovered_at ASC, id ASC
       LIMIT ?`
    )
      .bind(nowIso, effectiveMaxSeeds * 2)
      .all<{ id: number; domain: string }>();

    const claimed: Array<{ seed_domain: string; ahrefs_url: string }> = [];
    for (const seed of candidates.results ?? []) {
      if (claimed.length >= effectiveMaxSeeds) break;
      const upd = await env.DB.prepare(
        `UPDATE seed_sites
         SET status = 'leased', leased_by = ?, lease_until = ?
         WHERE id = ?
           AND (status = 'ready' OR (status = 'leased' AND lease_until <= ?))`
      )
        .bind(worker.name, leaseUntil, seed.id, nowIso)
        .run();

      if ((upd.meta?.changes ?? 0) === 1) {
        claimed.push({
          seed_domain: seed.domain,
          ahrefs_url: buildAhrefsUrl(seed.domain),
        });
      }
    }

    if (claimed.length > 0) {
      console.log(
        JSON.stringify({
          event: 'seeds_claimed',
          worker: worker.name,
          count: claimed.length,
          domains: claimed.map((c) => c.seed_domain),
        })
      );
      return {
        task_type: 'check_backlinks',
        sites: claimed,
        lease_expires_at: leaseUntil,
      };
    }
  }

  return {
    task_type: 'idle',
  };
}

export async function submitDirectorySites(
  env: Env,
  worker: AuthenticatedWorker,
  input: {
    directory_id: number;
    sites?: string[];
    status?: 'ok' | 'blocked';
    error?: string;
    assign_count?: number;
  }
) {
  const nowIso = new Date().toISOString();

  // Pre-validate payload bounds before any database writes
  const rawSites = input.sites ?? [];
  if (!Array.isArray(rawSites)) {
    throw new CoordinatorValidationError('sites 必须是字符串数组');
  }
  if (rawSites.length > MAX_DIRECTORY_SITES) {
    throw new CoordinatorValidationError(`sites 数组长度超过上限（最多 ${MAX_DIRECTORY_SITES} 条）`);
  }
  for (const raw of rawSites) {
    if (typeof raw !== 'string') {
      throw new CoordinatorValidationError('sites 数组中每一项都必须是字符串');
    }
    if (raw.trim().length > MAX_URL_LENGTH) {
      throw new CoordinatorValidationError(`sites 中存在超过 ${MAX_URL_LENGTH} 字符的 URL`);
    }
  }

  const dir = await env.DB.prepare(
    'SELECT id, domain, status, check_interval_hours, fail_count, leased_by, lease_until FROM directory_monitors WHERE id = ?'
  )
    .bind(input.directory_id)
    .first<{
      id: number;
      domain: string;
      status: string;
      check_interval_hours: number;
      fail_count: number;
      leased_by: string | null;
      lease_until: string | null;
    }>();

  // Strict lease ownership and active-status check (uniform error prevents directory ID enumeration)
  if (
    !dir ||
    dir.status !== 'active' ||
    dir.leased_by !== worker.name ||
    !dir.lease_until ||
    dir.lease_until <= nowIso
  ) {
    throw new CoordinatorValidationError('该导航站当前未分配给你或租约已过期，无权提交此任务');
  }

  if (input.status === 'blocked') {
    const nextFail = (dir.fail_count ?? 0) + 1;
    const nextStatus = nextFail >= 5 ? 'error' : 'active';
    const backoffNext = addMinutesIso(nowIso, 30);
    const upd = await env.DB.prepare(
      `UPDATE directory_monitors
       SET leased_by = NULL, lease_until = NULL, fail_count = ?, status = ?, last_error = ?, next_check_at = ?
       WHERE id = ? AND status = 'active' AND leased_by = ? AND lease_until > ?`
    )
      .bind(nextFail, nextStatus, (input.error ?? 'blocked').slice(0, 300), backoffNext, dir.id, worker.name, nowIso)
      .run();

    if ((upd.meta?.changes ?? 0) !== 1) {
      throw new CoordinatorValidationError('该导航站当前未分配给你或租约已过期，无权提交此任务');
    }

    return {
      ok: true,
      status: 'released',
    };
  }

  const intervalHours = Math.max(1, dir.check_interval_hours || Number(env.DEFAULT_CHECK_INTERVAL_HOURS || '24'));
  const nextCheckAt = addHoursIso(nowIso, intervalHours);
  const leaseMinutes = Math.max(5, Number(env.DEFAULT_LEASE_MINUTES || '20'));
  const seedLeaseUntil = addMinutesIso(nowIso, leaseMinutes);
  const rawAssign = typeof input.assign_count === 'number' && input.assign_count > 0
    ? input.assign_count
    : Number(env.DEFAULT_SEED_BATCH_SIZE || '5');

  const activeSeedLeaseRow = await env.DB.prepare(
    `SELECT COUNT(*) AS c FROM seed_sites
     WHERE status = 'leased' AND leased_by = ? AND lease_until > ?`
  )
    .bind(worker.name, nowIso)
    .first<{ c: number }>();
  const activeSeedLeases = Number(activeSeedLeaseRow?.c ?? 0);
  const remainingSeedCapacity = Math.max(0, MAX_ACTIVE_SEED_LEASES_PER_WORKER - activeSeedLeases);
  const assignLimit = Math.min(Math.max(1, rawAssign), 10, remainingSeedCapacity);

  const dirUpd = await env.DB.prepare(
    `UPDATE directory_monitors
     SET leased_by = NULL,
         lease_until = NULL,
         fail_count = 0,
         last_error = NULL,
         last_checked_at = ?,
         next_check_at = ?
     WHERE id = ? AND status = 'active' AND leased_by = ? AND lease_until > ?`
  )
    .bind(nowIso, nextCheckAt, dir.id, worker.name, nowIso)
    .run();

  if ((dirUpd.meta?.changes ?? 0) !== 1) {
    throw new CoordinatorValidationError('该导航站当前未分配给你或租约已过期，无权提交此任务');
  }

  await env.DB.prepare('UPDATE workers SET directories_crawled = directories_crawled + 1, last_seen_at = ? WHERE id = ?')
    .bind(nowIso, worker.id)
    .run();

  const seenInBatch = new Set<string>();
  const candidates: Array<{ domain: string; sampleUrl: string }> = [];
  for (const raw of rawSites) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const domain = normalizeDomain(trimmed);
    if (!domain || seenInBatch.has(domain)) continue;
    if (isSameOrSubdomain(domain, dir.domain)) continue;
    if (isIgnoredPlatformDomain(domain)) continue;
    seenInBatch.add(domain);

    const parsedSample = validatePublicHttpUrl(trimmed);
    const sampleUrl = parsedSample ? parsedSample.toString() : `https://${domain}/`;
    candidates.push({ domain, sampleUrl });
  }

  // Batch-check existing seed_sites first so known domains skip INSERT attempts completely
  const existingSeedDomains = new Set<string>();
  for (let i = 0; i < candidates.length; i += SQL_IN_CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + SQL_IN_CHUNK_SIZE);
    const placeholders = chunk.map(() => '?').join(', ');
    const found = await env.DB.prepare(`SELECT domain FROM seed_sites WHERE domain IN (${placeholders})`)
      .bind(...chunk.map((c) => c.domain))
      .all<{ domain: string }>();
    for (const r of found.results ?? []) {
      existingSeedDomains.add(r.domain);
    }
  }

  let newUniqueCount = 0;
  let alreadyKnownCount = 0;
  const assignedToWorker: Array<{ seed_domain: string; ahrefs_url: string }> = [];
  const toInsert: Array<{ domain: string; sampleUrl: string; shouldLeaseNow: boolean }> = [];

  for (const c of candidates) {
    if (existingSeedDomains.has(c.domain)) {
      alreadyKnownCount++;
      continue;
    }
    const shouldLeaseNow = toInsert.length < assignLimit;
    toInsert.push({ domain: c.domain, sampleUrl: c.sampleUrl, shouldLeaseNow });
  }

  for (let i = 0; i < toInsert.length; i += D1_BATCH_CHUNK_SIZE) {
    const chunk = toInsert.slice(i, i + D1_BATCH_CHUNK_SIZE);
    const stmts = chunk.map((item) =>
      env.DB.prepare(
        `INSERT OR IGNORE INTO seed_sites
          (domain, sample_url, source_directory, discovered_by, status, leased_by, lease_until, discovered_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        item.domain,
        item.sampleUrl,
        dir.domain,
        worker.name,
        item.shouldLeaseNow ? 'leased' : 'ready',
        item.shouldLeaseNow ? worker.name : null,
        item.shouldLeaseNow ? seedLeaseUntil : null,
        nowIso
      )
    );
    const results = await env.DB.batch(stmts);
    for (let j = 0; j < chunk.length; j++) {
      if ((results[j]?.meta?.changes ?? 0) > 0) {
        newUniqueCount++;
        if (chunk[j].shouldLeaseNow) {
          assignedToWorker.push({
            seed_domain: chunk[j].domain,
            ahrefs_url: buildAhrefsUrl(chunk[j].domain),
          });
        }
      } else {
        alreadyKnownCount++;
      }
    }
  }

  // If all submitted sites were already known, lease up to assignLimit existing ready sites so the worker keeps going
  if (assignedToWorker.length === 0 && assignLimit > 0) {
    const fallbackSeeds = await env.DB.prepare(
      `SELECT id, domain FROM seed_sites
       WHERE status = 'ready' OR (status = 'leased' AND lease_until <= ?)
       ORDER BY retry_count ASC, discovered_at ASC, id ASC
       LIMIT ?`
    )
      .bind(nowIso, assignLimit)
      .all<{ id: number; domain: string }>();

    for (const s of fallbackSeeds.results ?? []) {
      const upd = await env.DB.prepare(
        `UPDATE seed_sites SET status = 'leased', leased_by = ?, lease_until = ?
         WHERE id = ? AND (status = 'ready' OR (status = 'leased' AND lease_until <= ?))`
      )
        .bind(worker.name, seedLeaseUntil, s.id, nowIso)
        .run();
      if ((upd.meta?.changes ?? 0) === 1) {
        assignedToWorker.push({
          seed_domain: s.domain,
          ahrefs_url: buildAhrefsUrl(s.domain),
        });
      }
    }
  }

  console.log(
    JSON.stringify({
      event: 'directory_sites_submitted',
      worker: worker.name,
      directory: dir.domain,
      received: rawSites.length,
      new_unique: newUniqueCount,
      skipped_duplicate: alreadyKnownCount,
      assigned: assignedToWorker.length,
    })
  );

  return {
    ok: true,
    directory_domain: dir.domain,
    received: rawSites.length,
    new_unique_sites: newUniqueCount,
    already_known_skipped: alreadyKnownCount,
    assigned_sites: assignedToWorker,
    lease_expires_at: assignedToWorker.length > 0 ? seedLeaseUntil : null,
  };
}

export interface BacklinkInputItem {
  referring_url: string;
  dr?: number | null;
  anchor?: string;
  title?: string;
}

export interface WaitUntilContext {
  waitUntil(promise: Promise<unknown>): void;
}

export async function submitBacklinks(
  env: Env,
  worker: AuthenticatedWorker,
  input: {
    seed_domain: string;
    status: 'ok' | 'blocked';
    seed_dr?: number | null;
    linking_websites?: number | null;
    backlinks?: BacklinkInputItem[];
    note?: string;
  },
  ctx?: WaitUntilContext
) {
  const nowIso = new Date().toISOString();
  const seedDomain = normalizeDomain(input.seed_domain);
  if (!seedDomain) {
    throw new CoordinatorValidationError('seed_domain 不合法');
  }

  // Pre-validate all scalar & array inputs before touching the database
  const seedDr = parseValidDr(input.seed_dr, 'seed_dr');
  const linkingWebsites = parseNonNegativeInt(input.linking_websites, 'linking_websites');

  const rawBacklinks = input.backlinks ?? [];
  if (!Array.isArray(rawBacklinks)) {
    throw new CoordinatorValidationError('backlinks 必须是对象数组');
  }
  if (rawBacklinks.length > MAX_BACKLINKS_PER_SUBMISSION) {
    throw new CoordinatorValidationError(`backlinks 数组长度超过上限（最多 ${MAX_BACKLINKS_PER_SUBMISSION} 条）`);
  }

  const validatedBacklinks: Array<{
    referring_url: string;
    dr: number | null;
    anchor: string;
    title: string;
  }> = [];

  for (const bl of rawBacklinks) {
    if (!bl || typeof bl !== 'object') {
      throw new CoordinatorValidationError('backlinks 数组中每一项都必须是对象');
    }
    if (bl.referring_url !== undefined && typeof bl.referring_url !== 'string') {
      throw new CoordinatorValidationError('referring_url 必须是字符串');
    }
    const rawUrl = (bl.referring_url ?? '').trim();
    if (rawUrl.length > MAX_URL_LENGTH) {
      throw new CoordinatorValidationError(`referring_url 长度超过上限（最多 ${MAX_URL_LENGTH} 字符）`);
    }
    const drVal = parseValidDr(bl.dr, 'dr');
    if (!rawUrl) continue;
    validatedBacklinks.push({
      referring_url: rawUrl,
      dr: drVal,
      anchor: typeof bl.anchor === 'string' ? bl.anchor.slice(0, 300) : '',
      title: typeof bl.title === 'string' ? bl.title.slice(0, 300) : '',
    });
  }

  const seed = await env.DB.prepare(
    'SELECT id, domain, status, leased_by, lease_until, retry_count FROM seed_sites WHERE domain = ?'
  )
    .bind(seedDomain)
    .first<{
      id: number;
      domain: string;
      status: string;
      leased_by: string | null;
      lease_until: string | null;
      retry_count: number;
    }>();

  // Strict lease ownership check: seed must already exist and be actively leased by this worker
  if (
    !seed ||
    seed.status !== 'leased' ||
    seed.leased_by !== worker.name ||
    !seed.lease_until ||
    seed.lease_until <= nowIso
  ) {
    throw new CoordinatorValidationError('该站点当前未分配给你或租约已过期，无权提交此任务');
  }

  if (input.status === 'blocked') {
    const nextRetry = (seed.retry_count ?? 0) + 1;
    const nextStatus = nextRetry >= 5 ? 'skipped' : 'ready';
    const upd = await env.DB.prepare(
      `UPDATE seed_sites
       SET status = ?, leased_by = NULL, lease_until = NULL, retry_count = ?
       WHERE id = ? AND status = 'leased' AND leased_by = ? AND lease_until > ?`
    )
      .bind(nextStatus, nextRetry, seed.id, worker.name, nowIso)
      .run();

    if ((upd.meta?.changes ?? 0) !== 1) {
      throw new CoordinatorValidationError('该站点当前未分配给你或租约已过期，无权提交此任务');
    }

    const remainingRes = await env.DB.prepare(
      `SELECT domain FROM seed_sites
       WHERE status = 'leased' AND leased_by = ? AND lease_until > ?
       ORDER BY id ASC LIMIT 10`
    )
      .bind(worker.name, nowIso)
      .all<{ domain: string }>();
    const remAfter = (remainingRes.results ?? []).map((r) => ({
      seed_domain: r.domain,
      ahrefs_url: buildAhrefsUrl(r.domain),
    }));

    return {
      ok: true,
      seed_domain: seedDomain,
      status: 'released',
      remaining_sites: remAfter,
    };
  }

  // Atomically finalize the seed lease first so concurrent duplicate submissions cannot replay writes
  const seedDoneUpd = await env.DB.prepare(
    `UPDATE seed_sites
     SET status = 'done',
         leased_by = NULL,
         lease_until = NULL,
         dr = COALESCE(?, dr),
         linking_websites_count = COALESCE(?, linking_websites_count),
         backlink_count_fetched = ?,
         last_checked_at = ?
     WHERE id = ? AND status = 'leased' AND leased_by = ? AND lease_until > ?`
  )
    .bind(seedDr, linkingWebsites, rawBacklinks.length, nowIso, seed.id, worker.name, nowIso)
    .run();

  if ((seedDoneUpd.meta?.changes ?? 0) !== 1) {
    throw new CoordinatorValidationError('该站点当前未分配给你或租约已过期，无权提交此任务');
  }

  let newDomains = 0;
  let newEdges = 0;
  let filteredNoise = 0;

  // Deduplicate referring links by normalized root domain per seed before touching D1:
  // at most 1 edge & 1 domain write per (seed_site_id, refDomain).
  interface DedupedBacklink {
    refDomain: string;
    cleanedUrl: string;
    dr: number | null;
    anchor: string;
    title: string;
    verdict: ClassificationResult;
  }
  const byDomain = new Map<string, DedupedBacklink>();

  for (const bl of validatedBacklinks) {
    const cleanedUrl = cleanReferringUrl(bl.referring_url);
    if (!cleanedUrl) continue;
    const refDomain = normalizeDomain(cleanedUrl);
    if (!refDomain) continue;
    if (isSameOrSubdomain(refDomain, seedDomain)) continue;

    const verdict = classifyBacklinkDetailed(refDomain, cleanedUrl, bl.title);
    const prev = byDomain.get(refDomain);
    if (!prev) {
      byDomain.set(refDomain, {
        refDomain,
        cleanedUrl,
        dr: bl.dr,
        anchor: bl.anchor,
        title: bl.title,
        verdict,
      });
    } else {
      if (bl.dr !== null && (prev.dr === null || bl.dr > prev.dr)) {
        prev.dr = bl.dr;
      }
      if (prev.verdict.status === 'active' && verdict.status !== 'active') {
        prev.verdict = verdict;
        prev.cleanedUrl = cleanedUrl;
        prev.title = bl.title;
        prev.anchor = bl.anchor;
      }
    }
  }

  interface ExistingDomainRow {
    id: number;
    domain: string;
    dr: number | null;
    global_status: string;
    notes: string;
  }
  const uniqueDomains = Array.from(byDomain.keys());
  const existingMap = new Map<string, ExistingDomainRow>();

  for (let i = 0; i < uniqueDomains.length; i += SQL_IN_CHUNK_SIZE) {
    const chunk = uniqueDomains.slice(i, i + SQL_IN_CHUNK_SIZE);
    const placeholders = chunk.map(() => '?').join(', ');
    const found = await env.DB.prepare(
      `SELECT id, domain, dr, global_status, notes FROM backlink_domains WHERE domain IN (${placeholders})`
    )
      .bind(...chunk)
      .all<ExistingDomainRow>();
    for (const r of found.results ?? []) {
      existingMap.set(r.domain, r);
    }
  }

  const brandNewItems: DedupedBacklink[] = [];
  const existingItems: Array<{ item: DedupedBacklink; existingBd: ExistingDomainRow }> = [];

  for (const item of byDomain.values()) {
    const existingBd = existingMap.get(item.refDomain);
    if (existingBd) {
      existingItems.push({ item, existingBd });
    } else {
      brandNewItems.push(item);
    }
  }

  const pendingEdgeInserts: Array<{
    item: DedupedBacklink;
    bdId: number;
    existing: ExistingDomainRow | null;
  }> = [];

  // Batch-insert brand-new domains with co_occurrence = 1 directly (eliminates follow-up co_occurrence UPDATE)
  for (let i = 0; i < brandNewItems.length; i += D1_BATCH_CHUNK_SIZE) {
    const chunk = brandNewItems.slice(i, i + D1_BATCH_CHUNK_SIZE);
    const insStmts = chunk.map((item) =>
      env.DB.prepare(
        `INSERT OR IGNORE INTO backlink_domains
          (domain, dr, co_occurrence, sample_referring_url, first_seen_at, last_seen_at, global_status, notes)
         VALUES (?, ?, 1, ?, ?, ?, ?, ?)`
      ).bind(item.refDomain, item.dr, item.cleanedUrl, nowIso, nowIso, item.verdict.status, item.verdict.reason)
    );
    const insResults = await env.DB.batch(insStmts);

    for (let j = 0; j < chunk.length; j++) {
      const item = chunk[j];
      const res = insResults[j];
      if ((res?.meta?.changes ?? 0) > 0) {
        const bdId = Number(res.meta?.last_row_id);
        if (item.verdict.status !== 'active') {
          // Keep 1 row in backlink_domains for spam audit & manual_keep restore, but skip backlink_edges
          filteredNoise++;
          continue;
        }
        newDomains++;
        pendingEdgeInserts.push({ item, bdId, existing: null });
      } else {
        // Rare concurrent race: another worker inserted the exact same domain milliseconds earlier
        const raced = await env.DB.prepare(
          'SELECT id, domain, dr, global_status, notes FROM backlink_domains WHERE domain = ?'
        )
          .bind(item.refDomain)
          .first<ExistingDomainRow>();
        if (raced) {
          existingItems.push({ item, existingBd: raced });
        }
      }
    }
  }

  const downgradeStmts: D1PreparedStatement[] = [];
  for (const { item, existingBd } of existingItems) {
    // Already classified as spam / unsubmittable: skip all writes (0 rows_written)
    if (existingBd.global_status !== 'active') {
      filteredNoise++;
      continue;
    }

    // For already-active domains, only allow deterministic domain-level rules to downgrade or reject monitors
    // (prevents a single rogue worker from sabotaging an active directory via crafted title or path)
    if (existingBd.notes !== 'manual_keep') {
      const domainVerdict = classifyBacklinkDetailed(item.refDomain);
      if (domainVerdict.status !== 'active') {
        filteredNoise++;
        downgradeStmts.push(
          env.DB.prepare('UPDATE backlink_domains SET global_status = ?, notes = ? WHERE id = ?').bind(
            domainVerdict.status,
            domainVerdict.reason,
            existingBd.id
          ),
          env.DB.prepare(
            "UPDATE directory_monitors SET status = 'rejected', leased_by = NULL, lease_until = NULL WHERE domain = ? AND status != 'rejected'"
          ).bind(item.refDomain)
        );
        continue;
      }
    }

    pendingEdgeInserts.push({ item, bdId: existingBd.id, existing: existingBd });
  }

  for (let i = 0; i < downgradeStmts.length; i += D1_BATCH_CHUNK_SIZE) {
    await env.DB.batch(downgradeStmts.slice(i, i + D1_BATCH_CHUNK_SIZE));
  }

  // Batch-insert active edges, then issue at most 1 merged UPDATE per existing active domain
  const domainUpdateStmts: D1PreparedStatement[] = [];
  for (let i = 0; i < pendingEdgeInserts.length; i += D1_BATCH_CHUNK_SIZE) {
    const chunk = pendingEdgeInserts.slice(i, i + D1_BATCH_CHUNK_SIZE);
    const edgeStmts = chunk.map(({ item, bdId }) =>
      env.DB.prepare(
        `INSERT OR IGNORE INTO backlink_edges
          (seed_site_id, backlink_domain_id, referring_url, referring_title, anchor_text, dr_at_fetch, submitted_by, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(seed.id, bdId, item.cleanedUrl, item.title, item.anchor, item.dr, worker.name, nowIso)
    );
    const edgeResults = await env.DB.batch(edgeStmts);

    for (let j = 0; j < chunk.length; j++) {
      const edgeInserted = (edgeResults[j]?.meta?.changes ?? 0) > 0;
      if (edgeInserted) newEdges++;

      const { item, bdId, existing } = chunk[j];
      if (!existing) {
        // Brand-new active domain was already inserted with co_occurrence = 1
        continue;
      }

      const drImproved = item.dr !== null && (existing.dr === null || item.dr > existing.dr);
      if (edgeInserted) {
        domainUpdateStmts.push(
          env.DB.prepare(
            `UPDATE backlink_domains
             SET co_occurrence = co_occurrence + 1,
                 dr = CASE WHEN ? IS NULL THEN dr WHEN dr IS NULL THEN ? ELSE MAX(dr, ?) END,
                 sample_referring_url = ?,
                 last_seen_at = ?
             WHERE id = ?`
          ).bind(item.dr, item.dr, item.dr, item.cleanedUrl, nowIso, bdId)
        );
      } else if (drImproved) {
        domainUpdateStmts.push(
          env.DB.prepare(
            `UPDATE backlink_domains
             SET dr = ?,
                 last_seen_at = ?
             WHERE id = ?`
          ).bind(item.dr, nowIso, bdId)
        );
      }
    }
  }

  for (let i = 0; i < domainUpdateStmts.length; i += D1_BATCH_CHUNK_SIZE) {
    await env.DB.batch(domainUpdateStmts.slice(i, i + D1_BATCH_CHUNK_SIZE));
  }

  await env.DB.prepare(
    `UPDATE workers
     SET seeds_checked = seeds_checked + 1,
         backlinks_submitted = backlinks_submitted + ?,
         last_seen_at = ?
     WHERE id = ?`
  )
    .bind(newEdges, nowIso, worker.id)
    .run();

  const remainingRes = await env.DB.prepare(
    `SELECT domain FROM seed_sites
     WHERE status = 'leased' AND leased_by = ? AND lease_until > ?
     ORDER BY id ASC LIMIT 10`
  )
    .bind(worker.name, nowIso)
    .all<{ domain: string }>();
  const remAfterOk = (remainingRes.results ?? []).map((r) => ({
    seed_domain: r.domain,
    ahrefs_url: buildAhrefsUrl(r.domain),
  }));

  // Schedule background snowball probe + dofollow verification only when new active domains were discovered
  // Combined subrequest budget stays <= 32 (safely below Workers 50-subrequest limit).
  if (ctx && newDomains > 0) {
    ctx.waitUntil(
      (async () => {
        try {
          await probeAndSnowballDirectories(env, 2, { skipIfAtDirectoryCap: true, maxSubrequests: 16 });
        } catch (err) {
          console.error(
            JSON.stringify({
              event: 'snowball_probe_error',
              error: err instanceof Error ? err.message : String(err),
            })
          );
        }
        try {
          await checkDofollowBatch(env, 3, { maxSubrequests: 16 });
        } catch (err) {
          console.error(
            JSON.stringify({
              event: 'dofollow_probe_error',
              error: err instanceof Error ? err.message : String(err),
            })
          );
        }
      })()
    );
  }

  console.log(
    JSON.stringify({
      event: 'backlinks_submitted',
      worker: worker.name,
      seed_domain: seedDomain,
      new_active_domains: newDomains,
      new_edges: newEdges,
      filtered_noise: filteredNoise,
    })
  );

  return {
    ok: true,
    seed_domain: seedDomain,
    saved_new_domains: newDomains,
    saved_new_edges: newEdges,
    filtered_noise: filteredNoise,
    remaining_sites: remAfterOk,
  };
}

export async function exportActiveBacklinks(
  env: Env,
  options: {
    format: 'txt' | 'csv' | 'json';
    status?: 'active' | 'spam' | 'unsubmittable';
    pricingType?: 'all' | 'unknown' | 'free' | 'reciprocal' | 'paid';
    linkType?: 'all' | LinkType;
    minCo?: number;
    minDr?: number;
    limit?: number;
  }
) {
  const targetStatus = options.status ?? 'active';
  const pricingType = options.pricingType ?? 'all';
  const linkType = options.linkType ?? 'all';
  const minCo = options.minCo ?? 1;
  const minDr = options.minDr ?? 0;
  const limit = Math.min(Math.max(1, options.limit ?? 5000), 10000);

  interface ExportRow {
    backlink_domain_id: number;
    domain: string;
    submit_url_hint: string | null;
    sample_referring_url: string | null;
    dr: number | null;
    co_occurrence: number;
    last_seen_at: string;
    global_status: string;
    notes: string;
    pricing_type?: string | null;
    pricing_note?: string | null;
    link_type?: string | null;
    link_checked_at?: string | null;
  }

  let rows: ExportRow[] = [];
  try {
    const pricingFilter = pricingType !== 'all' ? ' AND pricing_type = ?' : '';
    const linkTypeFilter = linkType !== 'all' ? ' AND link_type = ?' : '';
    const binds: unknown[] = [targetStatus, minCo, minDr];
    if (pricingType !== 'all') binds.push(pricingType);
    if (linkType !== 'all') binds.push(linkType);
    binds.push(limit);

    const res = await env.DB.prepare(
      `SELECT id AS backlink_domain_id, domain, submit_url_hint, sample_referring_url, dr, co_occurrence,
              last_seen_at, global_status, notes, pricing_type, pricing_note, link_type, link_checked_at
       FROM backlink_domains
       WHERE global_status = ?
         AND co_occurrence >= ?
         AND COALESCE(dr, 0) >= ?${pricingFilter}${linkTypeFilter}
       ORDER BY co_occurrence DESC, COALESCE(dr, -1) DESC, last_seen_at DESC
       LIMIT ?`
    )
      .bind(...binds)
      .all<ExportRow>();
    rows = res.results ?? [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!/no such column/i.test(msg)) throw err;
    try {
      const pricingFilter = pricingType !== 'all' ? ' AND pricing_type = ?' : '';
      const binds: unknown[] = [targetStatus, minCo, minDr];
      if (pricingType !== 'all') binds.push(pricingType);
      binds.push(limit);
      const res = await env.DB.prepare(
        `SELECT id AS backlink_domain_id, domain, submit_url_hint, sample_referring_url, dr, co_occurrence,
                last_seen_at, global_status, notes, pricing_type, pricing_note
         FROM backlink_domains
         WHERE global_status = ?
           AND co_occurrence >= ?
           AND COALESCE(dr, 0) >= ?${pricingFilter}
         ORDER BY co_occurrence DESC, COALESCE(dr, -1) DESC, last_seen_at DESC
         LIMIT ?`
      )
        .bind(...binds)
        .all<ExportRow>();
      rows = res.results ?? [];
    } catch (err2) {
      const msg2 = err2 instanceof Error ? err2.message : String(err2);
      if (!/no such column/i.test(msg2)) throw err2;
      const res = await env.DB.prepare(
        `SELECT id AS backlink_domain_id, domain, submit_url_hint, sample_referring_url, dr, co_occurrence,
                last_seen_at, global_status, notes
         FROM backlink_domains
         WHERE global_status = ?
           AND co_occurrence >= ?
           AND COALESCE(dr, 0) >= ?
         ORDER BY co_occurrence DESC, COALESCE(dr, -1) DESC, last_seen_at DESC
         LIMIT ?`
      )
        .bind(targetStatus, minCo, minDr, limit)
        .all<ExportRow>();
      rows = res.results ?? [];
    }
  }

  const items = rows.map((r) => ({
    backlink_domain_id: r.backlink_domain_id,
    domain: r.domain,
    entry_url: buildEntryUrl(r.domain, r.submit_url_hint),
    submit_url_hint: r.submit_url_hint,
    sample_referring_url: r.sample_referring_url,
    dr: r.dr,
    co_occurrence: r.co_occurrence,
    last_seen_at: r.last_seen_at,
    global_status: r.global_status,
    notes: r.notes,
    pricing_type: r.pricing_type || 'unknown',
    pricing_note: r.pricing_note || '',
    link_type: r.link_type || 'unknown',
    link_checked_at: r.link_checked_at ?? null,
  }));

  if (options.format === 'txt') {
    return {
      contentType: 'text/plain; charset=utf-8',
      body: items.map((i) => i.entry_url).join('\n') + (items.length ? '\n' : ''),
    };
  }

  if (options.format === 'csv') {
    const esc = (v: string | number | null | undefined) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      'backlink_domain_id,domain,entry_url,dr,co_occurrence,link_type,pricing_type,pricing_note,sample_referring_url,last_seen_at',
      ...items.map((i) =>
        [
          i.backlink_domain_id,
          i.domain,
          i.entry_url,
          i.dr ?? '',
          i.co_occurrence,
          i.link_type,
          i.pricing_type,
          i.pricing_note,
          i.sample_referring_url ?? '',
          i.last_seen_at,
        ]
          .map(esc)
          .join(',')
      ),
    ];
    return {
      contentType: 'text/csv; charset=utf-8',
      body: '\uFEFF' + lines.join('\n') + '\n',
    };
  }

  return {
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify({ count: items.length, status: targetStatus, items }, null, 2),
  };
}

export async function cleanExistingBacklinkPool(env: Env): Promise<{
  scanned: number;
  marked_spam: number;
  marked_unsubmittable: number;
  restored_false_positives: number;
  rejected_monitors: number;
  backfilled_reasons: number;
  remaining_active: number;
}> {
  const [rows, edgeRows] = await Promise.all([
    env.DB.prepare(
      `SELECT id, domain, sample_referring_url, global_status, notes
       FROM backlink_domains
       WHERE global_status = 'active'
          OR (global_status IN ('spam', 'unsubmittable') AND (notes IS NULL OR notes = ''))
          OR (global_status = 'spam' AND notes IN ('auto:spam_domain', 'auto:spam_url_path'))`
    ).all<{
      id: number;
      domain: string;
      sample_referring_url: string | null;
      global_status: string;
      notes: string | null;
    }>(),
    env.DB.prepare(
      `WITH ranked AS (
         SELECT e.backlink_domain_id, e.referring_url, e.referring_title,
                ROW_NUMBER() OVER (PARTITION BY e.backlink_domain_id ORDER BY e.fetched_at DESC, e.seed_site_id DESC) AS rn
         FROM backlink_edges e
         JOIN backlink_domains bd ON bd.id = e.backlink_domain_id
         WHERE bd.global_status = 'active'
            OR (bd.global_status = 'spam' AND bd.notes IN ('auto:spam_domain', 'auto:spam_url_path'))
       )
       SELECT backlink_domain_id, referring_url, referring_title
       FROM ranked
       WHERE rn <= 10`
    ).all<{
      backlink_domain_id: number;
      referring_url: string;
      referring_title: string;
    }>(),
  ]);

  const edgesByDomainId = new Map<number, Array<{ referring_url: string; referring_title: string }>>();
  for (const e of edgeRows.results ?? []) {
    const arr = edgesByDomainId.get(e.backlink_domain_id);
    if (arr) arr.push(e);
    else edgesByDomainId.set(e.backlink_domain_id, [e]);
  }

  const list = rows.results ?? [];
  let scanned = 0;
  let markedSpam = 0;
  let markedUnsub = 0;
  let restoredFalsePositives = 0;
  let rejectedMonitors = 0;
  let backfilledReasons = 0;

  function evaluateRowWithEdges(row: {
    id: number;
    domain: string;
    sample_referring_url: string | null;
  }) {
    let verdict = classifyBacklinkDetailed(row.domain, row.sample_referring_url);
    if (verdict.status === 'active') {
      for (const e of edgesByDomainId.get(row.id) ?? []) {
        const edgeVerdict = classifyBacklinkDetailed(row.domain, e.referring_url, e.referring_title);
        if (edgeVerdict.status !== 'active') {
          verdict = edgeVerdict;
          break;
        }
      }
    }
    return verdict;
  }

  const updateStmts: D1PreparedStatement[] = [];
  const rejectMonitorDomains: string[] = [];

  for (const row of list) {
    if (row.notes === 'manual_keep') continue;

    // Backfill filter reasons on already-filtered rows that predate reason logging
    if (row.global_status !== 'active' && (!row.notes || row.notes === '')) {
      const verdict = classifyBacklinkDetailed(row.domain, row.sample_referring_url);
      const reason = verdict.reason || `auto:${row.global_status}`;
      updateStmts.push(env.DB.prepare('UPDATE backlink_domains SET notes = ? WHERE id = ?').bind(reason, row.id));
      backfilledReasons++;
      continue;
    }

    // Re-verify previously auto-flagged spam rows to recover false positives after rule tightening
    if (row.global_status === 'spam') {
      const verdict = evaluateRowWithEdges(row);
      if (verdict.status === 'active') {
        updateStmts.push(
          env.DB.prepare("UPDATE backlink_domains SET global_status = 'active', notes = '' WHERE id = ?").bind(row.id)
        );
        restoredFalsePositives++;
      } else if (verdict.reason && verdict.reason !== row.notes) {
        updateStmts.push(
          env.DB.prepare('UPDATE backlink_domains SET notes = ? WHERE id = ?').bind(verdict.reason, row.id)
        );
      }
      continue;
    }

    scanned++;
    const verdict = evaluateRowWithEdges(row);

    if (verdict.status === 'active') continue;

    updateStmts.push(
      env.DB.prepare('UPDATE backlink_domains SET global_status = ?, notes = ? WHERE id = ?').bind(
        verdict.status,
        verdict.reason,
        row.id
      )
    );

    if (verdict.status === 'spam') markedSpam++;
    else markedUnsub++;
    rejectMonitorDomains.push(row.domain);
  }

  for (let i = 0; i < updateStmts.length; i += 50) {
    await env.DB.batch(updateStmts.slice(i, i + 50));
  }

  if (rejectMonitorDomains.length > 0) {
    const monStmts = rejectMonitorDomains.map((domain) =>
      env.DB.prepare(
        "UPDATE directory_monitors SET status = 'rejected', leased_by = NULL, lease_until = NULL WHERE domain = ? AND status != 'rejected'"
      ).bind(domain)
    );
    for (let i = 0; i < monStmts.length; i += 50) {
      const batchRes = await env.DB.batch(monStmts.slice(i, i + 50));
      for (const r of batchRes) {
        if ((r.meta?.changes ?? 0) > 0) rejectedMonitors++;
      }
    }
  }

  const remaining = await env.DB.prepare(
    "SELECT COUNT(*) AS c FROM backlink_domains WHERE global_status = 'active'"
  ).first<{ c: number }>();

  return {
    scanned,
    marked_spam: markedSpam,
    marked_unsubmittable: markedUnsub,
    restored_false_positives: restoredFalsePositives,
    rejected_monitors: rejectedMonitors,
    backfilled_reasons: backfilledReasons,
    remaining_active: Number(remaining?.c ?? 0),
  };
}
