import { parse as parseDomain } from 'tldts';

export const MAX_URL_LENGTH = 2048;

const BLOCKED_INTERNAL_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.localdomain',
  '.home.arpa',
  '.arpa',
  '.corp',
  '.lan',
  '.localnet',
  '.intranet',
  '.home',
  '.private',
  '.invalid',
  '.test',
];

const HOSTNAME_RE = /^[a-z0-9.-]+$/;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const NUMERIC_OR_HEX_LABEL_RE = /^(?:0x[0-9a-f]+|\d+)$/i;

export function isIpLiteralHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  if (host.includes(':') || host.startsWith('[') || host.endsWith(']')) {
    return true;
  }
  const labels = host.split('.');
  // Reject standard dotted IPv4 as well as decimal, hex, octal, and shorthand IPv4 literals
  if (labels.length >= 1 && labels.length <= 4 && labels.every((part) => NUMERIC_OR_HEX_LABEL_RE.test(part))) {
    return true;
  }
  return false;
}

export function isSafePublicHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host || host.length > 253 || !host.includes('.')) {
    return false;
  }
  if (host === 'localhost') return false;
  if (isIpLiteralHostname(host)) return false;
  if (!HOSTNAME_RE.test(host)) return false;

  const labels = host.split('.');
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (!LABEL_RE.test(label)) return false;
  }

  for (const suffix of BLOCKED_INTERNAL_SUFFIXES) {
    if (host.endsWith(suffix)) return false;
  }

  // Verify TLD is a recognized ICANN public suffix (blocks .internal, .corp, .cluster, etc.)
  const parsed = parseDomain(host, { allowPrivateDomains: false });
  if (parsed.isIp || !parsed.isIcann || !parsed.domain) {
    return false;
  }

  return true;
}

export function validatePublicHttpUrl(rawUrl: string): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  if (trimmed.startsWith('//')) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (
    parsed.port !== '' &&
    !((parsed.protocol === 'http:' && parsed.port === '80') || (parsed.protocol === 'https:' && parsed.port === '443'))
  ) {
    return null;
  }
  if (!isSafePublicHostname(parsed.hostname)) {
    return null;
  }
  return parsed;
}

function parseIpv4ToUint32(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    result = ((result << 8) | n) >>> 0;
  }
  return result;
}

export function isBlockedIpv4(ip: string): boolean {
  const n = parseIpv4ToUint32(ip);
  if (n === null) return true;

  const checks: Array<[number, number]> = [
    [0xff000000, 0x00000000], // 0.0.0.0/8 (unspecified / current network)
    [0xff000000, 0x0a000000], // 10.0.0.0/8 (RFC 1918)
    [0xffc00000, 0x64400000], // 100.64.0.0/10 (RFC 6598 CGNAT)
    [0xff000000, 0x7f000000], // 127.0.0.0/8 (loopback)
    [0xffff0000, 0xa9fe0000], // 169.254.0.0/16 (link-local & cloud metadata)
    [0xfff00000, 0xac100000], // 172.16.0.0/12 (RFC 1918)
    [0xffffff00, 0xc0000000], // 192.0.0.0/24 (IETF protocol assignments)
    [0xffffff00, 0xc0000200], // 192.0.2.0/24 (TEST-NET-1)
    [0xffffff00, 0xc0586300], // 192.88.99.0/24 (6to4 relay)
    [0xffff0000, 0xc0a80000], // 192.168.0.0/16 (RFC 1918)
    [0xfffe0000, 0xc6120000], // 198.18.0.0/15 (benchmarking)
    [0xffffff00, 0xc6336400], // 198.51.100.0/24 (TEST-NET-2)
    [0xffffff00, 0xcb007100], // 203.0.113.0/24 (TEST-NET-3)
    [0xf0000000, 0xe0000000], // 224.0.0.0/4 (multicast)
    [0xf0000000, 0xf0000000], // 240.0.0.0/4 (reserved + broadcast)
  ];

  for (const [mask, network] of checks) {
    if (((n & mask) >>> 0) === network) return true;
  }
  return false;
}

