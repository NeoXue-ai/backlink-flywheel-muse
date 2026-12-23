import { CoordinatorValidationError, type AuthenticatedWorker } from './coordinator.js';
import { buildEntryUrl, isSameOrSubdomain, normalizeDomain } from './domain.js';
import { MAX_URL_LENGTH, validatePublicHttpUrl } from './net.js';

export const DEFAULT_SUBMISSION_LEASE_MINUTES = 30;
export const MAX_ACTIVE_SUBMISSION_LEASES_PER_WORKER = 5;
export const MAX_CLAIM_BATCH_SIZE = 5;

export type ProjectStatus = 'active' | 'paused';
export type PricingModel = 'free' | 'freemium' | 'paid' | 'open_source';
export type PricingType = 'unknown' | 'free' | 'reciprocal' | 'paid';
export type SubmissionStatus =
  | 'todo'
  | 'leased'
  | 'submitted'
  | 'live'
  | 'needs_reciprocal'
  | 'skipped_paid'
  | 'unsubmittable'
  | 'failed'
  | 'skipped';
export type ReportableSubmissionStatus =
  | 'submitted'
  | 'live'
  | 'needs_reciprocal'
  | 'skipped_paid'
  | 'unsubmittable'
  | 'failed'
  | 'skipped';

const VALID_PROJECT_STATUSES = new Set<ProjectStatus>(['active', 'paused']);
const VALID_PRICING_MODELS = new Set<PricingModel>(['free', 'freemium', 'paid', 'open_source']);
export const VALID_PRICING_TYPES = new Set<PricingType>(['unknown', 'free', 'reciprocal', 'paid']);
export const VALID_REPORTABLE_STATUSES = new Set<ReportableSubmissionStatus>([
  'submitted',
  'live',
  'needs_reciprocal',
  'skipped_paid',
  'unsubmittable',
  'failed',
  'skipped',
]);
const VALID_ADMIN_PATCH_STATUSES = new Set<SubmissionStatus>([
  'todo',
  'submitted',
  'live',
  'needs_reciprocal',
  'skipped_paid',
  'unsubmittable',
  'failed',
  'skipped',
]);

const SHANGHAI_OFFSET_MS = 8 * 3_600_000;

export function getShanghaiDateString(baseMs = Date.now()): string {
  return new Date(baseMs + SHANGHAI_OFFSET_MS).toISOString().slice(0, 10);
}

export function getShanghaiDateOffsetString(daysDelta: number, baseMs = Date.now()): string {
  return getShanghaiDateString(baseMs + daysDelta * 86_400_000);
}

function addMinutesIso(baseIso: string, minutes: number): string {
  return new Date(Date.parse(baseIso) + minutes * 60_000).toISOString();
}

function isSuccessStatus(status: string): boolean {
  return status === 'submitted' || status === 'live';
}

function parseBoundedInt(value: unknown, field: string, min: number, max: number): number {
  const num = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof num !== 'number' || !Number.isInteger(num) || num < min || num > max) {
    throw new CoordinatorValidationError(`${field} 必须是 ${min} 到 ${max} 之间的整数`);
  }
  return num;
}

function parseOptionalText(value: unknown, field: string, maxLen: number): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new CoordinatorValidationError(`${field} 必须是字符串`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLen) {
    throw new CoordinatorValidationError(`${field} 长度不能超过 ${maxLen} 字符`);
  }
  return trimmed;
}

function parseOptionalPublicUrl(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new CoordinatorValidationError(`${field} 必须是合法的公共 http(s) URL`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_URL_LENGTH) {
    throw new CoordinatorValidationError(`${field} 长度超过上限（最多 ${MAX_URL_LENGTH} 字符）`);
  }
  const parsed = validatePublicHttpUrl(trimmed);
  if (!parsed) {
    throw new CoordinatorValidationError(`${field} 必须是合法的公共 http(s) URL`);
  }
  return parsed.toString();
}

export interface ProjectRow {
  id: number;
  name: string;
  domain: string;
  url: string;
  status: ProjectStatus;
  daily_target: number;
  min_dr: number;
  min_co_occurrence: number;
  tagline: string;
  description: string;
  contact_email: string;
  categories: string;
  logo_url: string;
  screenshot_url: string;
  pricing_model: PricingModel;
  extra_notes: string;
  created_at: string;
  updated_at: string | null;
}

export interface ProjectInput {
  name?: string;
  domain?: string;
  url?: string;
  status?: string;
  daily_target?: number;
  min_dr?: number;
  min_co_occurrence?: number;
  tagline?: string;
  description?: string;
  contact_email?: string;
  categories?: string;
  logo_url?: string;
  screenshot_url?: string;
  pricing_model?: string;
  extra_notes?: string;
}

export interface ProjectWithStats extends ProjectRow {
  today_succeeded: number;
  today_remaining: number;
  active_leases: number;
  total_succeeded: number;
  needs_reciprocal_count: number;
  failed_count: number;
  skipped_paid_count: number;
}

