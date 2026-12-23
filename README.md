# Backlink Flywheel Muse

**English** | [简体中文](./README_CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![MCP](https://img.shields.io/badge/Protocol-Streamable%20HTTP%20MCP-0f172a)](https://modelcontextprotocol.io/)

A zero-fixed-cost **Cloudflare Workers + D1 + Remote Streamable HTTP MCP** central coordinator built for orchestrating multiple **Muse** AI browser agents in parallel — turning them into a self-growing **Backlink Mining + Auto-Submission Flywheel** with zero duplicate work, automatic spam cleaning, real-HTML `Dofollow` verification, and strict daily submission pacing.

---

## Architecture

```mermaid
flowchart LR
  subgraph Collectors["Muse Collector Fleet (role: collector)"]
    C1["muse-01 .. muse-N"]
  end

  subgraph Submitters["Muse Submitter Fleet (role: submitter)"]
    S1["poster-01 .. poster-M"]
  end

  subgraph Hub["Backlink Flywheel Hub (Cloudflare Workers + D1)"]
    MCP["POST /mcp (Role-Isolated Pure-Data MCP)"]
    CLEAN["5-Layer Auto Spam Cleaner"]
    SNOW["Auto Directory Snowball + SSRF Guard"]
    DF["Live HTML Dofollow/Nofollow Checker"]
    QUOTA["Atomic Leases + UTC+8 Daily Quota"]
    D1[("Cloudflare D1 SQLite")]
    UI["Built-in Admin Console (/)"]
  end

  C1 -->|"claim_work / submit_directory_sites / submit_backlinks"| MCP
  S1 -->|"list_projects / claim_submission_tasks / report_submission"| MCP
  MCP --> CLEAN --> D1
  MCP --> QUOTA --> D1
  D1 --> SNOW --> D1
  D1 --> DF --> D1
  UI --> D1
```

---

## Core Features

### 1. Collector Flywheel (`role: collector`)
- **Zero-Duplication Multi-Muse Leasing**: Conditional SQL atomic locks (`20 min` lease, `24 h` directory cooldown) allow 10+ Muse accounts to crawl directories and reverse-lookup backlinks concurrently without colliding.
- **Directory Snowball Loop**: Start with a single directory (e.g. `toolify.ai/new`) → Muse extracts newly launched sites → checks their backlinks → Hub automatically probes clean referring domains (`DR >= 10`) and enrolls real directories back into the crawl queue (up to `MAX_AUTO_DIRECTORIES`).
- **5-Layer Automatic Spam Cleaning**: Runs server-side on ingest and via 6-hour Cron — Muse submits raw rows without burning tokens on filtering:
  1. High-risk PBN/junk TLDs (`.shop`, `.site`, `.online`, `.xyz`, etc.)
  2. PBN / link-selling domain patterns
  3. Hacked / parasite URL path footprints (e.g. `/all/1070/3.html`, link-farm paths)
  4. Spam page title keywords
  5. Unsubmittable big platforms & major media blacklist (GitHub, Reddit, Forbes, NVIDIA, etc.)
- **Real-HTML `Dofollow` / `Nofollow` Verification**: Hub fetches recorded referring pages (preferring deep product pages, checking `rel="nofollow|ugc|sponsored"`, `<meta name="robots">`, and `X-Robots-Tag`) and tags each domain `dofollow` / `nofollow` / `unknown` automatically.

### 2. Submitter Flywheel (`role: submitter`)
- **Centralized Multi-Site Profiles**: Manage all your projects (URL, tagline, description, email, categories, logo/screenshot, daily limit) inside the console.
- **Strict Daily Quota Anti-Overshoot (UTC+8)**: Atomic SQL guarantees `today_succeeded + active_leases <= daily_target` (default `5/day` per project). Paid, failed, or unsubmittable sites release the slot immediately so every project hits its exact daily success target.
- **Global Knowledge Flywheel**:
  - Paid directories discovered by one project are tagged `paid` globally and skipped for all other projects.
  - Reciprocal-badge directories are submitted (or queued as `needs_reciprocal` with exact badge HTML saved) and tagged `reciprocal`.
  - Discovered real submission URLs (`submit_url_hint`) are saved globally so subsequent projects jump straight to the submit page.

### 3. Muse-Safe Pure-Data MCP & Security
- **Zero Indirect Prompt Injection Triggers**: `POST /mcp` returns strictly structured JSON data (`initialize` emits no `instructions`, tool results contain no imperative directives). All workflow prompts come directly from you to Muse.
- **Role & Data Isolation**: Per-account Bearer tokens stored as SHA-256 hashes (timing-safe verified). Collectors only see the 3 collector tools; submitters only see the 3 submitter tools; neither can access `/admin/*` or dump the pool.
- **SSRF & D1 Write Hardening**: Outbound probes resolve DNS via DoH and block all private/loopback/link-local/reserved IPv4 & IPv6 ranges with manual redirect validation. Schema uses `WITHOUT ROWID` compacted edges and batched writes to run comfortably on Cloudflare Free Tier.

---

## Quick Start (Deploy to Cloudflare in 5 Minutes)

### Prerequisites
- Node.js `>= 20` and `pnpm`
- A free [Cloudflare](https://dash.cloudflare.com/) account (`npx wrangler login`)

### 1. Install & Configure

```bash
git clone https://github.com/NeoXue-ai/backlink-flywheel-muse.git
cd backlink-flywheel-muse
pnpm install

# Create your local Wrangler config & dev secrets (both gitignored)
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
```

### 2. Create Cloudflare D1 & Apply Migrations

```bash
# Create remote D1 database and copy the returned database_id into wrangler.jsonc
npx wrangler d1 create backlink-flywheel-db

# Apply all migrations (0001 -> 0004) to remote D1
pnpm db:migrate:remote
```

### 3. Set Admin Token & Deploy

```bash
# Generate a strong admin token (e.g. bfa_...) and store it as a Worker secret
npx wrangler secret put ADMIN_TOKEN

# Deploy Worker + 6-hour Cron maintenance trigger
pnpm run deploy
```

Open your deployed Worker URL (or custom domain configured in `wrangler.jsonc`) and sign in with your `ADMIN_TOKEN`.

---

## Connecting Your Muse Accounts

1. **Seed initial directories**: In the console's **Directories (导航站队列)** tab, add 1+ seed directories (e.g. `https://www.toolify.ai/new`), or via API:
   ```bash
   curl -X POST "https://<your-hub>/admin/directories" \
     -H "Authorization: Bearer $ADMIN_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"urls":["https://www.toolify.ai/new"]}'
   ```
2. **Provision per-account Worker tokens**:
   - In the console's **Accounts (账号)** tab, pick role **`collector`** (mining) or **`submitter`** (publishing), issue a token, and click **Copy Onboarding Prompt**.
   - Or batch-provision via CLI:
     ```bash
     HUB_URL="https://<your-hub>" ADMIN_TOKEN="<your-admin-token>" \
       node scripts/provision-workers.mjs --count 10 --prefix muse --role collector

     HUB_URL="https://<your-hub>" ADMIN_TOKEN="<your-admin-token>" \
       node scripts/provision-workers.mjs --count 5 --prefix poster --role submitter
     ```
3. **Connect & Run in Muse** (ready-to-copy prompts included):
   - **Collectors**: [Prompt/接入MCP提示词.md](./Prompt/接入MCP提示词.md) → [Prompt/接入后执行提示词.md](./Prompt/接入后执行提示词.md) ([MUSE_SOP.md](./MUSE_SOP.md))
   - **Submitters**: [Prompt/发链号接入MCP提示词.md](./Prompt/发链号接入MCP提示词.md) → [Prompt/发链号执行提示词.md](./Prompt/发链号执行提示词.md) ([MUSE_SUBMITTER_SOP.md](./MUSE_SUBMITTER_SOP.md))

---

## MCP Tools Reference

All workers share `POST /mcp` (`Authorization: Bearer <worker_token>`), strictly scoped by role:

| Role | Tool | Purpose |
| --- | --- | --- |
| `collector` | `claim_work` | Atomically lease 1 due directory or up to 10 ready seed domains |
| `collector` | `submit_directory_sites` | Submit discovered product domains from a directory; returns newly leased `assigned_sites` |
| `collector` | `submit_backlinks` | Submit raw Ahrefs backlink rows; server auto-cleans, updates co-occurrence, snowballs & checks Dofollow |
| `submitter` | `list_projects` | View active target projects and today's submission progress |
| `submitter` | `claim_submission_tasks` | Atomically lease unsubmitted directories within each project's UTC+8 daily quota |
| `submitter` | `report_submission` | Report outcome (`live`, `submitted`, `needs_reciprocal`, `skipped_paid`, `unsubmittable`, `failed`) & enrich global pool |

---

## Local Development & Testing

```bash
# Apply migrations to local D1 & run local dev server
pnpm db:migrate:local
pnpm dev

# Run TypeScript check + all unit & real Wrangler E2E tests (19 tests)
pnpm typecheck
pnpm test
```

---

## Project Structure

```text
├── migrations/                  # Additive D1 SQLite migrations (0001 - 0004)
├── Prompt/                      # Copy-paste Muse MCP onboarding & execution prompts
├── scripts/
│   └── provision-workers.mjs    # CLI batch worker token generator
├── src/
│   ├── index.ts                 # Hono HTTP routes, Admin API, security middleware & Cron
│   ├── mcp.ts                   # Stateless Streamable HTTP JSON-RPC 2.0 MCP server
│   ├── admin-ui.ts              # Built-in single-page admin & worker console
│   └── lib/
│       ├── coordinator.ts       # Collector leasing, PSL dedup, spam cleaner & exports
│       ├── submitter.ts         # Multi-project profiles, daily quota & submission tracking
│       ├── dofollow.ts          # Real-HTML Dofollow/Nofollow/meta-robots verifier
│       ├── snowball.ts          # Safe homepage probe & automatic directory snowballing
│       ├── domain.ts            # PSL normalization & 5-layer spam classifier
│       ├── net.ts               # SSRF guard (DoH DNS + private IPv4/IPv6 blocking)
│       └── crypto.ts            # Web Crypto token generation, SHA-256 & timing-safe compare
├── tests/                       # Security, D1 write-budget, Dofollow & full Wrangler E2E suites
└── wrangler.example.jsonc       # Sanitized Cloudflare Workers config template
```

## License

[MIT](./LICENSE)
