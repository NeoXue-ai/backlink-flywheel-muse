import { Hono } from 'hono';
import { ADMIN_HTML } from './admin-ui.js';
import {
  authenticateWorker,
  cleanExistingBacklinkPool,
  CoordinatorValidationError,
  exportActiveBacklinks,
  normalizeWorkerRole,
  type WorkerRole,
} from './lib/coordinator.js';
import {
  generateWorkerToken,
  sha256Hex,
  timingSafeEqualStrings,
} from './lib/crypto.js';
import { checkDofollowBatch, VALID_LINK_TYPES, type LinkType } from './lib/dofollow.js';
import { buildEntryUrl, normalizeDomain } from './lib/domain.js';
import { validatePublicHttpUrl } from './lib/net.js';
import { probeAndSnowballDirectories } from './lib/snowball.js';
import {
  createProject,
  deleteProject,
  getShanghaiDateString,
  getWorkerActiveSubmissions,
  listProjectsWithStats,
  listSubmissionsAdmin,
  updateProject,
  updateSubmissionAdmin,
  VALID_PRICING_TYPES,
  type PricingType,
  type ProjectInput,
} from './lib/submitter.js';
import { handleMcpHttpPost } from './mcp.js';

const app = new Hono<{ Bindings: Env }>();

const MAX_REQUEST_BODY_BYTES = 256 * 1024;
const CSP_HEADER =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const HSTS_HEADER = 'max-age=15552000; includeSubDomains';

class HttpError extends Error {
  readonly status: 400 | 413;
  readonly publicMessage: string;

  constructor(status: 400 | 413, publicMessage: string) {
    super(publicMessage);
    this.name = 'HttpError';
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

function isLocalRequest(hostname: string, cfConnectingIp: string | null): boolean {
  if (hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1' || hostname === '[::1]') {
    return true;
  }
  const ip = (cfConnectingIp ?? '').trim();
  // On Cloudflare Edge, CF-Connecting-IP is unconditionally overwritten with the real client IP (never loopback).
  // In local `wrangler dev` with a custom_domain route, Wrangler rewrites req.url host to the custom domain
  // while setting CF-Connecting-IP to 127.0.0.1 / ::1.
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function isNoStorePath(pathname: string): boolean {
  return pathname === '/mcp' || pathname.startsWith('/admin') || pathname.startsWith('/worker');
}

function applySecurityHeaders(headers: Headers, pathname: string, isHttps: boolean): void {
  headers.set('Content-Security-Policy', CSP_HEADER);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isHttps) {
    headers.set('Strict-Transport-Security', HSTS_HEADER);
  }
  if (isNoStorePath(pathname)) {
    headers.set('Cache-Control', 'no-store');
  }
}

function ensureSecurityHeaders(res: Response, pathname: string, isHttps: boolean): Response {
  try {
    applySecurityHeaders(res.headers, pathname, isHttps);
    return res;
  } catch {
    const cloned = new Response(res.body, res);
    applySecurityHeaders(cloned.headers, pathname, isHttps);
    return cloned;
  }
}

async function readBoundedJson<T>(req: Request, maxBytes = MAX_REQUEST_BODY_BYTES): Promise<T> {
  const clHeader = req.headers.get('content-length');
  if (clHeader !== null) {
    const cl = Number(clHeader);
    if (Number.isFinite(cl) && cl > maxBytes) {
      throw new HttpError(413, 'Payload too large');
    }
  }
  if (!req.body) {
    return JSON.parse(await req.text()) as T;
  }
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, 'Payload too large');
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder('utf-8').decode(combined)) as T;
}

function extractBearerToken(req: Request): string {
  const auth = req.headers.get('authorization') ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

async function requireAdmin(req: Request, env: Env): Promise<boolean> {
  const expected = (env.ADMIN_TOKEN ?? '').trim();
  if (!expected) return false;
  const provided = extractBearerToken(req);
  if (!provided) return false;
  return timingSafeEqualStrings(provided, expected);
}

app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  const local = isLocalRequest(url.hostname, c.req.header('cf-connecting-ip') ?? null);

  // Fallback HTTP -> HTTPS redirect for non-local hosts (defense-in-depth alongside Cloudflare Always Use HTTPS)
  if (!local && url.protocol === 'http:') {
    url.protocol = 'https:';
    const redir = c.redirect(url.toString(), 301);
    return ensureSecurityHeaders(redir, url.pathname, false);
  }

  const isHttps = !local && url.protocol === 'https:';

  // Early request body size guard via Content-Length
  if (c.req.method === 'POST' || c.req.method === 'PUT' || c.req.method === 'PATCH') {
    const clHeader = c.req.header('content-length');
    if (clHeader !== undefined) {
      const cl = Number(clHeader);
      if (Number.isFinite(cl) && cl > MAX_REQUEST_BODY_BYTES) {
        const res = c.json({ error: 'Payload too large' }, 413);
        return ensureSecurityHeaders(res, url.pathname, isHttps);
      }
    }
  }

  await next();
  c.res = ensureSecurityHeaders(c.res, url.pathname, isHttps);
});

