import { parse as parseDomain } from 'tldts';
import { isSafePublicHostname, MAX_URL_LENGTH, validatePublicHttpUrl } from './net.js';

const SHARED_HOSTING_SUFFIXES = new Set([
  'github.io',
  'gitlab.io',
  'vercel.app',
  'netlify.app',
  'pages.dev',
  'workers.dev',
  'web.app',
  'firebaseapp.com',
  'herokuapp.com',
  'railway.app',
  'fly.dev',
  'onrender.com',
  'replit.app',
  'substack.com',
  'notion.site',
  'wordpress.com',
  'blogspot.com',
  'tumblr.com',
  'wixsite.com',
  'webflow.io',
  'framer.website',
  'framer.ai',
  'carrd.co',
  'ghost.io',
  'bubbleapps.io',
  'streamlit.app',
  'itch.io',
]);

const STRIPPABLE_PREFIX_RE = /^(www\d*|m|mobile|amp|[a-z]{2}(?:-[a-z]{2,4})?)$/i;

const SPAM_TLD_RE =
  /\.(shop|store|site|online|website|xyz|top|icu|buzz|cfd|sbs|click|pw|tk|ml|ga|cf|gq|cyou|rest|monster|bond|cam|casa|bar|bid|loan|racing|stream|trade|webcam|win|download|party)$/i;

const SPAM_DOMAIN_RULES = [
  /^\d{7,}\.[a-z]+$/i,
  /^[a-z]+\d+-[a-z]+\.xyz$/i,
  /^\d{4,}-[a-z0-9]+\.[a-z]+$/i,
  /^[a-z0-9]{14,}\.(xyz|top|icu|cfd|sbs|shop|store|site|online|space)$/i,
  /(^|[-.])(pbn|backlink|dofollow|linkjuice|guestpost|guest-?posting|niche-?edit|fiverr-?seo|seolink|rankseo|linkpro|linkstash|linktrove|linkfinds|linkbooster|rankbox|rankpeak|rankgrowth|toprank|seobazaar|seoboost|seotoolkit|seogrowth|googleseo|cleanseo|fastseo|quickseo|brightseo|grandseo|searchrank|domainrank|organicrank|rapidlink|boldlink|solidlink|vividlink|quicklink|crawlvora|crawllora|serpzira|serpqira|serplivo|serpcollective|seoexpress|link-?baron|rank-?forge|outrank-?hq|seorankar|seodaro|megaseo|diversifiedseo|newblogerseo|crawl-?budget|link-?equity|link-?velocity|domain-?authority|domain-?rating|anchor-?text|authority-?link|editorial-?link|contextual-?link|footer-?link|link-?building|saas-?seo|white-?hat|ranking-?signal|tier-?1|tier-?one|dr-?90|high-?da)/i,
  /(^|[-.])(site|url|web|website|bulk|free|best|da|dr|pa|seo|backlink)[a-z0-9-]*?(checker|inboundlinks)[a-z0-9-]*\.(space|store|link|shop|site|online|xyz|top|info|pro|live|club|click)$/i,
  /(^|\.)(blog2learn|blogoscience|digitollblog|pointblog|pages10|blogpostie|tinyblogging|ampedpages|full-design|bloguetechno|canariblogs|blogofoto|blogolize|tribunablog|designertoblog|suomiblog|blogdigy|blogproducer|win-blog|blogzag|blogkoo|blogdon|blogzet|blogprodesign|blogocial|blogacep|blogsidea|blogthisbiz|blogstival|bloginwi|blogmazing|blogrenovation|blogsuper|blogunok|blogvivi|xzblogs|shotblogs|jaiblogs|qowap|isblog|uzblog|aioblogs|alltdesign|amoblog|arwebo|atualblog|bleepblogs|blue-blogs|bluxeblog|csublogs|dailyhitblog|dbblog|develop-blog|diowebhost|dm-blog|dsiblogger|elbloglibre|ezblogz|fare-blog|fireblogz|fitnell|frewwebs|get-blogging|goabroadblog|gynoblog|howeweb|idblogmaker|idblogz|imblogs|is-blog|iyublog|izrablog|ka-blogs|kylieblog|laowaiblog|liberty-blog|link4blogs|loginblogin|look4blog|ltfblog|luwebs|madmouseblog|mdkblog|mpeblog|mybloglicious|mybjjblog|mybuzzblog|myparisblog|nizarblog|nyhblog|oblogation|onesmablog|ourcodeblog|overflow-blog|prublogs|qodsblog|review-blogger|rimmablog|slypage|snack-blog|ssnblog|targetblogs|thezenweb|timeblog|tkzblog|total-blog|ttblogs|tusblogos|vidublog|webbuzzfeed|widblog|wizzardsblog|worldblogged|yomoblog|ziblogs)\.(com|net|org|info)$/i,
  /(^|[-.])(xxvid|animopron|jerkdude|pornhub|xvideos|xnxx|redtube|youporn)\b/i,
];