export async function createProject(env: Env, input: ProjectInput): Promise<ProjectRow> {
  const name = parseOptionalText(input.name, 'name', 120);
  if (!name) {
    throw new CoordinatorValidationError('name 不能为空');
  }

  let url = '';
  let domain: string | null = null;
  if (input.url !== undefined && String(input.url).trim() !== '') {
    const rawUrl = String(input.url).trim();
    const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const valid = validatePublicHttpUrl(candidate);
    if (!valid) {
      throw new CoordinatorValidationError('url 必须是合法的公共 http(s) URL');
    }
    url = valid.toString();
    domain = normalizeDomain(input.domain?.trim() || url);
  } else if (input.domain !== undefined && String(input.domain).trim() !== '') {
    domain = normalizeDomain(String(input.domain).trim());
    if (domain) url = `https://${domain}/`;
  }

  if (!domain || !url) {
    throw new CoordinatorValidationError('需要提供合法的网站 URL 或域名');
  }

  const status: ProjectStatus =
    input.status === undefined
      ? 'active'
      : VALID_PROJECT_STATUSES.has(input.status as ProjectStatus)
        ? (input.status as ProjectStatus)
        : (() => {
            throw new CoordinatorValidationError('status 必须是 active 或 paused');
          })();

  const pricingModel: PricingModel =
    input.pricing_model === undefined || input.pricing_model === ''
      ? 'freemium'
      : VALID_PRICING_MODELS.has(input.pricing_model as PricingModel)
        ? (input.pricing_model as PricingModel)
        : (() => {
            throw new CoordinatorValidationError('pricing_model 必须是 free、freemium、paid 或 open_source');
          })();

  const dailyTarget =
    input.daily_target === undefined ? 5 : parseBoundedInt(input.daily_target, 'daily_target', 0, 50);
  const minDr = input.min_dr === undefined ? 10 : parseBoundedInt(input.min_dr, 'min_dr', 0, 100);
  const minCo =
    input.min_co_occurrence === undefined
      ? 1
      : parseBoundedInt(input.min_co_occurrence, 'min_co_occurrence', 1, 1000);

  const tagline = parseOptionalText(input.tagline, 'tagline', 200);
  const description = parseOptionalText(input.description, 'description', 2000);
  const contactEmail = parseOptionalText(input.contact_email, 'contact_email', 200);
  const categories = parseOptionalText(input.categories, 'categories', 300);
  const logoUrl = parseOptionalPublicUrl(input.logo_url, 'logo_url') ?? '';
  const screenshotUrl = parseOptionalPublicUrl(input.screenshot_url, 'screenshot_url') ?? '';
  const extraNotes = parseOptionalText(input.extra_notes, 'extra_notes', 2000);
  const nowIso = new Date().toISOString();

  const existing = await env.DB.prepare('SELECT id FROM projects WHERE domain = ?').bind(domain).first<{ id: number }>();
  if (existing) {
    throw new CoordinatorValidationError(`域名 ${domain} 已存在于我的网站列表中，请直接编辑`);
  }

  const ins = await env.DB.prepare(
    `INSERT INTO projects (
       name, domain, url, status, daily_target, min_dr, min_co_occurrence,
       tagline, description, contact_email, categories, logo_url, screenshot_url,
       pricing_model, extra_notes, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      name,
      domain,
      url,
      status,
      dailyTarget,
      minDr,
      minCo,
      tagline,
      description,
      contactEmail,
      categories,
      logoUrl,
      screenshotUrl,
      pricingModel,
      extraNotes,
      nowIso,
      nowIso
    )
    .run();

  const id = Number(ins.meta?.last_row_id);
  const created = await env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first<ProjectRow>();
  if (!created) {
    throw new Error('Failed to load newly created project');
  }
  return created;
}

export async function updateProject(env: Env, id: number, input: ProjectInput): Promise<ProjectRow | null> {
  const existing = await env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first<ProjectRow>();
  if (!existing) return null;

  const name = input.name !== undefined ? parseOptionalText(input.name, 'name', 120) : existing.name;
  if (!name) throw new CoordinatorValidationError('name 不能为空');

  let url = existing.url;
  let domain = existing.domain;
  if (input.url !== undefined && String(input.url).trim() !== '') {
    const rawUrl = String(input.url).trim();
    const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const valid = validatePublicHttpUrl(candidate);
    if (!valid) throw new CoordinatorValidationError('url 必须是合法的公共 http(s) URL');
    url = valid.toString();
    const parsedDomain = normalizeDomain(input.domain?.trim() || url);
    if (!parsedDomain) throw new CoordinatorValidationError('domain 不合法');
    domain = parsedDomain;
  } else if (input.domain !== undefined && String(input.domain).trim() !== '') {
    const parsedDomain = normalizeDomain(String(input.domain).trim());
    if (!parsedDomain) throw new CoordinatorValidationError('domain 不合法');
    domain = parsedDomain;
  }

  if (domain !== existing.domain) {
    const conflict = await env.DB.prepare('SELECT id FROM projects WHERE domain = ? AND id != ?')
      .bind(domain, id)
      .first<{ id: number }>();
    if (conflict) {
      throw new CoordinatorValidationError(`域名 ${domain} 已被其他网站使用`);
    }
  }

  let status: ProjectStatus = existing.status;
  if (input.status !== undefined) {
    if (!VALID_PROJECT_STATUSES.has(input.status as ProjectStatus)) {
      throw new CoordinatorValidationError('status 必须是 active 或 paused');
    }
    status = input.status as ProjectStatus;
  }

  let pricingModel: PricingModel = existing.pricing_model;
  if (input.pricing_model !== undefined) {
    if (!VALID_PRICING_MODELS.has(input.pricing_model as PricingModel)) {
      throw new CoordinatorValidationError('pricing_model 必须是 free、freemium、paid 或 open_source');
    }
    pricingModel = input.pricing_model as PricingModel;
  }

  const dailyTarget =
    input.daily_target !== undefined
      ? parseBoundedInt(input.daily_target, 'daily_target', 0, 50)
      : existing.daily_target;
  const minDr =
    input.min_dr !== undefined ? parseBoundedInt(input.min_dr, 'min_dr', 0, 100) : existing.min_dr;
  const minCo =
    input.min_co_occurrence !== undefined
      ? parseBoundedInt(input.min_co_occurrence, 'min_co_occurrence', 1, 1000)
      : existing.min_co_occurrence;

  const tagline =
    input.tagline !== undefined ? parseOptionalText(input.tagline, 'tagline', 200) : existing.tagline;
  const description =
    input.description !== undefined
      ? parseOptionalText(input.description, 'description', 2000)
      : existing.description;
  const contactEmail =
    input.contact_email !== undefined
      ? parseOptionalText(input.contact_email, 'contact_email', 200)
      : existing.contact_email;
  const categories =
    input.categories !== undefined ? parseOptionalText(input.categories, 'categories', 300) : existing.categories;
  const logoUrl =
    input.logo_url !== undefined ? (parseOptionalPublicUrl(input.logo_url, 'logo_url') ?? '') : existing.logo_url;
  const screenshotUrl =
    input.screenshot_url !== undefined
      ? (parseOptionalPublicUrl(input.screenshot_url, 'screenshot_url') ?? '')
      : existing.screenshot_url;
  const extraNotes =
    input.extra_notes !== undefined
      ? parseOptionalText(input.extra_notes, 'extra_notes', 2000)
      : existing.extra_notes;
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `UPDATE projects
     SET name = ?, domain = ?, url = ?, status = ?, daily_target = ?, min_dr = ?, min_co_occurrence = ?,
         tagline = ?, description = ?, contact_email = ?, categories = ?, logo_url = ?, screenshot_url = ?,
         pricing_model = ?, extra_notes = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(
      name,
      domain,
      url,
      status,
      dailyTarget,
      minDr,
      minCo,
      tagline,
      description,
      contactEmail,
      categories,
      logoUrl,
      screenshotUrl,
      pricingModel,
      extraNotes,
      nowIso,
      id
    )
    .run();

  return await env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first<ProjectRow>();
}

export async function deleteProject(env: Env, id: number): Promise<boolean> {
  const res = await env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function listProjectsWithStats(env: Env): Promise<{ today: string; items: ProjectWithStats[] }> {
  const nowIso = new Date().toISOString();
  const today = getShanghaiDateString();

  const [projectsRes, statsRes] = await Promise.all([
    env.DB.prepare('SELECT * FROM projects ORDER BY status ASC, id DESC').all<ProjectRow>(),
    env.DB.prepare(
      `SELECT
         project_id,
         COALESCE(SUM(CASE WHEN status IN ('submitted', 'live') AND submitted_day = ? THEN 1 ELSE 0 END), 0) AS today_succeeded,
         COALESCE(SUM(CASE WHEN status = 'leased' AND lease_until > ? THEN 1 ELSE 0 END), 0) AS active_leases,
         COALESCE(SUM(CASE WHEN status IN ('submitted', 'live') THEN 1 ELSE 0 END), 0) AS total_succeeded,
         COALESCE(SUM(CASE WHEN status = 'needs_reciprocal' THEN 1 ELSE 0 END), 0) AS needs_reciprocal_count,
         COALESCE(SUM(CASE WHEN status IN ('failed', 'unsubmittable') THEN 1 ELSE 0 END), 0) AS failed_count,
         COALESCE(SUM(CASE WHEN status = 'skipped_paid' THEN 1 ELSE 0 END), 0) AS skipped_paid_count
       FROM submissions
       GROUP BY project_id`
    )
      .bind(today, nowIso)
      .all<{
        project_id: number;
        today_succeeded: number;
        active_leases: number;
        total_succeeded: number;
        needs_reciprocal_count: number;
        failed_count: number;
        skipped_paid_count: number;
      }>(),
  ]);

  const statMap = new Map<
    number,
    {
      today_succeeded: number;
      active_leases: number;
      total_succeeded: number;
      needs_reciprocal_count: number;
      failed_count: number;
      skipped_paid_count: number;
    }
  >();
  for (const s of statsRes.results ?? []) {
    statMap.set(s.project_id, {
      today_succeeded: Number(s.today_succeeded ?? 0),
      active_leases: Number(s.active_leases ?? 0),
      total_succeeded: Number(s.total_succeeded ?? 0),
      needs_reciprocal_count: Number(s.needs_reciprocal_count ?? 0),
      failed_count: Number(s.failed_count ?? 0),
      skipped_paid_count: Number(s.skipped_paid_count ?? 0),
    });
  }

  const items: ProjectWithStats[] = (projectsRes.results ?? []).map((p) => {
    const st = statMap.get(p.id) ?? {
      today_succeeded: 0,
      active_leases: 0,
      total_succeeded: 0,
      needs_reciprocal_count: 0,
      failed_count: 0,
      skipped_paid_count: 0,
    };
    return {
      ...p,
      ...st,
      today_remaining: Math.max(0, Number(p.daily_target ?? 0) - st.today_succeeded),
    };
  });

  return { today, items };
}

export async function listProjectsForSubmitter(env: Env) {
  const { today, items } = await listProjectsWithStats(env);
  const active = items.filter((p) => p.status === 'active');
  return {
    today,
    projects: active.map((p) => ({
      project_id: p.id,
      name: p.name,
      domain: p.domain,
      url: p.url,
      daily_target: p.daily_target,
      today_succeeded: p.today_succeeded,
      today_remaining: p.today_remaining,
      active_leases: p.active_leases,
      total_succeeded: p.total_succeeded,
    })),
  };
}

export interface SubmissionTargetItem {
  backlink_domain_id: number;
  domain: string;
  open_url: string;
  sample_referring_url: string | null;
  dr: number | null;
  co_occurrence: number;
  known_pricing_type: PricingType;
  known_pricing_note: string;
  lease_expires_at: string;
}

export type ClaimSubmissionTasksResult =
  | {
      task_type: 'submit_backlinks';
      today: string;
      project: {
        project_id: number;
        name: string;
        domain: string;
        url: string;
        tagline: string;
        description: string;
        contact_email: string;
        categories: string;
        logo_url: string;
        screenshot_url: string;
        pricing_model: PricingModel;
        extra_notes: string;
        daily_target: number;
        today_succeeded: number;
        today_remaining: number;
      };
      targets: SubmissionTargetItem[];
      lease_expires_at: string;
    }
  | {
      task_type: 'idle';
      today: string;
      reason: 'no_active_projects' | 'daily_targets_met' | 'all_slots_in_progress' | 'no_candidates';
    };

async function fetchWorkerActiveTargetsForProject(
  env: Env,
  workerName: string,
  projectId: number,
  nowIso: string
): Promise<SubmissionTargetItem[]> {
  const res = await env.DB.prepare(
    `SELECT sub.backlink_domain_id, sub.lease_until,
            bd.domain, bd.submit_url_hint, bd.sample_referring_url, bd.dr, bd.co_occurrence,
            bd.pricing_type, bd.pricing_note
     FROM submissions sub
     JOIN backlink_domains bd ON bd.id = sub.backlink_domain_id
     WHERE sub.project_id = ?
       AND sub.status = 'leased'
       AND sub.leased_by = ?
       AND sub.lease_until > ?
     ORDER BY sub.id ASC
     LIMIT 10`
  )
    .bind(projectId, workerName, nowIso)
    .all<{
      backlink_domain_id: number;
      lease_until: string;
      domain: string;
      submit_url_hint: string | null;
      sample_referring_url: string | null;
      dr: number | null;
      co_occurrence: number;
      pricing_type: string | null;
      pricing_note: string | null;
    }>();

  return (res.results ?? []).map((r) => ({
    backlink_domain_id: r.backlink_domain_id,
    domain: r.domain,
    open_url: buildEntryUrl(r.domain, r.submit_url_hint),
    sample_referring_url: r.sample_referring_url,
    dr: r.dr,
    co_occurrence: r.co_occurrence,
    known_pricing_type: (VALID_PRICING_TYPES.has(r.pricing_type as PricingType)
      ? r.pricing_type
      : 'unknown') as PricingType,
    known_pricing_note: r.pricing_note ?? '',
    lease_expires_at: r.lease_until,
  }));
}

export async function claimSubmissionTasks(
  env: Env,
  worker: AuthenticatedWorker,
  options?: { projectDomain?: string; projectId?: number; batchSize?: number }
): Promise<ClaimSubmissionTasksResult> {
  const nowIso = new Date().toISOString();
  const today = getShanghaiDateString();
  const leaseMinutes = Math.max(
    5,
    Number(env.DEFAULT_SUBMISSION_LEASE_MINUTES || DEFAULT_SUBMISSION_LEASE_MINUTES)
  );
  const leaseUntil = addMinutesIso(nowIso, leaseMinutes);
  const batchSize = Math.min(Math.max(1, Math.floor(options?.batchSize ?? 3)), MAX_CLAIM_BATCH_SIZE);

  let filterDomain: string | null = null;
  if (options?.projectDomain !== undefined && options.projectDomain.trim() !== '') {
    filterDomain = normalizeDomain(options.projectDomain.trim());
    if (!filterDomain) {
      throw new CoordinatorValidationError('project_domain 不合法');
    }
  }
  let filterProjectId: number | null = null;
  if (options?.projectId !== undefined) {
    if (!Number.isInteger(options.projectId) || options.projectId <= 0) {
      throw new CoordinatorValidationError('project_id 必须是正整数');
    }
    filterProjectId = options.projectId;
  }

  let projectSql = "SELECT * FROM projects WHERE status = 'active' AND daily_target > 0";
  const projectBinds: unknown[] = [];
  if (filterProjectId !== null) {
    projectSql += ' AND id = ?';
    projectBinds.push(filterProjectId);
  }
  if (filterDomain !== null) {
    projectSql += ' AND domain = ?';
    projectBinds.push(filterDomain);
  }
  projectSql += ' ORDER BY id ASC';

  const [projectsRes, countsRes, totalWorkerLeasesRow] = await Promise.all([
    env.DB.prepare(projectSql).bind(...projectBinds).all<ProjectRow>(),
    env.DB.prepare(
      `SELECT
         project_id,
         COALESCE(SUM(CASE WHEN status IN ('submitted', 'live') AND submitted_day = ? THEN 1 ELSE 0 END), 0) AS today_succeeded,
         COALESCE(SUM(CASE WHEN status = 'leased' AND lease_until > ? AND leased_by = ? THEN 1 ELSE 0 END), 0) AS worker_leases,
         COALESCE(SUM(CASE WHEN status = 'leased' AND lease_until > ? AND leased_by != ? THEN 1 ELSE 0 END), 0) AS other_leases
       FROM submissions
       GROUP BY project_id`
    )
      .bind(today, nowIso, worker.name, nowIso, worker.name)
      .all<{
        project_id: number;
        today_succeeded: number;
        worker_leases: number;
        other_leases: number;
      }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS c FROM submissions
       WHERE status = 'leased' AND leased_by = ? AND lease_until > ?`
    )
      .bind(worker.name, nowIso)
      .first<{ c: number }>(),
  ]);

  const activeProjects = projectsRes.results ?? [];
  if (activeProjects.length === 0) {
    return { task_type: 'idle', today, reason: 'no_active_projects' };
  }

  const countsMap = new Map<
    number,
    { today_succeeded: number; worker_leases: number; other_leases: number }
  >();
  for (const r of countsRes.results ?? []) {
    countsMap.set(r.project_id, {
      today_succeeded: Number(r.today_succeeded ?? 0),
      worker_leases: Number(r.worker_leases ?? 0),
      other_leases: Number(r.other_leases ?? 0),
    });
  }

  const totalWorkerActiveLeases = Number(totalWorkerLeasesRow?.c ?? 0);

  // Order: projects where this worker already holds active leases first, then lowest today_succeeded
  const orderedProjects = activeProjects.slice().sort((a, b) => {
    const ca = countsMap.get(a.id) ?? { today_succeeded: 0, worker_leases: 0, other_leases: 0 };
    const cb = countsMap.get(b.id) ?? { today_succeeded: 0, worker_leases: 0, other_leases: 0 };
    const aHas = ca.worker_leases > 0 ? 0 : 1;
    const bHas = cb.worker_leases > 0 ? 0 : 1;
    if (aHas !== bHas) return aHas - bHas;
    if (ca.today_succeeded !== cb.today_succeeded) return ca.today_succeeded - cb.today_succeeded;
    return a.id - b.id;
  });

  let sawUnderQuota = false;
  let sawBlockedByOtherLeases = false;
  let sawNoCandidates = false;

  for (const project of orderedProjects) {
    const counts = countsMap.get(project.id) ?? {
      today_succeeded: 0,
      worker_leases: 0,
      other_leases: 0,
    };
    const existingTargets =
      counts.worker_leases > 0
        ? await fetchWorkerActiveTargetsForProject(env, worker.name, project.id, nowIso)
        : [];
    const todayRemaining = Math.max(0, project.daily_target - counts.today_succeeded);

    if (todayRemaining === 0 && existingTargets.length === 0) {
      continue;
    }
    sawUnderQuota = true;

    const projectSlotsLeft = Math.max(
      0,
      project.daily_target - counts.today_succeeded - counts.other_leases - existingTargets.length
    );
    const workerSlotsLeft = Math.max(0, MAX_ACTIVE_SUBMISSION_LEASES_PER_WORKER - totalWorkerActiveLeases);
    const wantMore = Math.max(0, batchSize - existingTargets.length);
    const toClaim = Math.min(wantMore, projectSlotsLeft, workerSlotsLeft);

    const newlyClaimed: SubmissionTargetItem[] = [];
    if (toClaim > 0) {
      const candidatesRes = await env.DB.prepare(
        `SELECT bd.id AS backlink_domain_id, bd.domain, bd.submit_url_hint, bd.sample_referring_url,
                bd.dr, bd.co_occurrence, bd.pricing_type, bd.pricing_note,
                sub.id AS sub_id
         FROM backlink_domains bd
         LEFT JOIN submissions sub
           ON sub.backlink_domain_id = bd.id AND sub.project_id = ?
         WHERE bd.global_status = 'active'
           AND bd.pricing_type != 'paid'
           AND COALESCE(bd.dr, 0) >= ?
           AND bd.co_occurrence >= ?
           AND bd.domain != ?
           AND (
             sub.id IS NULL
             OR sub.status = 'todo'
             OR (sub.status = 'leased' AND sub.lease_until <= ?)
           )
         ORDER BY
           CASE WHEN bd.pricing_type IN ('free', 'reciprocal') THEN 0 ELSE 1 END ASC,
           CASE WHEN bd.submit_url_hint IS NOT NULL AND bd.submit_url_hint != '' THEN 0 ELSE 1 END ASC,
           bd.co_occurrence DESC,
           COALESCE(bd.dr, -1) DESC,
           bd.id ASC
         LIMIT ?`
      )
        .bind(project.id, project.min_dr, project.min_co_occurrence, project.domain, nowIso, toClaim * 3)
        .all<{
          backlink_domain_id: number;
          domain: string;
          submit_url_hint: string | null;
          sample_referring_url: string | null;
          dr: number | null;
          co_occurrence: number;
          pricing_type: string | null;
          pricing_note: string | null;
          sub_id: number | null;
        }>();

      const candidates = candidatesRes.results ?? [];
      if (candidates.length === 0) {
        sawNoCandidates = true;
      }

      for (const cand of candidates) {
        if (newlyClaimed.length >= toClaim) break;
        let won = false;
        if (cand.sub_id === null) {
          // Single-statement atomic quota guard: prevents concurrent microsecond races from overshooting daily_target
          const ins = await env.DB.prepare(
            `INSERT OR IGNORE INTO submissions
               (project_id, backlink_domain_id, status, leased_by, lease_until, queued_at, updated_at)
             SELECT ?, ?, 'leased', ?, ?, ?, ?
             WHERE (
               SELECT COUNT(*)
               FROM submissions
               WHERE project_id = ?
                 AND (
                   (status IN ('submitted', 'live') AND submitted_day = ?)
                   OR (status = 'leased' AND lease_until > ?)
                 )
             ) < ?`
          )
            .bind(
              project.id,
              cand.backlink_domain_id,
              worker.name,
              leaseUntil,
              nowIso,
              nowIso,
              project.id,
              today,
              nowIso,
              project.daily_target
            )
            .run();
          won = (ins.meta?.changes ?? 0) === 1;
        } else {
          const upd = await env.DB.prepare(
            `UPDATE submissions
             SET status = 'leased', leased_by = ?, lease_until = ?, queued_at = ?, updated_at = ?
             WHERE project_id = ? AND backlink_domain_id = ?
               AND (status = 'todo' OR (status = 'leased' AND lease_until <= ?))
               AND (
                 SELECT COUNT(*)
                 FROM submissions
                 WHERE project_id = ?
                   AND (
                     (status IN ('submitted', 'live') AND submitted_day = ?)
                     OR (status = 'leased' AND lease_until > ?)
                   )
               ) < ?`
          )
            .bind(
              worker.name,
              leaseUntil,
              nowIso,
              nowIso,
              project.id,
              cand.backlink_domain_id,
              nowIso,
              project.id,
              today,
              nowIso,
              project.daily_target
            )
            .run();
          won = (upd.meta?.changes ?? 0) === 1;
        }

        if (won) {
          newlyClaimed.push({
            backlink_domain_id: cand.backlink_domain_id,
            domain: cand.domain,
            open_url: buildEntryUrl(cand.domain, cand.submit_url_hint),
            sample_referring_url: cand.sample_referring_url,
            dr: cand.dr,
            co_occurrence: cand.co_occurrence,
            known_pricing_type: (VALID_PRICING_TYPES.has(cand.pricing_type as PricingType)
              ? cand.pricing_type
              : 'unknown') as PricingType,
            known_pricing_note: cand.pricing_note ?? '',
            lease_expires_at: leaseUntil,
          });
        }
      }
    } else if (existingTargets.length === 0) {
      sawBlockedByOtherLeases = true;
    }

    const targets = [...existingTargets, ...newlyClaimed];
    if (targets.length > 0) {
      console.log(
        JSON.stringify({
          event: 'submission_tasks_claimed',
          worker: worker.name,
          project_id: project.id,
          project_domain: project.domain,
          existing_count: existingTargets.length,
          new_count: newlyClaimed.length,
          domains: targets.map((t) => t.domain),
        })
      );

      return {
        task_type: 'submit_backlinks',
        today,
        project: {
          project_id: project.id,
          name: project.name,
          domain: project.domain,
          url: project.url,
          tagline: project.tagline,
          description: project.description,
          contact_email: project.contact_email,
          categories: project.categories,
          logo_url: project.logo_url,
          screenshot_url: project.screenshot_url,
          pricing_model: project.pricing_model,
          extra_notes: project.extra_notes,
          daily_target: project.daily_target,
          today_succeeded: counts.today_succeeded,
          today_remaining: todayRemaining,
        },
        targets,
        lease_expires_at: targets[targets.length - 1].lease_expires_at,
      };
    }
  }

  const reason = !sawUnderQuota
    ? 'daily_targets_met'
    : sawNoCandidates && !sawBlockedByOtherLeases
      ? 'no_candidates'
      : 'all_slots_in_progress';

  return { task_type: 'idle', today, reason };
}

export interface ReportSubmissionInput {
  project_id: number;
  backlink_domain_id: number;
  status: ReportableSubmissionStatus;
  pricing_tag?: string;
  pricing_note?: string;
  submit_url?: string;
  proof_url?: string;
  reciprocal_note?: string;
  fail_reason?: string;
}

export async function reportSubmission(
  env: Env,
  worker: AuthenticatedWorker,
  input: ReportSubmissionInput
) {
  if (!Number.isInteger(input.project_id) || input.project_id <= 0) {
    throw new CoordinatorValidationError('project_id 必须是正整数');
  }
  if (!Number.isInteger(input.backlink_domain_id) || input.backlink_domain_id <= 0) {
    throw new CoordinatorValidationError('backlink_domain_id 必须是正整数');
  }
  if (!VALID_REPORTABLE_STATUSES.has(input.status)) {
    throw new CoordinatorValidationError(
      'status 必须是 submitted、live、needs_reciprocal、skipped_paid、unsubmittable、failed 或 skipped'
    );
  }

  let pricingTag: PricingType = 'unknown';
  if (input.status === 'skipped_paid') {
    pricingTag = 'paid';
  } else if (input.status === 'needs_reciprocal') {
    pricingTag = 'reciprocal';
  } else if (input.pricing_tag !== undefined && input.pricing_tag !== '') {
    if (!VALID_PRICING_TYPES.has(input.pricing_tag as PricingType)) {
      throw new CoordinatorValidationError('pricing_tag 必须是 unknown、free、reciprocal 或 paid');
    }
    pricingTag = input.pricing_tag as PricingType;
  }

  const submitUrl = parseOptionalPublicUrl(input.submit_url, 'submit_url');
  const proofUrl = parseOptionalPublicUrl(input.proof_url, 'proof_url');
  const pricingNote = parseOptionalText(input.pricing_note, 'pricing_note', 300);
  const reciprocalNote = parseOptionalText(input.reciprocal_note, 'reciprocal_note', 500);
  const failReason = parseOptionalText(input.fail_reason, 'fail_reason', 300);

  const nowIso = new Date().toISOString();
  const today = getShanghaiDateString();
  const succeeded = isSuccessStatus(input.status) ? 1 : 0;

  const upd = await env.DB.prepare(
    `UPDATE submissions
     SET status = ?,
         leased_by = NULL,
         lease_until = NULL,
         queued_at = NULL,
         submitted_by = ?,
         submitted_at = CASE WHEN ? = 1 THEN ? ELSE submitted_at END,
         submitted_day = CASE WHEN ? = 1 THEN ? ELSE NULL END,
         submit_url = COALESCE(?, submit_url),
         proof_url = COALESCE(?, proof_url),
         pricing_tag = ?,
         reciprocal_note = COALESCE(?, reciprocal_note),
         fail_reason = ?,
         updated_at = ?
     WHERE project_id = ?
       AND backlink_domain_id = ?
       AND status = 'leased'
       AND leased_by = ?
       AND lease_until > ?`
  )
    .bind(
      input.status,
      worker.name,
      succeeded,
      nowIso,
      succeeded,
      today,
      submitUrl,
      proofUrl,
      pricingTag,
      reciprocalNote || null,
      failReason || null,
      nowIso,
      input.project_id,
      input.backlink_domain_id,
      worker.name,
      nowIso
    )
    .run();

  if ((upd.meta?.changes ?? 0) !== 1) {
    throw new CoordinatorValidationError('该发链任务当前未分配给你或租约已过期，无权提交此结果');
  }

  await env.DB.prepare(
    `UPDATE workers
     SET submissions_attempted = submissions_attempted + 1,
         submissions_completed = submissions_completed + ?,
         last_seen_at = ?
     WHERE id = ?`
  )
    .bind(succeeded, nowIso, worker.id)
    .run();

  // Global backlink_domains enrichment (same-domain submit_url_hint, pricing_type/note, unsubmittable)
  const bd = await env.DB.prepare(
    'SELECT id, domain, submit_url_hint, pricing_type, pricing_note, global_status, notes FROM backlink_domains WHERE id = ?'
  )
    .bind(input.backlink_domain_id)
    .first<{
      id: number;
      domain: string;
      submit_url_hint: string | null;
      pricing_type: string;
      pricing_note: string;
      global_status: string;
      notes: string;
    }>();

  if (bd) {
    let nextSubmitHint = bd.submit_url_hint;
    if (submitUrl) {
      const submitHostDomain = normalizeDomain(submitUrl);
      if (submitHostDomain && isSameOrSubdomain(submitHostDomain, bd.domain)) {
        nextSubmitHint = submitUrl;
      }
    }

    let nextPricingType = bd.pricing_type || 'unknown';
    let nextPricingNote = bd.pricing_note || '';
    if (pricingTag === 'paid') {
      nextPricingType = 'paid';
      const note = pricingNote || failReason;
      if (note) nextPricingNote = note.slice(0, 300);
    } else if (pricingTag === 'reciprocal') {
      nextPricingType = 'reciprocal';
      const note = pricingNote || reciprocalNote;
      if (note) nextPricingNote = note.slice(0, 300);
    } else if (pricingTag === 'free' && succeeded === 1 && nextPricingType !== 'paid') {
      nextPricingType = 'free';
      if (pricingNote) nextPricingNote = pricingNote.slice(0, 300);
    }

    let nextGlobalStatus = bd.global_status;
    let nextNotes = bd.notes;
    if (input.status === 'unsubmittable' && bd.notes !== 'manual_keep') {
      nextGlobalStatus = 'unsubmittable';
      nextNotes = 'submitter:unsubmittable';
    }

    if (
      nextSubmitHint !== bd.submit_url_hint ||
      nextPricingType !== bd.pricing_type ||
      nextPricingNote !== bd.pricing_note ||
      nextGlobalStatus !== bd.global_status ||
      nextNotes !== bd.notes
    ) {
      await env.DB.prepare(
        `UPDATE backlink_domains
         SET submit_url_hint = ?, pricing_type = ?, pricing_note = ?, global_status = ?, notes = ?
         WHERE id = ?`
      )
        .bind(nextSubmitHint, nextPricingType, nextPricingNote, nextGlobalStatus, nextNotes, bd.id)
        .run();
    }
  }

  const [projectRow, todayCountRow, remainingTargets] = await Promise.all([
    env.DB.prepare('SELECT id, daily_target FROM projects WHERE id = ?')
      .bind(input.project_id)
      .first<{ id: number; daily_target: number }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS c FROM submissions
       WHERE project_id = ? AND status IN ('submitted', 'live') AND submitted_day = ?`
    )
      .bind(input.project_id, today)
      .first<{ c: number }>(),
    fetchWorkerActiveTargetsForProject(env, worker.name, input.project_id, nowIso),
  ]);

  const dailyTarget = Number(projectRow?.daily_target ?? 5);
  const todaySucceeded = Number(todayCountRow?.c ?? 0);

  console.log(
    JSON.stringify({
      event: 'submission_reported',
      worker: worker.name,
      project_id: input.project_id,
      backlink_domain_id: input.backlink_domain_id,
      domain: bd?.domain ?? null,
      status: input.status,
      pricing_tag: pricingTag,
      today_succeeded: todaySucceeded,
      daily_target: dailyTarget,
    })
  );

  return {
    ok: true,
    today,
    project_id: input.project_id,
    backlink_domain_id: input.backlink_domain_id,
    domain: bd?.domain ?? null,
    status: input.status,
    pricing_tag: pricingTag,
    today_succeeded: todaySucceeded,
    daily_target: dailyTarget,
    today_remaining: Math.max(0, dailyTarget - todaySucceeded),
    remaining_targets: remainingTargets,
  };
}

export async function getWorkerActiveSubmissions(env: Env, workerName: string, nowIso: string) {
  const res = await env.DB.prepare(
    `SELECT sub.project_id, sub.backlink_domain_id, sub.lease_until,
            p.name AS project_name, p.domain AS project_domain,
            bd.domain AS backlink_domain, bd.submit_url_hint
     FROM submissions sub
     JOIN projects p ON p.id = sub.project_id
     JOIN backlink_domains bd ON bd.id = sub.backlink_domain_id
     WHERE sub.status = 'leased'
       AND sub.leased_by = ?
       AND sub.lease_until > ?
     ORDER BY sub.id ASC
     LIMIT 10`
  )
    .bind(workerName, nowIso)
    .all<{
      project_id: number;
      backlink_domain_id: number;
      lease_until: string;
      project_name: string;
      project_domain: string;
      backlink_domain: string;
      submit_url_hint: string | null;
    }>();

  return (res.results ?? []).map((r) => ({
    project_id: r.project_id,
    project_name: r.project_name,
    project_domain: r.project_domain,
    backlink_domain_id: r.backlink_domain_id,
    backlink_domain: r.backlink_domain,
    open_url: buildEntryUrl(r.backlink_domain, r.submit_url_hint),
    lease_until: r.lease_until,
  }));
}

export async function listSubmissionsAdmin(
  env: Env,
  options: {
    projectId?: number | null;
    status?: string;
    pricingTag?: string;
    day?: 'today' | '7d' | 'all';
    q?: string;
    format?: 'json' | 'csv';
    limit?: number;
  }
) {
  const today = getShanghaiDateString();
  const sevenDaysAgo = getShanghaiDateOffsetString(-6);
  const nowIso = new Date().toISOString();
  const limit = Math.min(Math.max(1, options.limit ?? 500), 2000);

  const where: string[] = [];
  const binds: unknown[] = [];

  if (options.projectId && Number.isInteger(options.projectId) && options.projectId > 0) {
    where.push('sub.project_id = ?');
    binds.push(options.projectId);
  }

  const st = (options.status ?? 'all').toLowerCase();
  if (st === 'success') {
    where.push("sub.status IN ('submitted', 'live')");
  } else if (st === 'issues') {
    where.push("sub.status IN ('failed', 'unsubmittable', 'skipped')");
  } else if (st === 'leased') {
    where.push("sub.status = 'leased' AND sub.lease_until > ?");
    binds.push(nowIso);
  } else if (st && st !== 'all') {
    where.push('sub.status = ?');
    binds.push(st);
  }

  const pt = (options.pricingTag ?? 'all').toLowerCase();
  if (pt && pt !== 'all' && VALID_PRICING_TYPES.has(pt as PricingType)) {
    where.push('sub.pricing_tag = ?');
    binds.push(pt);
  }

  const day = options.day ?? 'all';
  if (day === 'today') {
    // Match today's submitted_day OR non-success attempts updated on today's Shanghai date
    const todayStartUtc = new Date(`${today}T00:00:00+08:00`).toISOString();
    where.push('(sub.submitted_day = ? OR sub.updated_at >= ?)');
    binds.push(today, todayStartUtc);
  } else if (day === '7d') {
    const startUtc = new Date(`${sevenDaysAgo}T00:00:00+08:00`).toISOString();
    where.push('(sub.submitted_day >= ? OR sub.updated_at >= ?)');
    binds.push(sevenDaysAgo, startUtc);
  }

  const q = (options.q ?? '').trim().toLowerCase();
  if (q) {
    const like = `%${q}%`;
    where.push(
      '(LOWER(bd.domain) LIKE ? OR LOWER(p.domain) LIKE ? OR LOWER(COALESCE(sub.submitted_by, sub.leased_by, \'\')) LIKE ? OR LOWER(COALESCE(sub.reciprocal_note, \'\')) LIKE ? OR LOWER(COALESCE(sub.fail_reason, \'\')) LIKE ?)'
    );
    binds.push(like, like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  binds.push(limit);

  const res = await env.DB.prepare(
    `SELECT
       sub.id, sub.project_id, sub.backlink_domain_id, sub.status,
       sub.leased_by, sub.lease_until, sub.submitted_by, sub.submitted_at, sub.submitted_day,
       sub.submit_url, sub.proof_url, sub.pricing_tag, sub.reciprocal_note, sub.fail_reason, sub.updated_at,
       p.name AS project_name, p.domain AS project_domain,
       bd.domain AS backlink_domain, bd.dr AS backlink_dr, bd.co_occurrence AS backlink_co,
       bd.submit_url_hint, bd.pricing_type AS domain_pricing_type, bd.pricing_note AS domain_pricing_note,
       bd.global_status AS domain_global_status
     FROM submissions sub
     JOIN projects p ON p.id = sub.project_id
     JOIN backlink_domains bd ON bd.id = sub.backlink_domain_id
     ${whereSql}
     ORDER BY sub.updated_at DESC, sub.id DESC
     LIMIT ?`
  )
    .bind(...binds)
    .all<{
      id: number;
      project_id: number;
      backlink_domain_id: number;
      status: SubmissionStatus;
      leased_by: string | null;
      lease_until: string | null;
      submitted_by: string | null;
      submitted_at: string | null;
      submitted_day: string | null;
      submit_url: string | null;
      proof_url: string | null;
      pricing_tag: PricingType;
      reciprocal_note: string | null;
      fail_reason: string | null;
      updated_at: string;
      project_name: string;
      project_domain: string;
      backlink_domain: string;
      backlink_dr: number | null;
      backlink_co: number;
      submit_url_hint: string | null;
      domain_pricing_type: PricingType;
      domain_pricing_note: string;
      domain_global_status: string;
    }>();

  const items = (res.results ?? []).map((r) => ({
    ...r,
    entry_url: buildEntryUrl(r.backlink_domain, r.submit_url ?? r.submit_url_hint),
    is_active_lease: r.status === 'leased' && Boolean(r.lease_until && r.lease_until > nowIso),
  }));

  if (options.format === 'csv') {
    const esc = (v: string | number | null | undefined) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      'id,project_name,project_domain,backlink_domain,dr,status,pricing_tag,submitted_by,submitted_day,proof_url,submit_url,reciprocal_note,fail_reason,updated_at',
      ...items.map((i) =>
        [
          i.id,
          i.project_name,
          i.project_domain,
          i.backlink_domain,
          i.backlink_dr ?? '',
          i.status,
          i.pricing_tag,
          i.submitted_by ?? i.leased_by ?? '',
          i.submitted_day ?? '',
          i.proof_url ?? '',
          i.submit_url ?? i.entry_url,
          i.reciprocal_note ?? '',
          i.fail_reason ?? '',
          i.updated_at,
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
    body: JSON.stringify({ today, count: items.length, items }, null, 2),
  };
}

export async function updateSubmissionAdmin(
  env: Env,
  id: number,
  patch: {
    status?: string;
    proof_url?: string | null;
    submit_url?: string | null;
    pricing_tag?: string;
    reciprocal_note?: string | null;
    fail_reason?: string | null;
  }
) {
  const existing = await env.DB.prepare('SELECT * FROM submissions WHERE id = ?')
    .bind(id)
    .first<{
      id: number;
      project_id: number;
      backlink_domain_id: number;
      status: SubmissionStatus;
      submitted_at: string | null;
      submitted_day: string | null;
      submit_url: string | null;
      proof_url: string | null;
      pricing_tag: PricingType;
      reciprocal_note: string | null;
      fail_reason: string | null;
    }>();
  if (!existing) return null;

  let nextStatus: SubmissionStatus = existing.status;
  if (patch.status !== undefined) {
    if (!VALID_ADMIN_PATCH_STATUSES.has(patch.status as SubmissionStatus)) {
      throw new CoordinatorValidationError('Invalid submission status');
    }
    nextStatus = patch.status as SubmissionStatus;
  }

  const nowIso = new Date().toISOString();
  const today = getShanghaiDateString();

  if (nextStatus === 'todo') {
    await env.DB.prepare(
      `UPDATE submissions
       SET status = 'todo',
           leased_by = NULL,
           lease_until = NULL,
           queued_at = NULL,
           submitted_at = NULL,
           submitted_day = NULL,
           fail_reason = NULL,
           updated_at = ?
       WHERE id = ?`
    )
      .bind(nowIso, id)
      .run();
    return { id, status: 'todo', updated_at: nowIso };
  }

  const nextProofUrl =
    patch.proof_url !== undefined
      ? patch.proof_url === null || patch.proof_url === ''
        ? null
        : parseOptionalPublicUrl(patch.proof_url, 'proof_url')
      : existing.proof_url;
  const nextSubmitUrl =
    patch.submit_url !== undefined
      ? patch.submit_url === null || patch.submit_url === ''
        ? null
        : parseOptionalPublicUrl(patch.submit_url, 'submit_url')
      : existing.submit_url;

  let nextPricingTag: PricingType = existing.pricing_tag;
  if (patch.pricing_tag !== undefined) {
    if (!VALID_PRICING_TYPES.has(patch.pricing_tag as PricingType)) {
      throw new CoordinatorValidationError('Invalid pricing_tag');
    }
    nextPricingTag = patch.pricing_tag as PricingType;
  }

  const nextReciprocalNote =
    patch.reciprocal_note !== undefined
      ? parseOptionalText(patch.reciprocal_note, 'reciprocal_note', 500) || null
      : existing.reciprocal_note;
  const nextFailReason =
    patch.fail_reason !== undefined
      ? parseOptionalText(patch.fail_reason, 'fail_reason', 300) || null
      : existing.fail_reason;

  const isSuccess = isSuccessStatus(nextStatus);
  const nextSubmittedAt = isSuccess ? existing.submitted_at ?? nowIso : existing.submitted_at;
  const nextSubmittedDay = isSuccess ? existing.submitted_day ?? today : null;

  await env.DB.prepare(
    `UPDATE submissions
     SET status = ?,
         leased_by = NULL,
         lease_until = NULL,
         submitted_at = ?,
         submitted_day = ?,
         submit_url = ?,
         proof_url = ?,
         pricing_tag = ?,
         reciprocal_note = ?,
         fail_reason = ?,
         updated_at = ?
     WHERE id = ?`
  )
    .bind(
      nextStatus,
      nextSubmittedAt,
      nextSubmittedDay,
      nextSubmitUrl,
      nextProofUrl,
      nextPricingTag,
      nextReciprocalNote,
      nextFailReason,
      nowIso,
      id
    )
    .run();

  return {
    id,
    status: nextStatus,
    proof_url: nextProofUrl,
    submit_url: nextSubmitUrl,
    pricing_tag: nextPricingTag,
    reciprocal_note: nextReciprocalNote,
    fail_reason: nextFailReason,
    submitted_day: nextSubmittedDay,
    updated_at: nowIso,
  };
}
