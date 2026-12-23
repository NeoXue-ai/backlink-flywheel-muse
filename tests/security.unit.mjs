import { registerHooks } from 'node:module';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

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

const net = await import('../src/lib/net.ts');
const domain = await import('../src/lib/domain.ts');
const snowball = await import('../src/lib/snowball.ts');
const adminUi = await import('../src/admin-ui.ts');
const workerEntry = await import('../src/index.ts');

describe('F-02: Host, IP, URL validation & SSRF redirect protection', () => {
  it('rejects single-label, IP literals (dotted/decimal/hex/octal/IPv6), and internal suffixes', () => {
    const unsafeHosts = [
      'localhost',
      'intranet',
      'foo.internal',
      'localhost.localdomain',
      'host.docker.internal',
      'metadata.google.internal',
      'intranet.corp',
      'printer.local',
      'router.lan',
      'box.home.arpa',
      'dev.test',
      '127.0.0.1',
      '169.254.169.254',
      '10.0.0.1',
      '2130706433',
      '0x7f000001',
      '0x7f.0.0.1',
      '0177.0.0.1',
      '127.1',
      '[::1]',
      '::1',
      'fe80::1',
    ];
    for (const h of unsafeHosts) {
      assert.equal(net.isSafePublicHostname(h), false, `expected unsafe host to be rejected: ${h}`);
      assert.equal(domain.normalizeDomain(h), null, `expected normalizeDomain to reject: ${h}`);
      assert.equal(domain.normalizeDomain(`https://${h}/path`), null, `expected URL normalizeDomain to reject: ${h}`);
    }

    const safeHosts = [
      'toolify.ai',
      'en.topai.tools',
      'myproj.github.io',
      'app.vercel.app',
      '10015.io',
      'ainote.tw',
      'seconddir.example.com',
    ];
    for (const h of safeHosts) {
      assert.equal(net.isSafePublicHostname(h), true, `expected safe host to pass: ${h}`);
      assert.ok(domain.normalizeDomain(`https://${h}/page`), `expected normalizeDomain to accept: ${h}`);
    }
  });

  it('rejects protocol-relative, non-http(s), credentialed, and non-default port URLs', () => {
    const badUrls = [
      '//evil.com/x',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://example.com/file',
      'mailto:user@example.com',
      'https://user:pass@example.com/',
      'https://example.com:8443/admin',
      'http://example.com:8080/',
      'http://127.0.0.1/',
      'http://169.254.169.254/latest/meta-data/',
      'http://[::1]/',
      'http://0x7f000001/',
      'http://2130706433/',
      'http://0177.0.0.1/',
      'https://foo.internal/',
      'https://example.com/' + 'a'.repeat(2050),
    ];
    for (const u of badUrls) {
      assert.equal(net.validatePublicHttpUrl(u), null, `expected validatePublicHttpUrl to reject: ${u}`);
      assert.equal(domain.cleanReferringUrl(u), null, `expected cleanReferringUrl to reject: ${u}`);
    }

    assert.equal(
      domain.cleanReferringUrl('https://en.topai.tools/t/demo?utm_source=x&ok=1#frag'),
      'https://en.topai.tools/t/demo?ok=1'
    );
  });

  it('blocks all private, loopback, link-local, CGNAT, multicast, and reserved IPv4 & IPv6 ranges', () => {
    const blockedIps = [
      '0.0.0.0',
      '0.1.2.3',
      '10.0.0.1',
      '10.255.255.255',
      '100.64.0.1',
      '100.127.255.254',
      '127.0.0.1',
      '127.255.255.254',
      '169.254.169.254',
      '172.16.0.1',
      '172.31.255.254',
      '192.0.0.1',
      '192.0.2.1',
      '192.168.0.1',
      '192.168.255.254',
      '198.18.0.1',
      '198.51.100.1',
      '203.0.113.1',
      '224.0.0.1',
      '240.0.0.1',
      '255.255.255.255',
      '::',
      '::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
      '::ffff:10.0.0.1',
      '64:ff9b::10.0.0.1',
      '100::1',
      '2001::1',
      '2001:2::1',
      '2001:db8::1',
      '2002:7f00:0001::1',
      'fc00::1',
      'fd12:3456::1',
      'fe80::1',
      'fec0::1',
      'ff02::1',
      'not-an-ip',
    ];
    for (const ip of blockedIps) {
      assert.equal(net.isBlockedIp(ip), true, `expected blocked IP: ${ip}`);
    }

    const publicIps = [
      '1.1.1.1',
      '8.8.8.8',
      '93.184.216.34',
      '172.15.255.255',
      '172.32.0.1',
      '100.63.255.255',
      '100.128.0.1',
      '2606:4700:4700::1111',
      '2606:2800:220:1:248:1893:25c8:1946',
      '2001:4860:4860::8888',
    ];
    for (const ip of publicIps) {
      assert.equal(net.isBlockedIp(ip), false, `expected public IP to be allowed: ${ip}`);
    }
  });

  it('stops fetchBoundedText before fetching private DNS targets and blocks unsafe 302 redirects at hop 1', async () => {
    // Case 1: Host resolves to mixed public + private IP -> never calls fetchImpl
    let fetchedUrls = [];
    const resPrivateDns = await snowball.fetchBoundedText('https://rebind.example.com/', 128_000, 4000, {
      resolveHost: async () => ['93.184.216.34', '169.254.169.254'],
      fetchImpl: async (input) => {
        fetchedUrls.push(String(input));
        return new Response('should never run', { status: 200 });
      },
    });
    assert.equal(resPrivateDns, null);
    assert.deepEqual(fetchedUrls, []);

    // Case 2: Public host 302 redirects to internal IP / internal domain -> stops at hop 1, never fetches target
    for (const badTarget of [
      'http://169.254.169.254/latest/meta-data/',
      'http://127.0.0.1/secret',
      'https://metadata.google.internal/computeMetadata/v1/',
      'https://public-privdns.example.com/internal',
      'https://toolify.ai:8443/admin',
      'file:///etc/passwd',
    ]) {
      fetchedUrls = [];
      const res = await snowball.fetchBoundedText('https://attacker.example.com/', 128_000, 4000, {
        resolveHost: async (host) => {
          if (host === 'attacker.example.com') return ['93.184.216.34'];
          if (host === 'public-privdns.example.com') return ['10.0.0.8'];
          return ['93.184.216.34'];
        },
        fetchImpl: async (input, init) => {
          assert.equal(init?.redirect, 'manual');
          fetchedUrls.push(String(input));
          return new Response(null, { status: 302, headers: { location: badTarget } });
        },
      });
      assert.equal(res, null, `expected redirect to ${badTarget} to be blocked`);
      assert.deepEqual(fetchedUrls, ['https://attacker.example.com/']);
    }

    // Case 3: Exceeding 3 redirects is rejected
    fetchedUrls = [];
    const resTooMany = await snowball.fetchBoundedText('https://hop0.example.com/', 128_000, 4000, {
      resolveHost: async () => ['93.184.216.34'],
      fetchImpl: async (input) => {
        fetchedUrls.push(String(input));
        const idx = fetchedUrls.length;
        return new Response(null, { status: 302, headers: { location: `https://hop${idx}.example.com/` } });
      },
    });
    assert.equal(resTooMany, null);
    assert.equal(fetchedUrls.length, 4); // initial + 3 hops max, rejects 4th redirect

    // Case 4: Valid 2-hop public redirect succeeds and safely truncates body exceeding maxBytes
    fetchedUrls = [];
    const resOk = await snowball.fetchBoundedText('https://start.example.com/', 32, 4000, {
      resolveHost: async () => ['93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946'],
      fetchImpl: async (input) => {
        const u = String(input);
        fetchedUrls.push(u);
        if (u === 'https://start.example.com/') {
          return new Response(null, { status: 301, headers: { location: '/step1' } });
        }
        if (u === 'https://start.example.com/step1') {
          return new Response(null, { status: 302, headers: { location: 'https://final.example.com/home' } });
        }
        return new Response('A'.repeat(100), { status: 200 });
      },
    });
    assert.ok(resOk);
    assert.equal(resOk.ok, true);
    assert.equal(resOk.finalUrl, 'https://final.example.com/home');
    assert.equal(resOk.text, 'A'.repeat(32));
    assert.equal(fetchedUrls.length, 3);
  });
});