function parseIpv6ToGroups(rawIp: string): number[] | null {
  let ip = rawIp.trim().toLowerCase();
  if (ip.startsWith('[') && ip.endsWith(']')) {
    ip = ip.slice(1, -1);
  }
  if (!ip || ip.includes('%')) return null;

  // Handle IPv4-embedded suffix (e.g. ::ffff:127.0.0.1)
  const lastColon = ip.lastIndexOf(':');
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes('.')) {
    const v4 = parseIpv4ToUint32(ip.slice(lastColon + 1));
    if (v4 === null) return null;
    const hi = ((v4 >>> 16) & 0xffff).toString(16);
    const lo = (v4 & 0xffff).toString(16);
    ip = `${ip.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseSegment = (segment: string): number[] | null => {
    if (segment === '') return [];
    const parts = segment.split(':');
    const out: number[] = [];
    for (const part of parts) {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      out.push(parseInt(part, 16));
    }
    return out;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSegment(doubleColonParts[0]);
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseSegment(doubleColonParts[0]);
  const right = parseSegment(doubleColonParts[1]);
  if (!left || !right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

export function isBlockedIpv6(ip: string): boolean {
  const g = parseIpv6ToGroups(ip);
  if (!g) return true;

  // Fail closed: allow ONLY native global unicast 2000::/3
  // This automatically blocks ::/128, ::1/128, ::ffff:0:0/96, 64:ff9b::/96,
  // 100::/64, fc00::/7, fe80::/10, fec0::/10, ff00::/8, and reserved ranges.
  if ((g[0] & 0xe000) !== 0x2000) {
    return true;
  }

  // Block special-purpose prefixes inside 2000::/3
  if (g[0] === 0x2001) {
    if (g[1] === 0x0000) return true; // 2001::/32 (Teredo)
    if (g[1] === 0x0002 && g[2] === 0x0000) return true; // 2001:2::/48 (benchmarking)
    if ((g[1] & 0xfff0) === 0x0010) return true; // 2001:10::/28 (ORCHID)
    if ((g[1] & 0xfff0) === 0x0020) return true; // 2001:20::/28 (ORCHIDv2)
    if (g[1] === 0x0db8) return true; // 2001:db8::/32 (documentation)
  }
  if (g[0] === 0x2002) {
    return true; // 2002::/16 (6to4 embeds arbitrary IPv4)
  }

  return false;
}

export function isBlockedIp(ip: string): boolean {
  const trimmed = ip.trim();
  if (!trimmed) return true;
  if (trimmed.includes(':')) {
    return isBlockedIpv6(trimmed);
  }
  return isBlockedIpv4(trimmed);
}

interface DohAnswer {
  type?: number;
  data?: string;
}

interface DohResponse {
  Status?: number;
  Answer?: DohAnswer[];
}

export type DnsResolver = (hostname: string) => Promise<string[] | null>;

async function queryDohRecord(
  hostname: string,
  rrType: 'A' | 'AAAA',
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<string[] | null> {
  try {
    const res = await fetchImpl(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${rrType}`,
      {
        method: 'GET',
        // workerd rejects redirect: 'error'; use 'manual' and strictly require HTTP 200
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          accept: 'application/dns-json',
        },
      }
    );
    if (res.status !== 200) {
      await res.body?.cancel();
      return null;
    }
    const data = (await res.json()) as DohResponse;
    if (typeof data.Status !== 'number') return null;
    // Status 0 = NOERROR; NXDOMAIN (3) / SERVFAIL (2) etc. have no valid answers
    if (data.Status !== 0) return [];
    const expectedType = rrType === 'A' ? 1 : 28;
    const ips: string[] = [];
    for (const ans of data.Answer ?? []) {
      if (ans.type === expectedType && typeof ans.data === 'string' && ans.data.trim()) {
        ips.push(ans.data.trim());
      }
    }
    return ips;
  } catch {
    return null;
  }
}

export async function resolveHostIpsViaDoh(
  hostname: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 2500
): Promise<string[] | null> {
  const [v4, v6] = await Promise.all([
    queryDohRecord(hostname, 'A', fetchImpl, timeoutMs),
    queryDohRecord(hostname, 'AAAA', fetchImpl, timeoutMs),
  ]);
  // Fail closed if either query errored (prevents hiding private AAAA via error)
  if (v4 === null || v6 === null) return null;
  const all = [...v4, ...v6];
  return all.length > 0 ? all : null;
}

export async function isSafeResolvedPublicHost(
  hostname: string,
  resolveHost: DnsResolver = (host) => resolveHostIpsViaDoh(host)
): Promise<boolean> {
  if (!isSafePublicHostname(hostname)) return false;
  const ips = await resolveHost(hostname);
  if (!ips || ips.length === 0) return false;
  for (const ip of ips) {
    if (isBlockedIp(ip)) return false;
  }
  return true;
}
