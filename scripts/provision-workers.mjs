#!/usr/bin/env node
/**
 * Batch-provision per-account Muse MCP configs from the central hub.
 * Usage:
 *   HUB_URL=https://hub.example.com \
 *   ADMIN_TOKEN=<your-admin-token> \
 *   node scripts/provision-workers.mjs --count 15 --prefix muse --role collector
 *
 *   # Provision dedicated backlink submitter Muse accounts:
 *   node scripts/provision-workers.mjs --count 5 --prefix poster --role submitter
 */
const hubUrl = (process.env.HUB_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
const adminToken = process.env.ADMIN_TOKEN;

if (!adminToken) {
  console.error('Missing ADMIN_TOKEN env var.');
  process.exit(1);
}

const args = process.argv.slice(2);
const countIdx = args.indexOf('--count');
const prefixIdx = args.indexOf('--prefix');
const roleIdx = args.indexOf('--role');
const role = roleIdx !== -1 ? args[roleIdx + 1] : 'collector';
if (!['collector', 'submitter', 'both'].includes(role)) {
  console.error('Invalid --role (must be collector, submitter, or both).');
  process.exit(1);
}
const count = countIdx !== -1 ? Number(args[countIdx + 1]) : 12;
const prefix = prefixIdx !== -1 ? args[prefixIdx + 1] : role === 'submitter' ? 'poster' : 'muse';

const res = await fetch(`${hubUrl}/admin/workers`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`,
  },
  body: JSON.stringify({ prefix, count, role }),
});

const data = await res.json();
if (!res.ok) {
  console.error('Provision failed:', data);
  process.exit(1);
}

console.log(JSON.stringify(data, null, 2));
