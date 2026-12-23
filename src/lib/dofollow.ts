import { isSameOrSubdomain } from './domain.js';
import { isSafePublicHostname, validatePublicHttpUrl } from './net.js';
import { fetchBoundedText, type SafeFetchDeps } from './snowball.js';

export type LinkType = 'unknown' | 'dofollow' | 'nofollow';

export const VALID_LINK_TYPES = new Set<LinkType>(['unknown', 'dofollow', 'nofollow']);

const NOFOLLOW_TOKENS = new Set(['nofollow', 'ugc', 'sponsored']);
const META_TAG_RE = /<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
const ANCHOR_TAG_RE = /<a\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
const ATTR_RE = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function parseHtmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const spaceIdx = tag.search(/\s/);
  if (spaceIdx === -1) return attrs;
  const body = tag.slice(spaceIdx, tag.endsWith('>') ? -1 : tag.length);

  ATTR_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATTR_RE.exec(body)) !== null) {
    const key = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[key] = val;
  }
  return attrs;
}

function hasRobotsNofollowDirective(value: string | null | undefined): boolean {
  if (!value) return false;
  return /\bnofollow\b/i.test(value);
}

function hasMetaRobotsNofollow(html: string): boolean {
  // Inspect header/top region (or full text if short) for <meta name="robots|googlebot" content="...nofollow...">
  const headSlice = html.slice(0, 48_000);
  META_TAG_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = META_TAG_RE.exec(headSlice)) !== null) {
    const attrs = parseHtmlAttributes(m[0]);
    const name = (attrs.name ?? '').trim().toLowerCase();
    if (name === 'robots' || name === 'googlebot') {
      if (hasRobotsNofollowDirective(attrs.content)) {
        return true;
      }
    }
  }
  return false;
}

function isNofollowRel(rel: string | undefined): boolean {
  if (!rel) return false;
  const tokens = rel.trim().toLowerCase().split(/\s+/);
  for (const tok of tokens) {
    if (NOFOLLOW_TOKENS.has(tok)) return true;
  }
  return false;
}

export interface HtmlDofollowAnalysis {
  link_type: LinkType;
  dofollow_matches: number;
  nofollow_matches: number;
  page_wide_nofollow: boolean;
}

export function analyzeHtmlForDofollow(
  html: string,
  finalUrl: string,
  seedDomain: string,
  xRobotsTag?: string | null
): HtmlDofollowAnalysis {
  const targetSeed = seedDomain.trim().toLowerCase();
  if (!targetSeed) {
    return { link_type: 'unknown', dofollow_matches: 0, nofollow_matches: 0, page_wide_nofollow: false };
  }

  const pageWideNofollow = hasRobotsNofollowDirective(xRobotsTag) || hasMetaRobotsNofollow(html);

  let dofollowMatches = 0;
  let nofollowMatches = 0;

  ANCHOR_TAG_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ANCHOR_TAG_RE.exec(html)) !== null) {
    const attrs = parseHtmlAttributes(m[0]);
    const rawHref = (attrs.href ?? '').replace(/&amp;/gi, '&').trim();
    if (!rawHref || rawHref.startsWith('#') || /^(?:javascript|mailto|tel|data):/i.test(rawHref)) {
      continue;
    }

    let resolved: URL;
    try {
      resolved = new URL(rawHref, finalUrl);
    } catch {
      continue;
    }
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
    if (!isSameOrSubdomain(resolved.hostname, targetSeed)) continue;

    if (pageWideNofollow || isNofollowRel(attrs.rel)) {
      nofollowMatches++;
    } else {
      dofollowMatches++;
    }
  }

  if (dofollowMatches > 0) {
    return { link_type: 'dofollow', dofollow_matches: dofollowMatches, nofollow_matches: nofollowMatches, page_wide_nofollow: pageWideNofollow };
  }
  if (nofollowMatches > 0 || pageWideNofollow) {
    return { link_type: 'nofollow', dofollow_matches: dofollowMatches, nofollow_matches: nofollowMatches, page_wide_nofollow: pageWideNofollow };
  }
  return { link_type: 'unknown', dofollow_matches: 0, nofollow_matches: 0, page_wide_nofollow: false };
}

function isDeepUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    return u.pathname.length > 1 && u.pathname !== '/';
  } catch {
    return false;
  }
}

export interface CheckDofollowOptions {
  maxSubrequests?: number;
  recheckUnknown?: boolean;
  minDr?: number;
  fetchDeps?: Omit<SafeFetchDeps, 'dnsCache' | 'onSubrequest'>;
}