describe('F-03 & F-04: Non-local HTTP -> HTTPS redirect & HSTS header', () => {
  it('redirects plaintext http:// on non-local host with 301, emits HSTS on https://, and avoids local dev loop', async () => {
    const httpRes = await workerEntry.default.fetch(
      new Request('http://hub.example.com/health?x=1', {
        headers: { 'cf-connecting-ip': '203.0.113.10' },
      }),
      {},
      {}
    );
    assert.equal(httpRes.status, 301);
    assert.equal(httpRes.headers.get('location'), 'https://hub.example.com/health?x=1');
    assert.equal(httpRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(httpRes.headers.get('x-content-type-options'), 'nosniff');

    const httpsRes = await workerEntry.default.fetch(
      new Request('https://hub.example.com/health', {
        headers: { 'cf-connecting-ip': '203.0.113.10' },
      }),
      {},
      {}
    );
    assert.equal(httpsRes.status, 200);
    assert.match(httpsRes.headers.get('strict-transport-security') ?? '', /max-age=15552000/);
    assert.match(httpsRes.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);

    // Local wrangler dev proxy sends cf-connecting-ip: 127.0.0.1 even when custom_domain rewrites req.url
    const localDevRes = await workerEntry.default.fetch(
      new Request('http://hub.example.com/health', {
        headers: { 'cf-connecting-ip': '127.0.0.1' },
      }),
      {},
      {}
    );
    assert.equal(localDevRes.status, 200);
  });
});

describe('F-05, F-06, F-07: Admin UI script safety checks', () => {
  it('removes copyNewWorkerUrl, internal hints, blocks unsafe hrefs, and clears one-time token on logout', async () => {
    assert.equal(adminUi.ADMIN_HTML.includes('copyNewWorkerUrl'), false);
    assert.equal(adminUi.ADMIN_HTML.includes('/mcp?token='), false);
    assert.equal(adminUi.ADMIN_HTML.includes('ADMIN_TOKEN'), false);
    assert.equal(adminUi.ADMIN_HTML.includes('bfw_'), false);

    const scriptMatch = adminUi.ADMIN_HTML.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch, 'expected inline script in ADMIN_HTML');

    const elements = new Map();
    const makeEl = (id) => {
      const classes = new Set();
      return {
        id,
        value: '',
        type: id === 'tokenInput' ? 'password' : '',
        textContent: id === 'btnLogin' ? '登录' : '',
        innerHTML: '',
        className: '',
        disabled: false,
        dataset: {},
        style: {},
        attrs: {},
        setAttribute: function (k, v) { this.attrs[k] = String(v); },
        classList: {
          add: (...cls) => cls.forEach((c) => classes.add(c)),
          remove: (...cls) => cls.forEach((c) => classes.delete(c)),
          contains: (c) => classes.has(c),
          toggle: (c, force) => {
            if (force === undefined) {
              if (classes.has(c)) classes.delete(c);
              else classes.add(c);
            } else if (force) {
              classes.add(c);
            } else {
              classes.delete(c);
            }
          },
        },
      };
    };
    const store = new Map();
    const rootAttrs = {};
    const sandbox = {
      URL,
      setTimeout,
      clearTimeout,
      localStorage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      },
      document: {
        documentElement: {
          setAttribute: (k, v) => { rootAttrs[k] = String(v); },
          getAttribute: (k) => rootAttrs[k] ?? null,
        },
        getElementById: (id) => {
          if (!elements.has(id)) elements.set(id, makeEl(id));
          return elements.get(id);
        },
      },
      window: {},
      location: { origin: 'https://hub.example.com' },
      fetch: async (path) => {
        if (path === '/admin/stats') {
          return new Response(JSON.stringify({
            active_backlinks: 1,
            spam_backlinks: 0,
            unsubmittable_backlinks: 0,
            active_directories: 1,
            seeds: { ready: 0, leased: 0, done: 1 },
            active_workers: 1,
          }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        return new Response(JSON.stringify({ items: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
      },
    };
    vm.createContext(sandbox);
    vm.runInContext(scriptMatch[1], sandbox);

    // F-06: safeHttpUrl & renderSafeLink reject //evil.com and javascript:
    assert.equal(sandbox.safeHttpUrl('//evil.com/x'), null);
    assert.equal(sandbox.safeHttpUrl('javascript:alert(1)'), null);
    assert.equal(sandbox.safeHttpUrl('data:text/html,hi'), null);
    assert.equal(sandbox.safeHttpUrl('https://topai.tools/t/demo'), 'https://topai.tools/t/demo');

    const evilRendered = sandbox.renderSafeLink('//evil.com/x', '//evil.com/x');
    assert.equal(evilRendered.includes('<a '), false);
    assert.equal(evilRendered, '<span>//evil.com/x</span>');

    const jsRendered = sandbox.renderSafeLink('javascript:alert(1)', 'click');
    assert.equal(jsRendered.includes('<a '), false);

    const safeRendered = sandbox.renderSafeLink('https://topai.tools/', 'https://topai.tools/');
    assert.ok(safeRendered.includes('<a href="https://topai.tools/"'));
    assert.ok(safeRendered.includes('rel="noopener noreferrer"'));

    // Pagination & sorting check on 250 items (100/page -> 3 pages)
    vm.runInContext(`
      cachedItems = Array.from({ length: 250 }, (_, idx) => ({
        backlink_domain_id: idx + 1,
        domain: 'site-' + String(idx + 1).padStart(3, '0') + '.com',
        entry_url: 'https://site-' + String(idx + 1).padStart(3, '0') + '.com/',
        dr: idx % 100,
        co_occurrence: (idx % 5) + 1,
        last_seen_at: '2026-12-16T07:00:00.000Z',
        notes: ''
      }));
      document.getElementById('statusFilter').value = 'active';
      document.getElementById('searchDomain').value = '';
      renderBacklinks();
    `, sandbox);
    assert.equal(sandbox.document.getElementById('pageIndicator').textContent, '1 / 3');
    assert.equal(sandbox.document.getElementById('btnPrevPage').disabled, true);
    assert.equal(sandbox.document.getElementById('btnNextPage').disabled, false);
    sandbox.changeBacklinkPage(2);
    assert.equal(sandbox.document.getElementById('pageIndicator').textContent, '3 / 3');
    assert.equal(sandbox.document.getElementById('btnNextPage').disabled, true);

    // Theme toggle persists light <-> dark on documentElement
    const initTheme = rootAttrs['data-theme'];
    sandbox.toggleTheme();
    assert.equal(rootAttrs['data-theme'], initTheme === 'dark' ? 'light' : 'dark');
    sandbox.toggleTheme();
    assert.equal(rootAttrs['data-theme'], initTheme);

    // Regression: toggleTokenVisibility switches password <-> text, and admin login always restores btnLogin
    sandbox.document.getElementById('tokenInput').type = 'password';
    sandbox.toggleTokenVisibility();
    assert.equal(sandbox.document.getElementById('tokenInput').type, 'text');
    sandbox.toggleTokenVisibility();
    assert.equal(sandbox.document.getElementById('tokenInput').type, 'password');

    sandbox.document.getElementById('tokenInput').value = 'test-admin-token';
    await sandbox.login();
    assert.equal(sandbox.document.getElementById('btnLogin').disabled, false);
    assert.equal(sandbox.document.getElementById('btnLogin').textContent, '登录');

    // F-07: logout clears one-time provisioned token DOM & state
    const preEl = sandbox.document.getElementById('newWorkerPre');
    const boxEl = sandbox.document.getElementById('newWorkerBox');
    preEl.textContent = '{"mcpServers":{"backlink-flywheel":{"headers":{"Authorization":"Bearer bfw_secret"}}}}';
    boxEl.classList.remove('hide');
    vm.runInContext('lastProvisionedWorker = { name: "muse-99", token: "bfw_secret" };', sandbox);

    sandbox.logout();

    assert.equal(preEl.textContent, '');
    assert.equal(boxEl.classList.contains('hide'), true);
    assert.equal(vm.runInContext('lastProvisionedWorker', sandbox), null);

    // Submitter UI safety: unsafe proof_url / submit_url never render clickable anchors, reciprocal badge escapes HTML
    vm.runInContext(`
      cachedSubmissions = [{
        id: 7,
        project_name: 'MyApp',
        project_domain: 'myapp.ai',
        backlink_domain: 'dir.tools',
        backlink_dr: 65,
        status: 'needs_reciprocal',
        pricing_tag: 'reciprocal',
        domain_pricing_type: 'reciprocal',
        domain_pricing_note: '',
        proof_url: 'javascript:alert(1)',
        submit_url: '//evil.com/submit',
        entry_url: 'https://dir.tools/submit',
        reciprocal_note: '<a href="https://dir.tools">Badge</a>',
        fail_reason: '',
        submitted_by: 'poster-01',
        updated_at: '2026-12-17T00:00:00.000Z'
      }];
      renderSubmissions();
    `, sandbox);
    const subHtml = sandbox.document.getElementById('tbSubmissions').innerHTML;
    assert.equal(subHtml.includes('javascript:alert'), false);
    assert.equal(subHtml.includes('href="//evil.com'), false);
    assert.equal(subHtml.includes('&lt;a href=&quot;https://dir.tools&quot;&gt;Badge&lt;/a&gt;'), true);
    assert.equal(subHtml.includes('互换友链'), true);
    assert.equal(subHtml.includes('待挂友链'), true);
  });
});