app.onError((err, c) => {
  const url = new URL(c.req.url);
  const isHttps = !isLocalRequest(url.hostname, c.req.header('cf-connecting-ip') ?? null) && url.protocol === 'https:';

  if (err instanceof HttpError) {
    return ensureSecurityHeaders(c.json({ error: err.publicMessage }, err.status), url.pathname, isHttps);
  }
  if (err instanceof CoordinatorValidationError) {
    return ensureSecurityHeaders(c.json({ error: err.message }, 400), url.pathname, isHttps);
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  console.error(JSON.stringify({ event: 'unhandled_error', path: c.req.path, error: message }));
  return ensureSecurityHeaders(c.json({ error: 'Internal server error' }, 500), url.pathname, isHttps);
});

app.get('/', (c) => {
  return c.html(ADMIN_HTML);
});

app.get('/health', (c) => {
  return c.json({ ok: true, service: 'backlink-flywheel-hub' });
});

// ===========================================================================
// Worker Self-Check Endpoint (Strictly Scoped to Own Identity Only)
// ===========================================================================
app.get('/worker/me', async (c) => {
  const token = extractBearerToken(c.req.raw);
  const worker = await authenticateWorker(c.env, token);
  if (!worker) {
    return c.json({ error: 'Unauthorized: invalid or revoked worker token' }, 401);
  }
  const stats = await c.env.DB.prepare(
    `SELECT name, role, status, directories_crawled, seeds_checked, backlinks_submitted,
            submissions_completed, submissions_attempted, last_seen_at
     FROM workers WHERE id = ?`
  )
    .bind(worker.id)
    .first<{
      name: string;
      role: string;
      status: string;
      directories_crawled: number;
      seeds_checked: number;
      backlinks_submitted: number;
      submissions_completed: number;
      submissions_attempted: number;
      last_seen_at: string | null;
    }>();

  const nowIso = new Date().toISOString();
  const showCollector = worker.role === 'collector' || worker.role === 'both';
  const showSubmitter = worker.role === 'submitter' || worker.role === 'both';

  const [leasedDir, leasedSeeds, leasedSubmissions] = await Promise.all([
    showCollector
      ? c.env.DB.prepare(
          `SELECT id, domain, entry_url, lease_until
           FROM directory_monitors
           WHERE leased_by = ? AND lease_until > ?
           LIMIT 1`
        )
          .bind(worker.name, nowIso)
          .first<{ id: number; domain: string; entry_url: string; lease_until: string }>()
      : Promise.resolve(null),
    showCollector
      ? c.env.DB.prepare(
          `SELECT domain, lease_until
           FROM seed_sites
           WHERE status = 'leased' AND leased_by = ? AND lease_until > ?
           ORDER BY id ASC
           LIMIT 10`
        )
          .bind(worker.name, nowIso)
          .all<{ domain: string; lease_until: string }>()
      : Promise.resolve({ results: [] as Array<{ domain: string; lease_until: string }> }),
    showSubmitter ? getWorkerActiveSubmissions(c.env, worker.name, nowIso) : Promise.resolve([]),
  ]);

  return c.json({
    role: 'worker',
    worker_role: worker.role,
    worker: stats,
    current_tasks: {
      directory: leasedDir ?? null,
      seeds: leasedSeeds.results ?? [],
      submissions: leasedSubmissions,
    },
  });
});

// ===========================================================================
// Remote Streamable HTTP MCP Endpoint (Strictly Scoped to Per-Muse Worker Token)
// ===========================================================================
app.post('/mcp', async (c) => {
  const token = extractBearerToken(c.req.raw);
  const worker = await authenticateWorker(c.env, token);
  if (!worker) {
    return c.json({ error: 'Unauthorized: invalid or revoked worker token' }, 401);
  }
  return handleMcpHttpPost(c.req.raw, c.env, worker, c.executionCtx);
});

app.get('/mcp', (c) => {
  return c.json({ error: 'Method Not Allowed: use POST /mcp for Streamable HTTP MCP' }, 405);
});

// ===========================================================================
// Admin API (Protected by ADMIN_TOKEN secret — NEVER accessible to Worker Tokens)
// ===========================================================================
app.use('/admin/*', async (c, next) => {
  const ok = await requireAdmin(c.req.raw, c.env);
  if (!ok) {
    return c.json({ error: 'Forbidden: valid ADMIN_TOKEN required' }, 401);
  }
  await next();
});

// Create one or batch-create Muse worker accounts with dedicated isolated tokens
app.post('/admin/workers', async (c) => {
  const body = await readBoundedJson<{
    name?: string;
    names?: string[];
    prefix?: string;
    count?: number;
    role?: string;
  }>(c.req.raw);

  if (body.role !== undefined && !['collector', 'submitter', 'both'].includes(body.role)) {
    return c.json({ error: 'role must be collector, submitter, or both' }, 400);
  }
  const role: WorkerRole = normalizeWorkerRole(body.role);

  let targetNames: string[] = [];
  if (Array.isArray(body.names) && body.names.length > 0) {
    if (body.names.length > 50) {
      return c.json({ error: 'names[] exceeds maximum length (50)' }, 400);
    }
    targetNames = body.names.map((s) => String(s).trim()).filter(Boolean);
  } else if (body.name?.trim()) {
    targetNames = [body.name.trim()];
  } else if (body.count && Number.isInteger(body.count) && body.count > 0 && body.count <= 50) {
    const prefix = (body.prefix?.trim() || (role === 'submitter' ? 'submitter' : 'muse')).replace(/[^a-z0-9_-]/gi, '');
    for (let i = 1; i <= body.count; i++) {
      targetNames.push(`${prefix}-${String(i).padStart(2, '0')}`);
    }
  } else {
    return c.json({ error: 'Provide name, names[], or { prefix, count (1..50) }' }, 400);
  }

  const origin = new URL(c.req.url).origin;
  const nowIso = new Date().toISOString();
  const created: Array<{
    name: string;
    role: WorkerRole;
    token: string;
    mcp_config: {
      mcpServers: Record<string, { url: string; headers: { Authorization: string } }>;
    };
  }> = [];

  for (const name of targetNames) {
    const token = generateWorkerToken('bfw');
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare(
      `INSERT INTO workers (name, token_hash, role, status, created_at)
       VALUES (?, ?, ?, 'active', ?)
       ON CONFLICT(name) DO UPDATE SET token_hash = excluded.token_hash, role = excluded.role, status = 'active'`
    )
      .bind(name, tokenHash, role, nowIso)
      .run();

    created.push({
      name,
      role,
      token,
      mcp_config: {
        mcpServers: {
          'backlink-flywheel': {
            url: `${origin}/mcp`,
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        },
      },
    });
  }

  return c.json(
    {
      note: 'Token 仅展示这一次（数据库只存 SHA-256 哈希），请立即保存并分发给对应 Muse 账号。',
      role,
      count: created.length,
      workers: created,
    },
    201
  );
});

app.get('/admin/workers', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT id, name, role, status, directories_crawled, seeds_checked, backlinks_submitted,
            submissions_completed, submissions_attempted, last_seen_at, created_at
     FROM workers
     ORDER BY (backlinks_submitted + submissions_completed) DESC, id ASC`
  ).all();
  return c.json({ items: res.results ?? [] });
});

app.delete('/admin/workers/:name', async (c) => {
  const name = c.req.param('name');
  await c.env.DB.prepare("UPDATE workers SET status = 'revoked' WHERE name = ?").bind(name).run();
  return c.json({ ok: true, revoked: name });
});

// Add initial / extra seed directories
app.post('/admin/directories', async (c) => {
  const body = await readBoundedJson<{
    url?: string;
    urls?: string[];
    check_interval_hours?: number;
  }>(c.req.raw);
  const urls = Array.isArray(body.urls) ? body.urls : body.url ? [body.url] : [];
  if (urls.length === 0) {
    return c.json({ error: 'Provide url or urls[]' }, 400);
  }
  if (urls.length > 500) {
    return c.json({ error: 'urls[] exceeds maximum length (500)' }, 400);
  }

  const interval = Math.max(1, Number(body.check_interval_hours ?? 24));
  const nowIso = new Date().toISOString();
  const added: Array<{ domain: string; entry_url: string }> = [];

  for (const raw of urls) {
    const trimmed = String(raw || '').trim();
    if (!trimmed || trimmed.startsWith('//')) continue;
    const candidateUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const validUrl = validatePublicHttpUrl(candidateUrl);
    if (!validUrl) continue;
    const entryUrl = validUrl.toString();
    const domain = normalizeDomain(entryUrl);
    if (!domain) continue;

    await c.env.DB.prepare(
      `INSERT INTO directory_monitors (domain, entry_url, check_interval_hours, status, created_at)
       VALUES (?, ?, ?, 'active', ?)
       ON CONFLICT(domain) DO UPDATE SET
         entry_url = excluded.entry_url,
         status = 'active',
         fail_count = 0,
         last_error = NULL`
    )
      .bind(domain, entryUrl, interval, nowIso)
      .run();
    added.push({ domain, entry_url: entryUrl });
  }

  return c.json({ count: added.length, added }, 201);
});

app.get('/admin/directories', async (c) => {
  const res = await c.env.DB.prepare(
    'SELECT * FROM directory_monitors ORDER BY id DESC LIMIT 200'
  ).all();
  return c.json({ items: res.results ?? [] });
});

app.patch('/admin/directories/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'Invalid directory id' }, 400);
  }
  const body = await readBoundedJson<{ status?: string; entry_url?: string }>(c.req.raw);
  if (body.status && !['active', 'paused', 'rejected'].includes(body.status)) {
    return c.json({ error: 'Invalid status' }, 400);
  }
  let validatedEntryUrl: string | null = null;
  if (body.entry_url !== undefined) {
    if (typeof body.entry_url !== 'string') {
      return c.json({ error: 'Invalid entry_url: must be a valid public http(s) URL' }, 400);
    }
    const parsedEntry = validatePublicHttpUrl(body.entry_url);
    if (!parsedEntry) {
      return c.json({ error: 'Invalid entry_url: must be a valid public http(s) URL' }, 400);
    }
    validatedEntryUrl = parsedEntry.toString();
  }
  const existing = await c.env.DB.prepare('SELECT id, domain, entry_url, status FROM directory_monitors WHERE id = ?')
    .bind(id)
    .first<{ id: number; domain: string; entry_url: string; status: string }>();
  if (!existing) return c.json({ error: 'Not found' }, 404);

  const nextStatus = body.status ?? existing.status;
  const nextEntry = validatedEntryUrl ?? existing.entry_url;
  await c.env.DB.prepare(
    `UPDATE directory_monitors
     SET status = ?,
         entry_url = ?,
         leased_by = CASE WHEN ? != 'active' THEN NULL ELSE leased_by END,
         lease_until = CASE WHEN ? != 'active' THEN NULL ELSE lease_until END,
         fail_count = CASE WHEN ? = 'active' THEN 0 ELSE fail_count END
     WHERE id = ?`
  )
    .bind(nextStatus, nextEntry, nextStatus, nextStatus, nextStatus, id)
    .run();
  return c.json({ ok: true, id, domain: existing.domain, status: nextStatus, entry_url: nextEntry });
});

app.post('/admin/snowball', async (c) => {
  const limitRaw = Number(c.req.query('limit') ?? '25');
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, limitRaw), 30) : 25;
  const result = await probeAndSnowballDirectories(c.env, limit);
  return c.json({ ok: true, ...result });
});

app.post('/admin/clean', async (c) => {
  const result = await cleanExistingBacklinkPool(c.env);
  return c.json({ ok: true, ...result });
});

app.post('/admin/check-dofollow', async (c) => {
  const limitRaw = Number(c.req.query('limit') ?? '12');
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.round(limitRaw)), 25) : 12;
  const minDrRaw = Number(c.req.query('min_dr') ?? '0');
  const minDr = Number.isFinite(minDrRaw) ? Math.max(0, minDrRaw) : 0;
  const recheckUnknown = c.req.query('recheck_unknown') === 'true' || c.req.query('recheck_unknown') === '1';
  const result = await checkDofollowBatch(c.env, limit, { minDr, recheckUnknown });
  return c.json({ ok: true, ...result });
});

app.patch('/admin/backlinks/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'Invalid backlink id' }, 400);
  }
  const body = await readBoundedJson<{
    global_status?: string;
    notes?: string;
    pricing_type?: string;
    pricing_note?: string;
    link_type?: string;
  }>(c.req.raw);
  const status = body.global_status;
  if (status && !['active', 'unsubmittable', 'spam'].includes(status)) {
    return c.json({ error: 'Invalid global_status' }, 400);
  }
  if (body.pricing_type !== undefined && !VALID_PRICING_TYPES.has(body.pricing_type as PricingType)) {
    return c.json({ error: 'Invalid pricing_type' }, 400);
  }
  if (body.pricing_note !== undefined && (typeof body.pricing_note !== 'string' || body.pricing_note.trim().length > 300)) {
    return c.json({ error: 'Invalid pricing_note (max 300 chars)' }, 400);
  }
  if (body.link_type !== undefined && !VALID_LINK_TYPES.has(body.link_type as LinkType)) {
    return c.json({ error: 'Invalid link_type' }, 400);
  }

  const existing = await c.env.DB.prepare(
    'SELECT id, domain, global_status, notes, pricing_type, pricing_note, link_type, link_checked_at FROM backlink_domains WHERE id = ?'
  )
    .bind(id)
    .first<{
      id: number;
      domain: string;
      global_status: string;
      notes: string;
      pricing_type: string;
      pricing_note: string;
      link_type: string;
      link_checked_at: string | null;
    }>();
  if (!existing) return c.json({ error: 'Not found' }, 404);

  const nextStatus = status ?? existing.global_status;
  const nextNotes =
    body.notes !== undefined
      ? body.notes
      : status === 'active'
        ? 'manual_keep'
        : status
          ? `manual:${status}`
          : existing.notes;
  const nextPricingType = (body.pricing_type as PricingType | undefined) ?? (existing.pricing_type || 'unknown');
  const nextPricingNote = body.pricing_note !== undefined ? body.pricing_note.trim() : existing.pricing_note || '';
  const nextLinkType = (body.link_type as LinkType | undefined) ?? ((existing.link_type as LinkType) || 'unknown');
  const nextLinkCheckedAt =
    body.link_type !== undefined ? new Date().toISOString() : existing.link_checked_at;

  await c.env.DB.prepare(
    'UPDATE backlink_domains SET global_status = ?, notes = ?, pricing_type = ?, pricing_note = ?, link_type = ?, link_checked_at = ? WHERE id = ?'
  )
    .bind(nextStatus, nextNotes, nextPricingType, nextPricingNote, nextLinkType, nextLinkCheckedAt, id)
    .run();

  if (nextStatus === 'spam' || nextStatus === 'unsubmittable') {
    await c.env.DB.prepare(
      "UPDATE directory_monitors SET status = 'rejected', leased_by = NULL, lease_until = NULL WHERE domain = ?"
    )
      .bind(existing.domain)
      .run();
  }
  return c.json({
    ok: true,
    id,
    domain: existing.domain,
    global_status: nextStatus,
    notes: nextNotes,
    pricing_type: nextPricingType,
    pricing_note: nextPricingNote,
    link_type: nextLinkType,
    link_checked_at: nextLinkCheckedAt,
  });
});

app.get('/admin/stats', async (c) => {
  const today = getShanghaiDateString();
  const bdCountsPromise = c.env.DB.prepare(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN global_status = 'active' THEN 1 ELSE 0 END), 0) AS active,
       COALESCE(SUM(CASE WHEN global_status = 'spam' THEN 1 ELSE 0 END), 0) AS spam,
       COALESCE(SUM(CASE WHEN global_status = 'unsubmittable' THEN 1 ELSE 0 END), 0) AS unsub,
       COALESCE(SUM(CASE WHEN global_status = 'active' AND link_type = 'dofollow' THEN 1 ELSE 0 END), 0) AS dofollow,
       COALESCE(SUM(CASE WHEN global_status = 'active' AND link_type = 'nofollow' THEN 1 ELSE 0 END), 0) AS nofollow,
       COALESCE(SUM(CASE WHEN global_status = 'active' AND link_checked_at IS NULL THEN 1 ELSE 0 END), 0) AS unchecked_link_type
     FROM backlink_domains`
  )
    .first<{
      total: number;
      active: number;
      spam: number;
      unsub: number;
      dofollow: number;
      nofollow: number;
      unchecked_link_type: number;
    }>()
    .catch(async (err) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/no such column/i.test(msg)) throw err;
      const base = await c.env.DB.prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN global_status = 'active' THEN 1 ELSE 0 END), 0) AS active,
           COALESCE(SUM(CASE WHEN global_status = 'spam' THEN 1 ELSE 0 END), 0) AS spam,
           COALESCE(SUM(CASE WHEN global_status = 'unsubmittable' THEN 1 ELSE 0 END), 0) AS unsub
         FROM backlink_domains`
      ).first<{ total: number; active: number; spam: number; unsub: number }>();
      return base
        ? { ...base, dofollow: 0, nofollow: 0, unchecked_link_type: base.active }
        : null;
    });

  const [bdCounts, seedCounts, dirActive, workersActive, projCounts, subCounts] = await Promise.all([
    bdCountsPromise,
    c.env.DB.prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END), 0) AS ready,
         COALESCE(SUM(CASE WHEN status = 'leased' THEN 1 ELSE 0 END), 0) AS leased,
         COALESCE(SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END), 0) AS done
       FROM seed_sites`
    ).first<{ ready: number; leased: number; done: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS c FROM directory_monitors WHERE status = 'active'").first<{ c: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS c FROM workers WHERE status = 'active'").first<{ c: number }>(),
    c.env.DB.prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS active_projects,
         COALESCE(SUM(CASE WHEN status = 'active' THEN daily_target ELSE 0 END), 0) AS today_target_total
       FROM projects`
    ).first<{ active_projects: number; today_target_total: number }>(),
    c.env.DB.prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status IN ('submitted', 'live') AND submitted_day = ? THEN 1 ELSE 0 END), 0) AS today_succeeded,
         COALESCE(SUM(CASE WHEN status IN ('submitted', 'live') THEN 1 ELSE 0 END), 0) AS total_succeeded,
         COALESCE(SUM(CASE WHEN status = 'needs_reciprocal' THEN 1 ELSE 0 END), 0) AS needs_reciprocal
       FROM submissions`
    )
      .bind(today)
      .first<{ today_succeeded: number; total_succeeded: number; needs_reciprocal: number }>(),
  ]);

  return c.json({
    active_backlinks: Number(bdCounts?.active ?? 0),
    spam_backlinks: Number(bdCounts?.spam ?? 0),
    unsubmittable_backlinks: Number(bdCounts?.unsub ?? 0),
    dofollow_backlinks: Number(bdCounts?.dofollow ?? 0),
    nofollow_backlinks: Number(bdCounts?.nofollow ?? 0),
    unchecked_link_type: Number(bdCounts?.unchecked_link_type ?? 0),
    total_backlinks_seen: Number(bdCounts?.total ?? 0),
    active_directories: Number(dirActive?.c ?? 0),
    seeds: {
      ready: Number(seedCounts?.ready ?? 0),
      leased: Number(seedCounts?.leased ?? 0),
      done: Number(seedCounts?.done ?? 0),
    },
    active_workers: Number(workersActive?.c ?? 0),
    submissions: {
      today,
      today_succeeded: Number(subCounts?.today_succeeded ?? 0),
      today_target_total: Number(projCounts?.today_target_total ?? 0),
      total_succeeded: Number(subCounts?.total_succeeded ?? 0),
      needs_reciprocal: Number(subCounts?.needs_reciprocal ?? 0),
      active_projects: Number(projCounts?.active_projects ?? 0),
    },
  });
});

