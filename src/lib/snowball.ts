import { classifyBacklinkDetailed, isSameOrSubdomain, isSpamPageContent } from './domain.js';
import {
  isSafePublicHostname,
  isSafeResolvedPublicHost,
  resolveHostIpsViaDoh,
  validatePublicHttpUrl,
  type DnsResolver,
} from './net.js';

export const MAX_FETCH_REDIRECTS = 3;

export interface SafeFetchDeps {
  fetchImpl?: typeof fetch;
  resolveHost?: DnsResolver;
  dnsCache?: Map<string, boolean>;
  maxRedirects?: number;
  onSubrequest?: (count: number) => void;
}

const SUBMIT_PATH_RE =
  /\/(submit|submit-tool|submit-ai|submit-product|submit-startup|submit-site|add-tool|add-product|add-site|list-your|launch-your)\b/i;
const SUBMIT_ANCHOR_RE =
  /\b(submit\s+(a\s+|your\s+)?(tool|ai|product|startup|site|app|project)|add\s+(a\s+|your\s+)?(tool|ai|product|startup|site)|list\s+your\s+(tool|product|startup|ai|app))\b/i;
const LATEST_PATH_RE =
  /\/(new|latest|recent|just-launched|launches|newly-added|recently-added|new-tools|new-ai|today)\b/i;
const DIRECTORY_SIGNAL_RE =
  /\b(ai\s+tools?|ai\s+directory|tool\s+directory|startup\s+directory|software\s+directory|submit\s+(a\s+|your\s+)?(tool|product|site|startup|app|ai)|just\s+launched|new\s+launches|discover\s+(the\s+best\s+)?(ai|tools|startups|products)|curated\s+(list|directory)|best\s+ai\s+tools|top\s+ai\s+tools|find\s+the\s+best\s+(ai|tools))\b/i;

// Domain names / TLDs strongly indicative of tool/AI/startup directories
const DIRECTORY_DOMAIN_RE =
  /(\.tools$|\.directory$|aitool|topai|aihub|toolhunt|toolify|toolpin|omnitools|tinylaunch|startupfa|startups\.|sideproject|huntscreens|agenticindex|seewhatnewai|dokeyai|tap4\.ai|uneed\.best|gptdemo|gptzone|webcatalog|uicomet|auraplusplus|explainx|aiaxio|launch|directory|catalog|index\b)/i;

// Referring URL path patterns typical of directory listing pages (NOT blog/press articles)
const DIRECTORY_REF_PATH_RE =
  /\/(tool|tools|ai-tools?|projects?|products?|launches?|apps?|companies|item|vendors|categories|category|collections|lists?|list|servers|tag|c)\b/i;
const ARTICLE_REF_PATH_RE = /\/(blog|guestposts?|press|news|article|articles|20\d{2}\/\d{2})\b/i;

// Valid active backlink sites that are NOT useful as "crawl latest submitted tools" directories
const NON_DIRECTORY_CRAWL_DOMAINS = new Set([
  'crunchbase.com',
  'openrouter.ai',
  'vocal.media',
  'indiehackers.com',
  'acquire.com',
  'freepressrelease.io',
  'producthunt.com',
  'alternativeto.net',
  'g2.com',
  'capterra.com',
  'trustpilot.com',
  'wellfound.com',
  'angel.co',
  'devpost.com',
  'huggingface.co',
  'kaggle.com',
  'gumroad.com',
  'patreon.com',
]);

