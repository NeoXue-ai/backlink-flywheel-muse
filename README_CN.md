# Backlink Flywheel Muse（基于 Muse 的自动化外链挖掘与发布飞轮）

[English](./README.md) | **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![MCP](https://img.shields.io/badge/Protocol-Streamable%20HTTP%20MCP-0f172a)](https://modelcontextprotocol.io/)

一套基于 **Cloudflare Workers + D1 + 远程 Streamable HTTP MCP**、几乎零固定成本的中央调度台，专为协同多组 **Muse** AI 浏览器账号打造——将多个 Muse 账号编排成 **「外链采集（Collector）+ 自动发链（Submitter）」** 双飞轮，实现并发零重复、入库自动清洗垃圾站、真实 HTML `Dofollow` 实测、自动滚雪球扩源，以及多网站每日控速提交。

---

## 系统架构

```mermaid
flowchart LR
  subgraph Collectors["Muse 采集号集群 (role: collector)"]
    C1["muse-01 .. muse-N"]
  end

  subgraph Submitters["Muse 发链号集群 (role: submitter)"]
    S1["poster-01 .. poster-M"]
  end

  subgraph Hub["Backlink Flywheel Hub (Cloudflare Workers + D1)"]
    MCP["POST /mcp（角色隔离纯数据接口）"]
    CLEAN["5 层入库自动清洗引擎"]
    SNOW["自动滚雪球探测 + SSRF 防护"]
    DF["真实 HTML Dofollow 实测"]
    QUOTA["原子租约 + UTC+8 每日控速"]
    D1[("Cloudflare D1 SQLite")]
    UI["内置管理控制台 (/)"]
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

## 核心特性

### 1. 采集飞轮（`role: collector`）
- **多 Muse 并发零重复**：基于 D1 条件更新原子锁（导航站/种子站默认 20 分钟租约，导航站抓完冷却 24 小时），十几个 Muse 账号同时领活绝不撞车、绝不重复反查。
- **单源起步自动滚雪球**：只需投喂 1 个初始导航站（如 `toolify.ai/new`）→ 扒最新提交站点 → Ahrefs 反查外链 → 调度台后台自动探测清洗后的高价值域名（`DR ≥ 10`），将真导航站自动滚入监控队列（上限默认 `200`）。
- **调度台 5 层全自动清洗**（Muse 原样提交即可，无需浪费 Token 筛垃圾）：
  1. 高危 PBN / 垃圾后缀（`.shop`、`.site`、`.online`、`.xyz` 等）
  2. 卖外链 / 站群域名特征规则
  3. 被黑寄生虫 / 链接农场 URL 路径指纹（如 `/all/1070/3.html`、`pbn-backlinks` 等）
  4. 垃圾页面标题关键词
  5. 不可提交大站 / 权威媒体黑名单（GitHub、Reddit、Forbes、NVIDIA 等）
- **真实 HTML `Dofollow / Nofollow` 实测**：调度台自动抓取历史外链来源页（优先内页），解析 `<a href>` 的 `rel="nofollow|ugc|sponsored"`、`<meta name="robots">` 与 `X-Robots-Tag`，自动打标并在后台支持按 `仅 Dofollow` 筛选与导出。

### 2. 发链飞轮（`role: submitter`）
- **多网站资料中心**：在控制台统一维护你要推广的多个网站资料（名称、URL、一句话简介、详细介绍、联系邮箱、分类、Logo/截图、每日目标数等）。
- **严格每日控速不超发（UTC+8）**：原子 SQL 保证每个网站每天 `当日已成功 + 进行中租约 ≤ daily_target`（默认每天成功 `5` 个）；遇到收费、失败或不可投时名额立即释放并补发新站。
- **全局知识反哺，越发越快**：
  - 探出**收费站** → 全局标记 `paid`，后续所有网站自动跳过；
  - 探出**互换友链站** → 照常提交并标记 `reciprocal`，完整记下对方徽章/友链要求（强校验需先挂徽章的记为 `needs_reciprocal`，挂完后台一键重置重发）；
  - 探出**真实提交页 URL** → 自动沉淀为 `submit_url_hint`，发第 2、3 个网站时直达提交页。

### 3. 专为 Muse 优化的纯数据 MCP 与安全防护
- **零安全拦截**：`POST /mcp` 只吐纯 JSON 数据（`initialize` 不含 `instructions`，工具返回不含任何命令语句），彻底避免触发 Muse 的间接提示词注入（Indirect Prompt Injection）拦截；所有执行指令由用户直接发给 Muse。
- **严格角色与权限隔离**：每个账号独立 Bearer Token（数据库仅存 SHA-256 哈希，恒定时间比对）。采集号只看到 3 个采集工具，发链号只看到 3 个发链工具，均无法访问 `/admin/*` 或导出全库。
- **SSRF 防护与 D1 写优化**：所有后台探测均通过 DoH 解析 DNS 并拦截私有/回环/保留 IPv4 & IPv6 与非法重定向；数据库采用 `WITHOUT ROWID` 压缩边表与批量写入，适配 Cloudflare 免费额度。

---

## 5 分钟部署到 Cloudflare

### 环境准备
- Node.js `>= 20`、`pnpm`
- 免费 [Cloudflare](https://dash.cloudflare.com/) 账号（先执行 `npx wrangler login`）

### 1. 克隆项目并初始化配置

```bash
git clone https://github.com/NeoXue-ai/backlink-flywheel-muse.git
cd backlink-flywheel-muse
pnpm install

# 复制配置模板（wrangler.jsonc 和 .dev.vars 已加入 .gitignore，不会泄露私有配置）
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
```

### 2. 创建 D1 数据库并执行迁移

```bash
# 创建远程 D1 数据库，将返回的 database_id 填入 wrangler.jsonc
npx wrangler d1 create backlink-flywheel-db

# 执行全部表结构迁移（0001 ~ 0004）
pnpm db:migrate:remote
```

### 3. 设置管理员密钥并部署

```bash
# 设置高强度管理员密码（如 bfa_xxx...），存入 Cloudflare Secret，不入代码库
npx wrangler secret put ADMIN_TOKEN

# 部署 Worker 与每 6 小时自动维护 Cron
pnpm run deploy
```

打开部署好的 Worker 地址（或你在 `wrangler.jsonc` 中绑定的自定义域名），输入 `ADMIN_TOKEN` 即可进入管理控制台。

---

## 接入 Muse 账号开跑

1. **投喂初始导航站**：在控制台「**导航站**」页添加 1 个以上初始导航站（如 `https://www.toolify.ai/new`），或用命令添加：
   ```bash
   curl -X POST "https://<你的域名>/admin/directories" \
     -H "Authorization: Bearer $ADMIN_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"urls":["https://www.toolify.ai/new"]}'
   ```
2. **签发 Muse 独立账号 Token**：
   - 在控制台「**账号**」页选择角色（**采集号** 或 **发链号**），输入账号名签发后直接点「**复制接入提示词**」；
   - 或用脚本批量签发：
     ```bash
     HUB_URL="https://<你的域名>" ADMIN_TOKEN="<你的管理员Token>" \
       node scripts/provision-workers.mjs --count 10 --prefix muse --role collector

     HUB_URL="https://<你的域名>" ADMIN_TOKEN="<你的管理员Token>" \
       node scripts/provision-workers.mjs --count 5 --prefix poster --role submitter
     ```
3. **发给 Muse 的开箱即用提示词**：
   - **采集号**：先发 [Prompt/接入MCP提示词.md](./Prompt/接入MCP提示词.md)，连上后发 [Prompt/接入后执行提示词.md](./Prompt/接入后执行提示词.md)（完整说明见 [MUSE_SOP.md](./MUSE_SOP.md)）
   - **发链号**：先发 [Prompt/发链号接入MCP提示词.md](./Prompt/发链号接入MCP提示词.md)，连上后发 [Prompt/发链号执行提示词.md](./Prompt/发链号执行提示词.md)（完整说明见 [MUSE_SUBMITTER_SOP.md](./MUSE_SUBMITTER_SOP.md)）

---

## 本地开发与测试

```bash
# 本地 D1 迁移与启动开发服务
pnpm db:migrate:local
pnpm dev

# 类型检查 + 运行全部 19 项单测与真实 Wrangler E2E 测试
pnpm typecheck
pnpm test
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