// Export your clean, continuously growing backlinks anytime!
app.get('/admin/export', async (c) => {
  const fmtRaw = (c.req.query('format') ?? 'txt').toLowerCase();
  const format = fmtRaw === 'csv' || fmtRaw === 'json' ? fmtRaw : 'txt';
  const statusRaw = (c.req.query('status') ?? 'active').toLowerCase();
  const status: 'active' | 'spam' | 'unsubmittable' =
    statusRaw === 'spam' || statusRaw === 'unsubmittable' ? statusRaw : 'active';
  const ptRaw = (c.req.query('pricing_type') ?? 'all').toLowerCase();
  const pricingType: 'all' | 'unknown' | 'free' | 'reciprocal' | 'paid' =
    ptRaw === 'unknown' || ptRaw === 'free' || ptRaw === 'reciprocal' || ptRaw === 'paid' ? ptRaw : 'all';
  const ltRaw = (c.req.query('link_type') ?? 'all').toLowerCase();
  const linkType: 'all' | LinkType =
    ltRaw === 'dofollow' || ltRaw === 'nofollow' || ltRaw === 'unknown' ? ltRaw : 'all';
  const minCo = Number(c.req.query('min_co') ?? '1');
  const minDr = Number(c.req.query('min_dr') ?? '0');
  const limit = Number(c.req.query('limit') ?? '5000');

  const out = await exportActiveBacklinks(c.env, {
    format,
    status,
    pricingType,
    linkType,
    minCo: Number.isFinite(minCo) ? minCo : 1,
    minDr: Number.isFinite(minDr) ? minDr : 0,
    limit: Number.isFinite(limit) ? limit : 5000,
  });

  return new Response(out.body, {
    headers: { 'Content-Type': out.contentType },
  });
});