export async function fetchBoundedText(
  url: string,
  maxBytes = 128_000,
  timeoutMs = 4000,
  deps?: SafeFetchDeps
): Promise<{ ok: boolean; status: number; text: string; finalUrl: string; xRobotsTag: string | null } | null> {
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const maxRedirects = deps?.maxRedirects ?? MAX_FETCH_REDIRECTS;
  const dnsCache = deps?.dnsCache;
  const deadline = Date.now() + timeoutMs;

  const resolveHost: DnsResolver =
    deps?.resolveHost ??
    (async (hostname) => {
      deps?.onSubrequest?.(2);
      const remainingMs = Math.max(250, Math.min(2500, deadline - Date.now()));
      return resolveHostIpsViaDoh(hostname, fetchImpl, remainingMs);
    });

  const isHostAllowed = async (hostname: string): Promise<boolean> => {
    const key = hostname.toLowerCase();
    if (dnsCache?.has(key)) {
      return dnsCache.get(key) === true;
    }
    const ok = await isSafeResolvedPublicHost(key, resolveHost);
    dnsCache?.set(key, ok);
    return ok;
  };

  try {
    let currentUrl = url;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const parsedUrl = validatePublicHttpUrl(currentUrl);
      if (!parsedUrl) return null;

      if (!(await isHostAllowed(parsedUrl.hostname))) {
        return null;
      }

      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) return null;

      deps?.onSubrequest?.(1);
      const res = await fetchImpl(parsedUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(remainingMs),
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; BacklinkFlywheelBot/1.0)',
          accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        await res.body?.cancel();
        const location = res.headers.get('location');
        if (!location || hop === maxRedirects) {
          return null;
        }
        try {
          currentUrl = new URL(location, parsedUrl).toString();
        } catch {
          return null;
        }
        continue;
      }

      if (!res.ok || !res.body) {
        const xRobotsTag = res.headers.get('x-robots-tag');
        await res.body?.cancel();
        return { ok: false, status: res.status, text: '', finalUrl: parsedUrl.toString(), xRobotsTag };
      }

      const xRobotsTag = res.headers.get('x-robots-tag');
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        if (total + value.byteLength > maxBytes) {
          const slice = value.subarray(0, maxBytes - total);
          chunks.push(slice);
          total += slice.byteLength;
          await reader.cancel();
          break;
        }
        chunks.push(value);
        total += value.byteLength;
      }

      const combined = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        combined.set(c, offset);
        offset += c.byteLength;
      }
      return {
        ok: true,
        status: res.status,
        text: new TextDecoder('utf-8', { fatal: false, ignoreBOM: true }).decode(combined),
        finalUrl: parsedUrl.toString(),
        xRobotsTag,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export interface SnowballResult {
  probed: number;
  enrolled: number;
  marked_spam: number;
  enrolled_domains: string[];
}

export interface SnowballOptions {
  skipIfAtDirectoryCap?: boolean;
  maxSubrequests?: number;
}

export async function probeAndSnowballDirectories(
  env: Env,
  limit = 5,
  options?: SnowballOptions
): Promise<SnowballResult> {
  const maxDirs = Number(env.MAX_AUTO_DIRECTORIES || '200');
  const activeCountRow = await env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM directory_monitors WHERE status = 'active'"
  ).first<{ cnt: number }>();
  const currentActive = Number(activeCountRow?.cnt ?? 0);

  if (options?.skipIfAtDirectoryCap && currentActive >= maxDirs) {
    return { probed: 0, enrolled: 0, marked_spam: 0, enrolled_domains: [] };
  }

  // Stay safely under Cloudflare Workers 50-subrequest limit (1 fetch per candidate)
  const boundedLimit = Math.min(Math.max(1, limit), 30);

  const candidates = await env.DB.prepare(
    `SELECT bd.id, bd.domain, bd.sample_referring_url, bd.dr, bd.co_occurrence
     FROM backlink_domains bd
     WHERE bd.global_status = 'active'
       AND bd.co_occurrence >= 1
       AND COALESCE(bd.dr, 0) >= 10
       AND bd.probed_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM directory_monitors dm WHERE dm.domain = bd.domain)
     ORDER BY bd.co_occurrence DESC, COALESCE(bd.dr, 0) DESC, bd.id ASC
     LIMIT ?`
  )
    .bind(boundedLimit)
    .all<{
      id: number;
      domain: string;
      sample_referring_url: string | null;
      dr: number | null;
      co_occurrence: number;
    }>();

  const rows = candidates.results ?? [];
  if (rows.length === 0) {
    return { probed: 0, enrolled: 0, marked_spam: 0, enrolled_domains: [] };
  }

  let probed = 0;
  let enrolled = 0;
  let markedSpam = 0;
  const enrolledDomains: string[] = [];
  const nowIso = new Date().toISOString();
  const dnsCache = new Map<string, boolean>();
  let subrequestsUsed = 0;
  const MAX_SUBREQUESTS_BUDGET = Math.max(4, Math.min(38, options?.maxSubrequests ?? 38));

  for (const row of rows) {
    if (subrequestsUsed >= MAX_SUBREQUESTS_BUDGET) {
      break;
    }
    probed++;

    if (!isSafePublicHostname(row.domain) || NON_DIRECTORY_CRAWL_DOMAINS.has(row.domain)) {
      await env.DB.prepare('UPDATE backlink_domains SET probed_at = ? WHERE id = ?')
        .bind(nowIso, row.id)
        .run();
      continue;
    }

    const staticVerdict = classifyBacklinkDetailed(row.domain, row.sample_referring_url);
    if (staticVerdict.status !== 'active') {
      await env.DB.prepare(
        `UPDATE backlink_domains
         SET global_status = ?,
             notes = CASE WHEN notes = 'manual_keep' THEN notes ELSE ? END,
             probed_at = ?
         WHERE id = ? AND notes != 'manual_keep'`
      )
        .bind(staticVerdict.status, staticVerdict.reason, nowIso, row.id)
        .run();
      if (staticVerdict.status === 'spam') markedSpam++;
      continue;
    }

    const origin = `https://${row.domain}`;
    let refPathname = '';
    let refOrigin = origin;
    if (row.sample_referring_url) {
      try {
        const u = new URL(row.sample_referring_url);
        refPathname = u.pathname;
        refOrigin = u.origin;
      } catch {}
    }

    const isArticleRef = ARTICLE_REF_PATH_RE.test(refPathname);
    const hasDirectoryDomain = DIRECTORY_DOMAIN_RE.test(row.domain);
    const hasDirectoryRefPath = !isArticleRef && DIRECTORY_REF_PATH_RE.test(refPathname);
    const hasStrongStaticSignal = hasDirectoryDomain || hasDirectoryRefPath;

    let submitUrlHint: string | null = null;
    let detectedEntryUrl: string | null = null;
    let hasSubmitAnchor = false;
    let hasDirectorySignal = false;

    const home = await fetchBoundedText(`${origin}/`, 128_000, 4000, {
      dnsCache,
      onSubrequest: (n) => {
        subrequestsUsed += n;
      },
    });

    if (home?.ok) {
      const titleMatch = home.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const descMatch = home.text.match(
        /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
      );
      const visibleText = home.text
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .slice(0, 4500);
      const inspectText = [titleMatch?.[1] ?? '', descMatch?.[1] ?? '', visibleText].join(' ');

      if (isSpamPageContent(inspectText)) {
        await env.DB.prepare(
          `UPDATE backlink_domains
           SET global_status = 'spam',
               notes = CASE WHEN notes = 'manual_keep' THEN notes ELSE 'auto:spam_home_content' END,
               probed_at = ?
           WHERE id = ? AND notes != 'manual_keep'`
        )
          .bind(nowIso, row.id)
          .run();
        markedSpam++;
        console.log(JSON.stringify({ event: 'snowball_rejected_spam_home', domain: row.domain }));
        continue;
      }

      hasDirectorySignal = DIRECTORY_SIGNAL_RE.test(inspectText);

      const anchorRe = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      let match: RegExpExecArray | null;
      while ((match = anchorRe.exec(home.text)) !== null) {
        const rawHref = match[1].trim();
        const anchorText = match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        let resolved: URL;
        try {
          resolved = new URL(rawHref, home.finalUrl);
        } catch {
          continue;
        }
        const safeResolved = validatePublicHttpUrl(resolved.toString());
        if (!safeResolved) continue;
        if (!isSameOrSubdomain(safeResolved.hostname, row.domain)) continue;

        if (!submitUrlHint && (SUBMIT_PATH_RE.test(safeResolved.pathname) || SUBMIT_ANCHOR_RE.test(anchorText))) {
          safeResolved.hash = '';
          submitUrlHint = safeResolved.toString();
          if (SUBMIT_ANCHOR_RE.test(anchorText)) hasSubmitAnchor = true;
        }
        if (!detectedEntryUrl && LATEST_PATH_RE.test(safeResolved.pathname)) {
          safeResolved.hash = '';
          detectedEntryUrl = safeResolved.toString();
        }
        if (submitUrlHint && detectedEntryUrl) break;
      }
    }

    await env.DB.prepare(
      `UPDATE backlink_domains
       SET submit_url_hint = COALESCE(submit_url_hint, ?),
           detected_entry_url = ?,
           probed_at = ?
       WHERE id = ?`
    )
      .bind(submitUrlHint, detectedEntryUrl, nowIso, row.id)
      .run();

    // Decide whether this cleaned backlink is a real directory worth crawling for newly submitted tools
    let looksLikeDirectory = false;
    if (home?.ok) {
      looksLikeDirectory =
        submitUrlHint !== null ||
        hasSubmitAnchor ||
        (detectedEntryUrl !== null && (hasDirectorySignal || hasStrongStaticSignal)) ||
        (hasDirectorySignal && hasStrongStaticSignal) ||
        (hasDirectoryDomain && !isArticleRef);
    } else {
      // Homepage blocked Cloudflare/bot fetch (e.g. 403/503) or timed out:
      // still enroll if strong domain or listing-path signal says it's a real directory so Muse's browser can crawl it
      looksLikeDirectory = hasStrongStaticSignal;
    }

    if (looksLikeDirectory && currentActive + enrolled < maxDirs) {
      // Prefer detected /new|/latest URL; if the referring URL was on a launches/tools subdomain, keep that origin
      const defaultEntry =
        refOrigin !== origin && /^https:\/\/(launches|tools|directory|ai)\./i.test(refOrigin) && validatePublicHttpUrl(`${refOrigin}/`)
          ? `${refOrigin}/`
          : `${origin}/`;
      const candidateEntry = detectedEntryUrl ?? defaultEntry;
      const entryUrl = validatePublicHttpUrl(candidateEntry)?.toString() ?? `${origin}/`;

      const ins = await env.DB.prepare(
        `INSERT OR IGNORE INTO directory_monitors (domain, entry_url, status, created_at)
         VALUES (?, ?, 'active', ?)`
      )
        .bind(row.domain, entryUrl, nowIso)
        .run();

      if ((ins.meta?.changes ?? 0) > 0) {
        enrolled++;
        enrolledDomains.push(row.domain);
        console.log(
          JSON.stringify({
            event: 'snowball_directory_enrolled',
            domain: row.domain,
            entry_url: entryUrl,
            submit_url_hint: submitUrlHint,
            via_probe_ok: Boolean(home?.ok),
          })
        );
      }
    }
  }

  return {
    probed,
    enrolled,
    marked_spam: markedSpam,
    enrolled_domains: enrolledDomains,
  };
}