const SPAM_FULL_URL_RULES = [
  // GSA / RankerX Web 2.0 auto-blog spam farm footprint: https://kfqz.example.com/85274824/long-slug
  /^https?:\/\/[a-z]{3,5}\.[a-z0-9-]+\.[a-z]{2,}\/\d{7,9}\/[a-z0-9-]{20,}/i,
];

const SPAM_URL_PATH_RULES = [
  /(link-juice-directory|backlink-audit-hub|authority-signals|guest-post-network|link-building-hub|page-authority-index|citation-network|contextual-link-index|link-velocity-hub|tiered-link-archive|pbn-backlinks|dofollow-backlinks|niche-edit-links|high-da-backlinks|white-hat-seo-links|link-reclamation|anchor-text-audit|tiered-link-building|seo-reseller|guest-posts-vs-|boost-domain-rating|boost-domain-authority|manual-backlinks-service|authority-backlinks|contextual-link-placements|blogroll-links-ymyl|dr-boost-services|link-insertions-vs-|house-link-building-versus|domain-authority-tools|backlink-network|white-hat-directory|ranking-resources|ranking-signals-index|dofollow-link-building|higher-da-and-dr|safe-link-velocity|guest-post-service|improve-da-dr-and-tf|seoexpress|web2backlinks|high-da-guests?-post|high-da-indexed-links|affordable-link-building-packages|face-swap-porn|free-porn|porn-tools)/i,
  // First-person testimonial SEO spam slugs (e.g. seoexpress / link-baron PBN network)
  /^\/(?:i-remem?ber|i-still-recall|i-used-to-|before-(?:i-found|finding)-|back-(?:when|in)-(?:i-|my-|early-|the-day)|there-was-a-time-before|a-friend-told-me-about)-[a-z0-9-]{60,}/i,
  // Fake DA/DR/SEO checker /dir/ link-farm paths
  /^\/dir\/[a-z0-9-]*(?:backlinks?|link-building|outreach|seo|search-ranking)[a-z0-9-]*-\d{4,}\/?$/i,
  // Automated 32-hex MD5 link-farm footprints
  /^\/[0-9a-f]{32}-l\/?$/i,
  /^\/page-[0-9a-f]{32}\.html$/i,
  /^\/domains\/\d+\/[0-9a-f]{32}\/?$/i,
  // Hacked / injected SEO link-farm articles ending in random 4-8 hex suffix
  /\/[a-z0-9-]*(?:backlink|dofollow|guest-post|link-building|link-velocity|pbn|white-hat-seo|domain-authority|trust-flow|serp-results)[a-z0-9-]*-[0-9a-f]{4,8}\.html$/i,
  // Open-redirect click-farm pages
  /^\/click\/[a-z0-9_-]+\.html$/i,
  // Random alphanumeric hash prefix (must mix letters & digits) + ultra-long SEO spam article slug
  /^\/(?=[a-z0-9]{7,9}-)(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{7,9}-[a-z0-9-]{42,}/i,
  /\/all\/\d+\/\d+\.html$/i, // Hacked / scraped link-farm directory footprint
  // Random opaque link-farm hash path (must mix >=3 letters and >=3 digits so normal slugs aren't hit)
  /^\/(?=[a-z0-9]{14,22}\/?$)(?=(?:[a-z]*\d){3,})(?=(?:\d*[a-z]){3,})[a-z0-9]{14,22}\/?$/i,
];

const SPAM_TITLE_RULES = [
  /\b(buy\s+(cheap\s+)?backlinks|pbn\s+backlinks?|niche\s+edit\s+links?|guest\s+post\s+network|link\s+building\s+(package|packages)|seo\s+reseller\s+links?|seoexpress|seorankar|link\s+baron|rank\s+forge|outrank\s+hq|high\s+da\s+backlinks?|dofollow\s+backlinks?)\b/i,
  /\b(slot\s+gacor|situs\s+slot|judi\s+online|togel\s+online|bandar\s+togel|casino\s+bonus|online\s+gambling|crypto\s+casino|free\s+porn|xxx\s+videos?|escort\s+service|buy\s+viagra|buy\s+cialis)\b/i,
];

const PARKED_OR_SPAM_HOME_RULES = [
  ...SPAM_TITLE_RULES,
  /\b(this\s+domain\s+is\s+for\s+sale|buy\s+this\s+domain|domain\s+parking|parked\s+free,\s+courtesy\s+of|hugedomains\.com|sedo\s+domain\s+parking|dan\.com\s+domain)\b/i,
];

const IGNORED_PLATFORM_DOMAINS = new Set([
  'google.com',
  'youtube.com',
  'youtu.be',
  'github.com',
  'gitlab.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'facebook.com',
  'instagram.com',
  'tiktok.com',
  'reddit.com',
  'wikipedia.org',
  'namu.wiki',
  'fandom.com',
  'apple.com',
  'play.google.com',
  'chromewebstore.google.com',
  'cloudflare.com',
  'discord.com',
  'discord.gg',
  't.me',
  'telegram.me',
  'pinterest.com',
  'amazon.com',
  'npmjs.com',
  'pypi.org',
  'bing.com',
  'yahoo.com',
  'baidu.com',
  'zhihu.com',
  'weibo.com',
  'whatsapp.com',
  'vimeo.com',
  'twitch.tv',
  'spotify.com',
  'stripe.com',
  'paypal.com',
  'microsoft.com',
  'adobe.com',
  'vercel.com',
  'netlify.com',
  'ahrefs.com',
  'letaido.com',
  'medium.com',
  'stackoverflow.com',
  'stackexchange.com',
  'quora.com',
  'forbes.com',
  'fortune.com',
  'techcrunch.com',
  'theverge.com',
  'wired.com',
  'bloomberg.com',
  'reuters.com',
  'bbc.com',
  'bbc.co.uk',
  'cnn.com',
  'nytimes.com',
  'wsj.com',
  'theguardian.com',
  'washingtonpost.com',
  'businessinsider.com',
  'nvidia.com',
  'nvidia.cn',
  'openai.com',
  'anthropic.com',
]);

const EXPLICIT_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const HOST_WITH_PORT_RE = /^[a-z0-9.-]+:\d+(?:[/?#]|$)/i;

export function extractHostname(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  if (trimmed.startsWith('//')) return null;

  const hasHttpScheme = /^https?:\/\//i.test(trimmed);
  if (!hasHttpScheme && EXPLICIT_SCHEME_RE.test(trimmed) && !HOST_WITH_PORT_RE.test(trimmed)) {
    return null;
  }

  try {
    const withProto = hasHttpScheme ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (!isSafePublicHostname(host)) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

export function normalizeDomain(input: string): string | null {
  const host = extractHostname(input);
  if (!host) return null;

  const parsed = parseDomain(host, { allowPrivateDomains: true });
  const rawParsed = parseDomain(host, { allowPrivateDomains: false });
  if (!rawParsed.domain || !rawParsed.isIcann || rawParsed.isIp) {
    return null;
  }

  const rootDomain = rawParsed.domain;

  if (SHARED_HOSTING_SUFFIXES.has(rootDomain)) {
    const cleaned = host.replace(/^www\./, '');
    if (cleaned === rootDomain) return rootDomain;
    const subParts = cleaned.slice(0, cleaned.length - rootDomain.length - 1).split('.').filter(Boolean);
    const nonStrippable = subParts.filter((p) => !STRIPPABLE_PREFIX_RE.test(p));
    const chosen = nonStrippable[nonStrippable.length - 1] ?? subParts[subParts.length - 1];
    return chosen ? `${chosen}.${rootDomain}` : rootDomain;
  }

  if (parsed.domain && parsed.isIcann === false && parsed.domain !== rootDomain) {
    return parsed.domain;
  }

  return rootDomain;
}

export function cleanReferringUrl(rawUrl: string): string | null {
  const u = validatePublicHttpUrl(rawUrl);
  if (!u) return null;
  u.hash = '';
  const drop: string[] = [];
  for (const k of u.searchParams.keys()) {
    const lower = k.toLowerCase();
    if (lower.startsWith('utm_') || lower === 'fbclid' || lower === 'gclid' || lower === 'mc_cid' || lower === 'mc_eid') {
      drop.push(k);
    }
  }
  for (const k of drop) u.searchParams.delete(k);
  return u.toString();
}

export function isSameOrSubdomain(candidate: string, root: string): boolean {
  const c = (extractHostname(candidate) ?? candidate).toLowerCase();
  const r = root.toLowerCase();
  return c === r || c.endsWith(`.${r}`);
}

export function isIgnoredPlatformDomain(domain: string): boolean {
  const lower = domain.toLowerCase();
  if (IGNORED_PLATFORM_DOMAINS.has(lower)) return true;
  for (const p of IGNORED_PLATFORM_DOMAINS) {
    if (lower.endsWith(`.${p}`)) return true;
  }
  return false;
}

export function isSpamUrlPath(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  for (const re of SPAM_FULL_URL_RULES) {
    if (re.test(rawUrl)) return true;
  }
  try {
    const pathname = new URL(rawUrl).pathname;
    for (const re of SPAM_URL_PATH_RULES) {
      if (re.test(pathname)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isSpamTitle(title: string | null | undefined): boolean {
  if (!title) return false;
  for (const re of SPAM_TITLE_RULES) {
    if (re.test(title)) return true;
  }
  return false;
}

export function isSpamPageContent(text: string | null | undefined): boolean {
  if (!text) return false;
  for (const re of PARKED_OR_SPAM_HOME_RULES) {
    if (re.test(text)) return true;
  }
  return false;
}

export interface ClassificationResult {
  status: 'active' | 'unsubmittable' | 'spam';
  reason: string;
}

export function classifyBacklinkDetailed(
  domain: string,
  referringUrl?: string | null,
  referringTitle?: string | null
): ClassificationResult {
  if (SPAM_TLD_RE.test(domain)) {
    return { status: 'spam', reason: 'auto:spam_tld' };
  }
  for (const re of SPAM_DOMAIN_RULES) {
    if (re.test(domain)) {
      return { status: 'spam', reason: 'auto:spam_domain' };
    }
  }
  if (isSpamUrlPath(referringUrl)) {
    return { status: 'spam', reason: 'auto:spam_url_path' };
  }
  if (isSpamTitle(referringTitle)) {
    return { status: 'spam', reason: 'auto:spam_title' };
  }
  if (isIgnoredPlatformDomain(domain)) {
    return { status: 'unsubmittable', reason: 'auto:unsubmittable_platform' };
  }
  return { status: 'active', reason: '' };
}

export function classifyBacklinkDomain(
  domain: string,
  referringUrl?: string | null,
  referringTitle?: string | null
): 'active' | 'unsubmittable' | 'spam' {
  return classifyBacklinkDetailed(domain, referringUrl, referringTitle).status;
}

export function buildEntryUrl(domain: string, submitUrlHint: string | null | undefined): string {
  if (submitUrlHint) {
    const valid = validatePublicHttpUrl(submitUrlHint);
    if (valid) return valid.toString();
  }
  return `https://${domain}/`;
}