// ===========================================================================
// Multi-Project Management & Backlink Submission Tracking API (Admin-only)
// ===========================================================================
app.get('/admin/projects', async (c) => {
  const data = await listProjectsWithStats(c.env);
  return c.json(data);
});

app.post('/admin/projects', async (c) => {
  const body = await readBoundedJson<ProjectInput>(c.req.raw);
  const created = await createProject(c.env, body);
  return c.json(created, 201);
});

app.patch('/admin/projects/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'Invalid project id' }, 400);
  }
  const body = await readBoundedJson<ProjectInput>(c.req.raw);
  const updated = await updateProject(c.env, id, body);
  if (!updated) return c.json({ error: 'Project not found' }, 404);
  return c.json(updated);
});

app.delete('/admin/projects/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'Invalid project id' }, 400);
  }
  const deleted = await deleteProject(c.env, id);
  if (!deleted) return c.json({ error: 'Project not found' }, 404);
  return c.json({ ok: true, id });
});

app.get('/admin/submissions', async (c) => {
  const projRaw = c.req.query('project_id');
  const projectId = projRaw ? Number(projRaw) : null;
  const status = (c.req.query('status') ?? 'all').toLowerCase();
  const pricingTag = (c.req.query('pricing_tag') ?? 'all').toLowerCase();
  const dayRaw = (c.req.query('day') ?? 'all').toLowerCase();
  const day: 'today' | '7d' | 'all' = dayRaw === 'today' || dayRaw === '7d' ? dayRaw : 'all';
  const q = c.req.query('q') ?? '';
  const format = (c.req.query('format') ?? 'json').toLowerCase() === 'csv' ? 'csv' : 'json';
  const limitRaw = Number(c.req.query('limit') ?? '500');

  const out = await listSubmissionsAdmin(c.env, {
    projectId: projectId && Number.isInteger(projectId) && projectId > 0 ? projectId : null,
    status,
    pricingTag,
    day,
    q,
    format,
    limit: Number.isFinite(limitRaw) ? limitRaw : 500,
  });

  return new Response(out.body, {
    headers: { 'Content-Type': out.contentType },
  });
});

