# Backlink Flywheel Muse

**English** | [简体中文](./README_CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![MCP](https://img.shields.io/badge/Protocol-Streamable%20HTTP%20MCP-0f172a)](https://modelcontextprotocol.io/)

> Turn 1 or 10+ **Muse** AI browser accounts into a 24/7 **Backlink Mining + Auto-Submission Flywheel**, coordinated by a free Cloudflare Workers + D1 central hub via MCP.

---

## What Problem Does This Solve?

Building backlinks for indie products, SaaS, or niche tools usually breaks down into two repetitive jobs:
1. **Finding real directories that actually accept submissions** (not outdated spreadsheets or dead PBN link farms).
2. **Submitting your sites steadily every day** without getting flagged for spam bursts or repeatedly hitting paid-only paywalls.

If you have multiple **Muse** accounts (or any AI browser agent that supports Streamable HTTP MCP), running them independently causes chaos: accounts crawl the same directories, check the same domains on Ahrefs, waste time on spam PBN sites, and submit duplicate or paid listings.

**Backlink Flywheel Muse** is the central brain sitting in the middle:
- **Muse accounts only do browser work** (open pages, copy links, fill submission forms).
- **This Hub handles everything else automatically**: atomic task distribution, zero duplication across accounts, 5-layer spam filtering, live HTML `Dofollow` verification, directory snowballing, multi-site daily quotas, and a web console to track every link and submission proof.

---

## How the Dual Flywheel Works (30-Second Overview)

```mermaid
flowchart LR
  subgraph Loop1["Loop 1: Mine Backlinks (Muse Collectors)"]
    D["1. Seed Directory<br/>(e.g. toolify.ai/new)"] --> S["2. Extract Newly<br/>Submitted Products"]
    S --> A["3. Check Backlinks via<br/>Ahrefs Free Checker"]
    A --> C["4. Hub Auto-Cleans Spam<br/>+ Checks Dofollow"]
    C -->|"Clean real directories (DR >= 10)<br/>auto-enrolled back into queue"| D
  end

  subgraph Loop2["Loop 2: Publish Backlinks (Muse Submitters)"]
    C --> P["5. Claim Unsubmitted Sites<br/>(Max 5/day per project)"]
    P --> F["6. Fill Form & Submit<br/>(Skip Paid / Tag Reciprocal)"]
    F -->|"Save real submit URL &<br/>paid/reciprocal tags globally"| P
  end
```

### Loop 1 — Backlink Mining (`collector` accounts)
1. You feed **just 1 starting directory** (for example, `https://www.toolify.ai/new`).
2. Collector Muse accounts call `claim_work`, grab a directory, open it in the browser, and extract the 10–20 newest product websites.
3. The Hub deduplicates those websites globally and immediately hands each Muse account 5 fresh sites with their **Ahrefs Free Backlink Checker** URLs.
4. Muse opens each Ahrefs page and submits all raw referring URLs + DR back to the Hub — **Muse does zero filtering**.
5. The Hub automatically:
   - Strips spam PBN TLDs (`.shop`, `.site`, `.online`, `.xyz`, etc.), link-selling domains, hacked `/all/1070/3.html` paths, spam titles, and unsubmittable giants (GitHub, Reddit, Forbes, NVIDIA, etc.);
   - Probes clean referring domains (`DR >= 10`) in the background and **auto-enrolls real directories** back into the crawl queue (snowballing from 1 directory into hundreds);
   - Fetches actual referring pages in the background to verify **`Dofollow` vs `Nofollow`**.

### Loop 2 — Backlink Publishing (`submitter` accounts)
1. You add your own websites in the console (`Projects` / 我的网站) with tagline, description, email, logo/screenshot, and a daily cap (default **5 successful submissions/day per site**, UTC+8).
2. Submitter Muse accounts call `claim_submission_tasks`, receive your site profile + 1–3 unsubmitted target directories, and submit them in the browser.
3. Every submission feeds back into the shared pool:
   - **Paid-only directory** → skipped and marked `paid` globally so none of your other sites ever waste time on it again.
   - **Reciprocal-badge directory** → submitted normally and tagged `reciprocal` with the exact badge HTML saved (if hard-blocked until badge is placed, saved as `needs_reciprocal` so you can add the badge and click "Retry" later).
   - **Real submission page URL** → saved globally as `submit_url_hint` so your 2nd and 3rd projects jump straight to the submit form.

> You can start with **just 1 Muse account** to test the whole loop, then scale to 5–15+ accounts anytime.

---

## Built-In Web Console

Opening your deployed Hub URL (`https://<your-worker-url>/`) gives you a single-page console (sign in with `ADMIN_TOKEN`, supports dark/light mode):

| Tab | What You Do Here |
| --- | --- |
| **外链库 (Backlinks)** | Browse cleaned domains, filter by **Dofollow / Nofollow**, **Free / Reciprocal / Paid**, **Co-occurrence**, and **Min DR**; trigger spam clean or Dofollow check; copy URLs or export CSV; audit/restore auto-blocked spam. |
| **我的网站 (Projects)** | Add & edit your target websites, configure per-site `daily_target` (default `5/day`), `min_dr`, copy/logo/screenshots, and watch today's progress bar (e.g. `3 / 5`). |
| **发链记录 (Submissions)** | Inspect every submission across all sites with filters (Today / 7d / All, Live / Submitted / Needs Reciprocal / Paid Skipped / Failed), open proof URLs, copy reciprocal badge HTML, reset for retry, or export CSV. |
| **导航站 (Directories)** | Add seed directories manually, trigger snowball probing, view active crawl leases, or remove non-directories in 1 click. |
| **账号 (Accounts)** | Issue isolated tokens for **Collector (`collector`)**, **Submitter (`submitter`)**, or **Both (`both`)** accounts, copy ready-to-paste Muse onboarding prompts, track per-account output, or revoke tokens instantly. |

---

## Step-by-Step Deployment Guide (Cloudflare Free Tier)

You **do not need a custom domain** — Cloudflare gives you a free `*.workers.dev` HTTPS URL out of the box (custom domains are optional).

### Prerequisites
- Node.js `>= 20` and `pnpm` (`npm install -g pnpm`)
- A free [Cloudflare](https://dash.cloudflare.com/) account

### Step 1: Clone & Install

```bash
git clone https://github.com/NeoXue-ai/backlink-flywheel-muse.git
cd backlink-flywheel-muse
pnpm install
```

### Step 2: Log In to Cloudflare & Create the D1 Database

```bash
npx wrangler login
npx wrangler d1 create backlink-flywheel-db
```

Wrangler will print a snippet like this — copy the `database_id` UUID:

```jsonc
{
  "binding": "DB",
  "database_name": "backlink-flywheel-db",
  "database_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
}
```

### Step 3: Create Your Local `wrangler.jsonc`

```bash
cp wrangler.example.jsonc wrangler.jsonc
```

Open `wrangler.jsonc` and replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` with the UUID from Step 2.  
*(Optional: if you own a domain on Cloudflare, uncomment the `"routes"` block to bind e.g. `hub.yourdomain.com`. Both `wrangler.jsonc` and `.dev.vars` are gitignored so your config never leaks.)*

### Step 4: Apply Database Migrations

```bash
pnpm db:migrate:remote
```

This creates all tables across migrations `0001` through `0004`.

### Step 5: Generate & Upload Your Admin Secret

Generate a strong password (this is what you use to log into the web console):

```bash
openssl rand -hex 24
```

Save it somewhere safe, then store it as a Cloudflare Worker secret:

```bash
npx wrangler secret put ADMIN_TOKEN
# Paste the generated token when prompted
```

### Step 6: Deploy

```bash
pnpm run deploy
```

Wrangler prints your live URL (e.g. `https://backlink-flywheel-muse.<your-subdomain>.workers.dev`).  
Open it in your browser and paste your `ADMIN_TOKEN` to enter the console!

---

## Step-by-Step: Run Your First Muse Account

> **Important**: Because Muse enforces indirect prompt-injection protection, this Hub's `/mcp` endpoint returns **pure JSON data only** (zero server-side instructions). Connecting MCP only gives Muse the tools — **you send the execution prompt directly to Muse to start running**.

### A. Start Mining Backlinks (Collector Account)

1. **Add 1 seed directory**: Open the console → **导航站 (Directories)** tab → paste `https://www.toolify.ai/new` → click **Add**.
2. **Create a collector account**: Go to **账号 (Accounts)** tab → select role **采集号 (`collector`)** → enter `muse-01` → click **签发 (Issue)** → click **复制接入提示词 (Copy Onboarding Prompt)**.
3. **Connect MCP in Muse**: Paste that onboarding prompt into Muse (or paste the JSON config into Muse's MCP settings). It looks like:
   ```text
   Help me connect a remote HTTP MCP server named `backlink-flywheel`, URL `https://<your-hub>/mcp`, with header `Authorization: Bearer <your_bfw_token>`. After connecting, verify that you can see the 3 tools: `claim_work`, `submit_directory_sites`, `submit_backlinks`.
   ```
   *(Chinese ready-to-copy version: [Prompt/接入MCP提示词.md](./Prompt/接入MCP提示词.md))*
4. **Start the mining loop**: Once Muse confirms the 3 tools are visible, send the full collector prompt from **[Prompt/接入后执行提示词.md](./Prompt/接入后执行提示词.md)** (details in [MUSE_SOP.md](./MUSE_SOP.md)).
5. Refresh the console's **外链库 (Backlinks)** tab — within a few minutes you'll see cleaned backlinks, Dofollow tags, and new auto-snowballed directories rolling in.

### B. Start Auto-Submitting Backlinks (Submitter Account)

1. **Add your website**: Go to **我的网站 (Projects)** tab → click **+ 添加网站** → fill in your site URL, tagline, description, contact email, categories, logo/screenshot URL, and `daily_target` (default `5`).
2. **Create a submitter account**: Go to **账号 (Accounts)** tab → select role **发链号 (`submitter`)** → enter `poster-01` → click **签发** → click **复制接入提示词**.
3. **Connect MCP in Muse**: Send the onboarding prompt to your submitter Muse account and confirm it sees `list_projects`, `claim_submission_tasks`, and `report_submission` ([Prompt/发链号接入MCP提示词.md](./Prompt/发链号接入MCP提示词.md)).
4. **Start the submission loop**: Send the full submitter prompt from **[Prompt/发链号执行提示词.md](./Prompt/发链号执行提示词.md)** (details in [MUSE_SUBMITTER_SOP.md](./MUSE_SUBMITTER_SOP.md)).
5. Track daily completion (`3 / 5`, `已达标`) in **我的网站** and inspect every proof link / reciprocal badge requirement in **发链记录 (Submissions)**.

### Batch-Provisioning 10+ Accounts via CLI (Optional)

```bash
export HUB_URL="https://<your-hub>"
export ADMIN_TOKEN="<your-admin-token>"

# Create 10 collectors + 5 submitters
node scripts/provision-workers.mjs --count 10 --prefix muse --role collector > collectors.local.json
node scripts/provision-workers.mjs --count 5 --prefix poster --role submitter > submitters.local.json
```

---

## Configuration (`wrangler.jsonc` `vars`)

| Variable | Default | Description |
| --- | --- | --- |
| `DEFAULT_LEASE_MINUTES` | `20` | Atomic lock timeout for collector tasks; crashed workers auto-release after 20 min. |
| `DEFAULT_SUBMISSION_LEASE_MINUTES` | `30` | Atomic lock timeout for submitter tasks. |
| `DEFAULT_CHECK_INTERVAL_HOURS` | `24` | Cooldown before a directory is crawled again for newly listed products (existing seeds are still globally deduplicated). |
| `DEFAULT_SEED_BATCH_SIZE` | `5` | Default number of seed domains leased per batch for Ahrefs lookup. |
| `MAX_AUTO_DIRECTORIES` | `200` | Maximum active directories auto-enrolled by the snowball probe. |

A Cloudflare Cron Trigger (`0 */6 * * *`) also runs automatically every 6 hours to rescan spam rules, probe newly discovered directories, and verify `Dofollow` status on unchecked domains.

---

## MCP Tools Reference

All accounts connect to `POST /mcp` with `Authorization: Bearer <worker_token>`. Tool visibility is strictly isolated by role:

| Role | Tool | What It Does |
| --- | --- | --- |
| `collector` | `claim_work` | Atomically leases 1 due directory or up to 10 ready seed domains. |
| `collector` | `submit_directory_sites` | Saves newly found product domains (global PSL dedup) and immediately leases up to 5 fresh `assigned_sites`. |
| `collector` | `submit_backlinks` | Saves raw Ahrefs rows; triggers server-side spam cleaning, co-occurrence update, snowballing, and Dofollow checks. |
| `submitter` | `list_projects` | Lists active target websites and their today's quota status. |
| `submitter` | `claim_submission_tasks` | Atomically leases 1–5 unsubmitted directories while strictly enforcing each project's daily cap (UTC+8). |
| `submitter` | `report_submission` | Logs outcome (`live`, `submitted`, `needs_reciprocal`, `skipped_paid`, `unsubmittable`, `failed`) and updates global pricing / submit URL knowledge. |

---

## FAQ

**1. Why didn't Muse start working right after connecting MCP?**  
By design. Muse blocks MCP servers that embed commands inside tool outputs (indirect prompt-injection protection). Our MCP server strictly returns pure data; you trigger execution by sending the prompt in `Prompt/接入后执行提示词.md` or `Prompt/发链号执行提示词.md` (you can also save it as a recurring scheduled task inside Muse).

**2. Will multiple Muse accounts crawl the same directory or submit to the same site twice?**  
No. Both directory/seed claiming and submission claiming use conditional atomic SQL leases in D1. Two accounts calling `claim_work` or `claim_submission_tasks` at the exact same millisecond will never receive the same target.

**3. Why are some domains marked `unknown` in Dofollow detection?**  
The Hub fetches referring pages directly from Cloudflare Workers (no headless browser on the server). Sites behind Cloudflare 403 bot walls, pure client-side JS SPAs, or deleted 404 pages cannot be verified via raw HTML fetch, so the Hub marks them `unknown` honestly rather than guessing.

**4. Is Cloudflare's Free Tier enough?**  
Yes for personal and small-team use. Free Tier includes 100k Worker requests/day, 5M D1 rows read/day, and 100k D1 rows written/day. Migration `0002` specifically compacts `backlink_edges` (`WITHOUT ROWID`), drops write-amplifying indexes, skips edge writes on spam, and batches D1 statements to keep daily writes low.

**5. How do I run tests locally?**
```bash
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
pnpm db:migrate:local
pnpm typecheck && pnpm test
```
This runs TypeScript checks plus all 19 unit & real Wrangler Workers runtime E2E tests (security/SSRF, D1 write budgets, Dofollow HTML analyzer, collector flow, and submitter daily-quota flow).

---

## Project Structure

```text
├── migrations/                  # Additive D1 SQLite migrations (0001 - 0004)
├── Prompt/                      # Copy-paste prompts for Muse Collectors & Submitters
├── scripts/
│   └── provision-workers.mjs    # CLI batch worker token generator
├── src/
│   ├── index.ts                 # Hono routes, Admin API, security headers & 6h Cron
│   ├── mcp.ts                   # Stateless Streamable HTTP JSON-RPC 2.0 MCP server
│   ├── admin-ui.ts              # Built-in single-page admin & worker console
│   └── lib/
│       ├── coordinator.ts       # Collector leasing, PSL dedup, 5-layer cleaner & export
│       ├── submitter.ts         # Multi-site profiles, UTC+8 daily quota & tracking
│       ├── dofollow.ts          # Live HTML Dofollow / Nofollow / meta-robots checker
│       ├── snowball.ts          # Safe homepage probe & automatic directory snowballing
│       ├── domain.ts            # PSL domain normalization & spam classifier rules
│       ├── net.ts               # SSRF protection (DoH DNS + private IPv4/IPv6 block)
│       └── crypto.ts            # Web Crypto token gen, SHA-256 & timing-safe compare
├── tests/                       # 19 unit & real Wrangler E2E tests
├── MUSE_SOP.md                  # Detailed Collector SOP
├── MUSE_SUBMITTER_SOP.md        # Detailed Submitter SOP
└── wrangler.example.jsonc       # Sanitized Cloudflare Workers config template
```

## License

[MIT](./LICENSE)