export interface CheckDofollowResult {
  checked: number;
  dofollow: number;
  nofollow: number;
  unknown: number;
  remaining_unchecked: number;
  details: Array<{ domain: string; link_type: LinkType; status: number | null; reason: string }>;
}

export async function checkDofollowBatch(
  env: Env,
  limit = 10,
  options?: CheckDofollowOptions
): Promise<CheckDofollowResult> {
  const boundedLimit = Math.min(Math.max(1, Math.round(limit)), 25);
  const maxSubrequests = Math.max(4, Math.min(38, options?.maxSubrequests ?? 36));
  const recheckUnknown = Boolean(options?.recheckUnknown);
  const minDr = Number.isFinite(options?.minDr) ? Math.max(0, Number(options?.minDr)) : 0;

  let candidates: Array<{
    id: number;
    domain: string;
    sample_referring_url: string | null;
    dr: number | null;
    co_occurrence: number;
  }> = [];

  try {
    const whereClause = recheckUnknown
      ? "bd.link_type = 'unknown'"
      : 'bd.link_checked_at IS NULL';
    const res = await env.DB.prepare(
      `SELECT bd.id, bd.domain, bd.sample_referring_url, bd.dr, bd.co_occurrence
       FROM backlink_domains bd
       WHERE bd.global_status = 'active'
         AND COALESCE(bd.dr, 0) >= ?
         AND ${whereClause}
       ORDER BY bd.co_occurrence DESC, COALESCE(bd.dr, 0) DESC, bd.id ASC
       LIMIT ?`
    )
      .bind(minDr, boundedLimit)
      .all<{
        id: number;
        domain: string;
        sample_referring_url: string | null;
        dr: number | null;
        co_occurrence: number;
      }>();
    candidates = res.results ?? [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/no such column/i.test(msg)) {
      return { checked: 0, dofollow: 0, nofollow: 0, unknown: 0, remaining_unchecked: 0, details: [] };
    }
    throw err;
  }

  if (candidates.length === 0) {
    const remRow = await env.DB.prepare(
      "SELECT COUNT(*) AS c FROM backlink_domains WHERE global_status = 'active' AND link_checked_at IS NULL"
    ).first<{ c: number }>();
    return {
      checked: 0,
      dofollow: 0,
      nofollow: 0,
      unknown: 0,
      remaining_unchecked: Number(remRow?.c ?? 0),
      details: [],
    };
  }

  // Batch-load edges joined with seed_sites for all selected domains in 1 query
  const idList = candidates.map((c) => c.id);
  const placeholders = idList.map(() => '?').join(', ');
  const edgeRes = await env.DB.prepare(
    `SELECT e.backlink_domain_id, e.referring_url, s.domain AS seed_domain, e.fetched_at
     FROM backlink_edges e
     JOIN seed_sites s ON s.id = e.seed_site_id
     WHERE e.backlink_domain_id IN (${placeholders})
     ORDER BY e.backlink_domain_id ASC, e.fetched_at DESC`
  )
    .bind(...idList)
    .all<{
      backlink_domain_id: number;
      referring_url: string;
      seed_domain: string;
      fetched_at: string;
    }>();

  const edgesByDomain = new Map<number, Array<{ referring_url: string; seed_domain: string; fetched_at: string }>>();
  for (const row of edgeRes.results ?? []) {
    const arr = edgesByDomain.get(row.backlink_domain_id);
    if (arr) arr.push(row);
    else edgesByDomain.set(row.backlink_domain_id, [row]);
  }

  const nowIso = new Date().toISOString();
  const dnsCache = new Map<string, boolean>();
  let subrequestsUsed = 0;

  let checked = 0;
  let dofollow = 0;
  let nofollow = 0;
  let unknown = 0;
  const details: CheckDofollowResult['details'] = [];
  const updateStmts: D1PreparedStatement[] = [];

  for (const cand of candidates) {
    if (subrequestsUsed >= maxSubrequests) {
      break;
    }

    const rawEdges = edgesByDomain.get(cand.id) ?? [];
    // Prefer deep pages (e.g. /tool/foo) over homepage (/) where products scroll off, then newest first
    const orderedEdges = rawEdges
      .filter((e) => Boolean(e.referring_url && e.seed_domain))
      .sort((a, b) => {
        const aDeep = isDeepUrl(a.referring_url) ? 0 : 1;
        const bDeep = isDeepUrl(b.referring_url) ? 0 : 1;
        if (aDeep !== bDeep) return aDeep - bDeep;
        return String(b.fetched_at || '').localeCompare(String(a.fetched_at || ''));
      });

    // Group by referring_url so a single page fetch can check all known seed_domains recorded on that URL
    const groupedByUrl = new Map<string, string[]>();
    for (const e of orderedEdges) {
      let seeds = groupedByUrl.get(e.referring_url);
      if (!seeds) {
        if (groupedByUrl.size >= 2) continue;
        seeds = [];
        groupedByUrl.set(e.referring_url, seeds);
      }
      if (seeds.length < 10 && !seeds.includes(e.seed_domain)) {
        seeds.push(e.seed_domain);
      }
    }
    const uniquePages = Array.from(groupedByUrl.entries()).map(([referring_url, seed_domains]) => ({
      referring_url,
      seed_domains,
    }));

    if (!isSafePublicHostname(cand.domain) || uniquePages.length === 0) {
      checked++;
      unknown++;
      details.push({
        domain: cand.domain,
        link_type: 'unknown',
        status: null,
        reason: uniquePages.length === 0 ? 'no_edges' : 'unsafe_host',
      });
      updateStmts.push(
        env.DB.prepare('UPDATE backlink_domains SET link_type = ?, link_checked_at = ? WHERE id = ?').bind(
          'unknown',
          nowIso,
          cand.id
        )
      );
      continue;
    }

    let verdict: LinkType = 'unknown';
    let lastStatus: number | null = null;
    let reason = 'not_found_in_html';

    for (let idx = 0; idx < uniquePages.length; idx++) {
      if (idx > 0 && subrequestsUsed >= maxSubrequests) break;
      const page = uniquePages[idx];
      const validUrl = validatePublicHttpUrl(page.referring_url);
      if (!validUrl) {
        reason = 'invalid_url';
        continue;
      }

      const fetched = await fetchBoundedText(validUrl.toString(), 256_000, 4500, {
        ...options?.fetchDeps,
        dnsCache,
        onSubrequest: (n) => {
          subrequestsUsed += n;
        },
      });

      if (!fetched) {
        lastStatus = null;
        reason = 'fetch_timeout_or_blocked';
        // Do not waste another fetch on an unreachable host
        break;
      }

      lastStatus = fetched.status;
      if (!fetched.ok) {
        reason = `http_${fetched.status}`;
        // Retry a second edge ONLY if the first page was 404/410; stop on 403/429/5xx bot walls
        if (fetched.status === 404 || fetched.status === 410) {
          continue;
        }
        break;
      }

      let foundDofollow = 0;
      let foundNofollow = 0;
      let pageWideNofollow = false;
      for (const sd of page.seed_domains) {
        const analysis = analyzeHtmlForDofollow(fetched.text, fetched.finalUrl, sd, fetched.xRobotsTag);
        if (analysis.page_wide_nofollow) pageWideNofollow = true;
        foundDofollow += analysis.dofollow_matches;
        foundNofollow += analysis.nofollow_matches;
        if (foundDofollow > 0) break;
      }

      if (foundDofollow > 0) {
        verdict = 'dofollow';
        reason = `matched_dofollow(${foundDofollow})`;
        break;
      }
      if (foundNofollow > 0 || pageWideNofollow) {
        verdict = 'nofollow';
        reason = pageWideNofollow ? 'robots_nofollow' : `matched_nofollow(${foundNofollow})`;
        break;
      }

      reason = 'not_found_in_html';
    }

    checked++;
    if (verdict === 'dofollow') dofollow++;
    else if (verdict === 'nofollow') nofollow++;
    else unknown++;

    details.push({ domain: cand.domain, link_type: verdict, status: lastStatus, reason });
    updateStmts.push(
      env.DB.prepare('UPDATE backlink_domains SET link_type = ?, link_checked_at = ? WHERE id = ?').bind(
        verdict,
        nowIso,
        cand.id
      )
    );
  }

  for (let i = 0; i < updateStmts.length; i += 50) {
    await env.DB.batch(updateStmts.slice(i, i + 50));
  }

  const remRow = await env.DB.prepare(
    "SELECT COUNT(*) AS c FROM backlink_domains WHERE global_status = 'active' AND link_checked_at IS NULL"
  ).first<{ c: number }>();

  console.log(
    JSON.stringify({
      event: 'dofollow_batch_checked',
      checked,
      dofollow,
      nofollow,
      unknown,
      subrequests_used: subrequestsUsed,
      remaining_unchecked: Number(remRow?.c ?? 0),
    })
  );

  return {
    checked,
    dofollow,
    nofollow,
    unknown,
    remaining_unchecked: Number(remRow?.c ?? 0),
    details,
  };
}