app.patch('/admin/submissions/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'Invalid submission id' }, 400);
  }
  const body = await readBoundedJson<{
    status?: string;
    proof_url?: string | null;
    submit_url?: string | null;
    pricing_tag?: string;
    reciprocal_note?: string | null;
    fail_reason?: string | null;
  }>(c.req.raw);
  const updated = await updateSubmissionAdmin(c.env, id, body);
  if (!updated) return c.json({ error: 'Submission not found' }, 404);
  return c.json({ ok: true, ...updated });
});

app.get('/admin/projects/:id/queue', async (c) => {
  const projectId = Number(c.req.param('id'));
  const project = await c.env.DB.prepare('SELECT * FROM projects WHERE id = ?')
    .bind(projectId)
    .first<{ id: number; name: string; domain: string; url: string }>();
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const claim = c.req.query('claim') === 'true';
  const minDr = Number(c.req.query('min_dr') ?? '0');
  const minCo = Number(c.req.query('min_co_occurrence') ?? '1');
  const limit = Math.min(Math.max(1, Number(c.req.query('limit') ?? '20')), 200);
  const nowIso = new Date().toISOString();

  const rows = await c.env.DB.prepare(
    `SELECT bd.id AS backlink_domain_id, bd.domain, bd.submit_url_hint, bd.sample_referring_url, bd.dr, bd.co_occurrence, bd.pricing_type, bd.pricing_note, bd.last_seen_at
     FROM backlink_domains bd
     LEFT JOIN submissions sub ON sub.backlink_domain_id = bd.id AND sub.project_id = ?
     WHERE bd.global_status = 'active'
       AND bd.pricing_type != 'paid'
       AND bd.domain != ?
       AND COALESCE(sub.status, 'todo') = 'todo'
       AND COALESCE(bd.dr, 0) >= ?
       AND bd.co_occurrence >= ?
     ORDER BY
       CASE WHEN bd.pricing_type IN ('free', 'reciprocal') THEN 0 ELSE 1 END ASC,
       bd.co_occurrence DESC,
       COALESCE(bd.dr, -1) DESC
     LIMIT ?`
  )
    .bind(projectId, project.domain, minDr, minCo, limit)
    .all<{
      backlink_domain_id: number;
      domain: string;
      submit_url_hint: string | null;
      sample_referring_url: string | null;
      dr: number | null;
      co_occurrence: number;
      pricing_type: string;
      pricing_note: string;
      last_seen_at: string;
    }>();

  const items = (rows.results ?? []).map((r) => ({
    backlink_domain_id: r.backlink_domain_id,
    domain: r.domain,
    entry_url: buildEntryUrl(r.domain, r.submit_url_hint),
    sample_referring_url: r.sample_referring_url,
    dr: r.dr,
    co_occurrence: r.co_occurrence,
    pricing_type: r.pricing_type || 'unknown',
    pricing_note: r.pricing_note || '',
    last_seen_at: r.last_seen_at,
  }));

  if (claim && items.length > 0) {
    const stmts = items.map((item) =>
      c.env.DB.prepare(
        `INSERT INTO submissions (project_id, backlink_domain_id, status, queued_at, updated_at)
         VALUES (?, ?, 'queued', ?, ?)
         ON CONFLICT(project_id, backlink_domain_id) DO UPDATE SET
           status = 'queued', queued_at = excluded.queued_at, updated_at = excluded.updated_at`
      ).bind(projectId, item.backlink_domain_id, nowIso, nowIso)
    );
    await c.env.DB.batch(stmts);
  }

  return c.json({ project, count: items.length, items });
});

app.post('/admin/submissions/report', async (c) => {
  const body = await readBoundedJson<{
    project_id: number;
    results: Array<{
      backlink_domain_id?: number;
      domain?: string;
      status: string;
      proof_url?: string | null;
      discovered_submit_url?: string | null;
      fail_reason?: string | null;
      mark_global_unsubmittable?: boolean;
    }>;
  }>(c.req.raw);
  if (Array.isArray(body.results) && body.results.length > 500) {
    return c.json({ error: 'results[] exceeds maximum length (500)' }, 400);
  }
  const nowIso = new Date().toISOString();
  const today = getShanghaiDateString();
  let updated = 0;

  for (const r of body.results ?? []) {
    let bdId = r.backlink_domain_id ?? null;
    if (!bdId && r.domain) {
      const norm = normalizeDomain(r.domain);
      if (norm) {
        const found = await c.env.DB.prepare('SELECT id FROM backlink_domains WHERE domain = ?')
          .bind(norm)
          .first<{ id: number }>();
        bdId = found?.id ?? null;
      }
    }
    if (!bdId) continue;

    const isSucc = r.status === 'submitted' || r.status === 'live';
    const validProof = r.proof_url ? validatePublicHttpUrl(r.proof_url)?.toString() ?? null : null;

    await c.env.DB.prepare(
      `INSERT INTO submissions (project_id, backlink_domain_id, status, submitted_at, submitted_day, proof_url, fail_reason, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(project_id, backlink_domain_id) DO UPDATE SET
         status = excluded.status,
         queued_at = NULL,
         leased_by = NULL,
         lease_until = NULL,
         submitted_at = COALESCE(excluded.submitted_at, submissions.submitted_at),
         submitted_day = COALESCE(excluded.submitted_day, submissions.submitted_day),
         proof_url = COALESCE(excluded.proof_url, submissions.proof_url),
         fail_reason = excluded.fail_reason,
         updated_at = excluded.updated_at`
    )
      .bind(
        body.project_id,
        bdId,
        r.status,
        isSucc ? nowIso : null,
        isSucc ? today : null,
        validProof,
        r.fail_reason ?? null,
        nowIso
      )
      .run();
    updated++;

    if (r.discovered_submit_url) {
      const validSubmitUrl = validatePublicHttpUrl(r.discovered_submit_url);
      if (validSubmitUrl) {
        await c.env.DB.prepare('UPDATE backlink_domains SET submit_url_hint = ? WHERE id = ?')
          .bind(validSubmitUrl.toString(), bdId)
          .run();
      }
    }
    if (r.mark_global_unsubmittable) {
      await c.env.DB.prepare("UPDATE backlink_domains SET global_status = 'unsubmittable' WHERE id = ?")
        .bind(bdId)
        .run();
    }
  }

  return c.json({ ok: true, updated });
});

export default {
  fetch: app.fetch,
  scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      (async () => {
        const cleaned = await cleanExistingBacklinkPool(env);
        const snowball = await probeAndSnowballDirectories(env, 5, { maxSubrequests: 16 });
        const dofollow = await checkDofollowBatch(env, 8, { maxSubrequests: 18 });
        console.log(
          JSON.stringify({
            event: 'scheduled_maintenance_done',
            cleaned,
            snowball,
            dofollow: {
              checked: dofollow.checked,
              dofollow: dofollow.dofollow,
              nofollow: dofollow.nofollow,
              unknown: dofollow.unknown,
              remaining_unchecked: dofollow.remaining_unchecked,
            },
          })
        );
      })().catch((err) => {
        console.error(
          JSON.stringify({
            event: 'scheduled_maintenance_error',
            error: err instanceof Error ? err.message : String(err),
          })
        );
      })
    );
  },
} satisfies ExportedHandler<Env>;
