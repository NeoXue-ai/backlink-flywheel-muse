# Backlink Flywheel Muse（基于 Muse 的自动化外链挖掘与发布飞轮）

[English](./README.md) | **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![MCP](https://img.shields.io/badge/Protocol-Streamable%20HTTP%20MCP-0f172a)](https://modelcontextprotocol.io/)

> 用一套免费的 **Cloudflare Workers + D1 + 远程 MCP** 中央调度台，把 1 个或十几个 **Muse** AI 浏览器账号编排成 **24 小时自动运转的「挖外链 + 发外链」双飞轮**。

---

## 这套项目解决什么痛点？

做独立站 / AI 工具 / SaaS 的外链建设，最耗精力的两件事：
1. **找真正能提交的外链站**：网上买来的外链清单大部分已经失效、收费或全是 PBN 垃圾站，自己去挖又太慢。
2. **每天稳步发外链**：集中暴发容易被搜索引擎判垃圾外链，手工一个个填表又极其枯燥，多账号一起发还容易撞车重复提交或反复踩收费坑。

如果你手上有多个 **Muse** 账号（或任何支持 Streamable HTTP MCP + 浏览器的 AI Agent），直接各自跑很快就会乱套。**Backlink Flywheel Muse** 做的就是中间的「中央大脑」：
- **Muse 账号只负责用浏览器干活**（打开网页、抄链接、填表提交）；
- **调度台自动包揽全部脏活累活**：多账号并发防撞车、全局去重、5 层垃圾外链清洗、真实 HTML `Dofollow` 实测、自动滚雪球发现新导航站、按网站控速每日发链，并自带完整的 Web 管理后台。

---

## 30 秒看懂「采集 + 发链」双飞轮怎么转

```mermaid
flowchart LR
  subgraph Loop1["飞轮 1：自动挖外链（Muse 采集号）"]
    D["1. 投喂 1 个初始导航站<br/>（如 toolify.ai/new）"] --> S["2. 扒出最新提交的<br/>独立产品官网"]
    S --> A["3. 用 Ahrefs 免费反查<br/>这些新产品的外链"]
    A --> C["4. 调度台自动清洗垃圾<br/>+ 实测 Dofollow"]
    C -->|"干净的真导航站（DR >= 10）<br/>自动塞回导航站队列滚雪球"| D
  end

  subgraph Loop2["飞轮 2：自动发外链（Muse 发链号）"]
    C --> P["5. 按网站领未投外链<br/>（默认每站每天上限 5 条）"]
    P --> F["6. 自动填表提交<br/>（遇收费跳过 / 遇友链打标）"]
    F -->|"把真实提交页与收费/友链标签<br/>全局沉淀回外链库"| P
  end
```

### 飞轮 1：挖外链（`collector` 采集号）
1. 你只需要给调度台喂 **1 个初始导航站**（比如 `https://www.toolify.ai/new`）。
2. 采集号调用 `claim_work`，拿到导航站后用浏览器抓下最新提交的 10~20 个独立产品官网并回传。
3. 调度台按主域名全局去重，并立刻给该账号派发 5 个新站点的 **Ahrefs 免费反查链接**。
4. Muse 逐个打开 Ahrefs 反查外链，把表格里的来源 URL 和 DR **原样提交给调度台**（Muse 不做任何垃圾判断，省 Token 又快）。
5. 调度台自动在服务端完成三件事：
   - **5 层自动清洗**：实时拦截 `.shop`/`.site`/`.online`/`.xyz` 等垃圾后缀、PBN 站群域名、被黑寄生虫路径（如 `/all/1070/3.html`）、垃圾标题，以及不可提交的大媒体/大站（GitHub、Reddit、Forbes、NVIDIA 等）；
   - **自动滚雪球**：后台探测清洗通过的域名（`DR ≥ 10`），识别出真正的导航站并自动加入「导航站队列」（1 个种子站能滚出几百上千个外链站）；
   - **真实 HTML `Dofollow` 实测**：自动抓取外链来源页 HTML，检查 `rel="nofollow|ugc|sponsored"`、`<meta name="robots">` 和 `X-Robots-Tag`，给外链打上 `Dofollow` / `Nofollow` / `未知` 标签。

### 飞轮 2：发外链（`submitter` 发链号）
1. 你在后台「**我的网站**」录好自己要推广的网站资料（支持同时管理多个站，填好名称、URL、一句话简介、详细介绍、联系邮箱、分类、Logo/截图），设置**每站每天成功上限（默认 5 条，按北京时间 UTC+8 统计）**。
2. 发链号调用 `claim_submission_tasks`，领到网站资料和 1~3 个还没投过的干净外链站，用浏览器找提交页填表提交。
3. 每次提交结果都会全局沉淀，**越发越快**：
   - 遇到**纯收费站**：自动跳过并全局标为 `收费`，你的第 2、3 个网站不会再踩坑；
   - 遇到**互换友链 / 挂徽章站**：不跳过，照常提交并标为 `互换友链`，同时把对方要求的徽章 HTML / 反链地址记进后台（如果对方硬校验需先挂徽章才让提交，则记为 `待挂友链`，你挂好后在后台一键「重置重发」）；
   - 探出的**真实提交页 URL**：自动写回外链库 `submit_url_hint`，下次发别的网站直达提交表单。

> **起步门槛极低**：只有 **1 个 Muse 账号** 也能把整套流程跑通，多账号只是线性提速。

---

## 内置管理后台长什么样？

部署完成后直接打开你的 Worker 地址（或绑定的自定义域名），输入 `ADMIN_TOKEN` 即可登录内置控制台（支持深浅色切换）：

| 控制台页面 | 用途 |
| --- | --- |
| **外链库** | 查看清洗后的干净外链；支持按 **Dofollow / Nofollow**、**免费 / 互换友链 / 收费**、**共现次数**、**最低 DR** 筛选；一键「测 Dofollow」「清洗」「复制 URL」「导出 CSV」；也可切到「垃圾 / 不可投」抽查误杀并一键恢复。 |
| **我的网站** | 维护多个待发外链网站的资料库与每日发链上限（默认 5 条/天），实时看今日进度条（如 `3 / 5`、`已达标`）。 |
| **发链记录** | 全局复盘每条提交结果，按网站 / 状态（已上线、待审、待挂友链、收费跳过、失败不可投）/ 时间筛选，直达凭证页、复制友链徽章代码、重置重发或导出 CSV。 |
| **导航站** | 查看自动滚雪球进来的导航站队列、手动补新导航站、点击「探测新站」或一键移出不需要爬的站。 |
| **账号** | 签发 **采集号 (`collector`)** / **发链号 (`submitter`)** / **全能号 (`both`)** 独立 Token，一键「复制接入提示词」，查看每个账号的产出榜或一键吊销。 |

---

## 保姆级部署教程（Cloudflare 免费版即可跑）

**不需要买域名！** Cloudflare 默认会送一个带 HTTPS 的 `https://backlink-flywheel-muse.<你的子域>.workers.dev` 地址，直接能用（有自己域名也可以选配绑定）。

### 准备工作
- 本机安装 Node.js `>= 20` 和 `pnpm`（没有 pnpm 可运行 `npm install -g pnpm`）
- 注册一个免费的 [Cloudflare](https://dash.cloudflare.com/) 账号

### 第 1 步：下载代码并安装依赖

```bash
git clone https://github.com/NeoXue-ai/backlink-flywheel-muse.git
cd backlink-flywheel-muse
pnpm install
```

### 第 2 步：登录 Cloudflare 并创建 D1 数据库

```bash
npx wrangler login
npx wrangler d1 create backlink-flywheel-db
```

执行完后终端会输出类似下面的信息，**复制其中的 `database_id`**：

```jsonc
{
  "binding": "DB",
  "database_name": "backlink-flywheel-db",
  "database_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
}
```

### 第 3 步：生成本地配置文件 `wrangler.jsonc`

```bash
cp wrangler.example.jsonc wrangler.jsonc
```

打开 `wrangler.jsonc`，把 `REPLACE_WITH_YOUR_D1_DATABASE_ID` 替换成第 2 步复制出来的 `database_id`。  
*（可选：如果你有托管在 Cloudflare 的域名，可以取消 `"routes"` 注释并改成你自己的二级域名如 `hub.yourdomain.com`。`wrangler.jsonc` 已在 `.gitignore` 中，不用担心泄露。）*

### 第 4 步：初始化数据库表结构

```bash
pnpm db:migrate:remote
```

这一步会自动按顺序执行 `migrations/0001` ~ `0004` 全部迁移。

### 第 5 步：设置后台管理员密码（`ADMIN_TOKEN`）

先随机生成一个高强度密码（这就是你登录 Web 控制台的密码，务必自己记下来）：

```bash
openssl rand -hex 24
```

再把它存进 Cloudflare Worker Secret（不会写入代码）：

```bash
npx wrangler secret put ADMIN_TOKEN
# 按提示粘贴刚才生成的密码并回车
```

### 第 6 步：一键部署上线

```bash
pnpm run deploy
```

部署成功后终端会打印出你的访问地址（例如 `https://backlink-flywheel-muse.xxx.workers.dev`）。  
浏览器打开这个地址，粘贴第 5 步设置的 `ADMIN_TOKEN`，就进入管理控制台了！

---

## 手把手跑通你的第 1 个 Muse 账号

> **必读设计说明**：Muse 自带防间接提示词注入（Indirect Prompt Injection）安全机制，如果 MCP 服务端在返回值里夹带指令，会被 Muse 拦掉。因此本项目的 `/mcp` **只返回纯 JSON 数据，不含任何指令**——接上 MCP 只是给了 Muse 工具，**必须由你本人发执行提示词来启动它干活**。

### 一、跑通「采集号」（自动挖外链）

1. **喂第 1 个导航站**：进入控制台 → 点击左侧「**导航站**」→ 输入 `https://www.toolify.ai/new` → 点击添加。
2. **签发采集号凭证**：点击左侧「**账号**」→ 角色选「**采集号**」→ 输入名字 `muse-01` → 点击「**签发**」→ 点击「**复制接入提示词**」。
3. **让 Muse 接上 MCP**：把复制出来的接入提示词直接发给你的 Muse 账号（或在 Muse 的 MCP 设置里贴入 JSON），内容形如：
   ```text
   帮我接入一个远程 HTTP MCP 服务器，名称叫 `backlink-flywheel`，URL 是 `https://<你的域名>/mcp`，请求头 `Authorization` 为 `Bearer <该账号的token>`。接好后检查一下是否能看到 `claim_work`、`submit_directory_sites`、`submit_backlinks` 这三个工具。
   ```
   （完整模板见 [Prompt/接入MCP提示词.md](./Prompt/接入MCP提示词.md)）
4. **发执行提示词开挖**：确认 Muse 回复已经看到上述 3 个工具后，把 **[Prompt/接入后执行提示词.md](./Prompt/接入后执行提示词.md)** 里的整段提示词发给它（详细说明见 [MUSE_SOP.md](./MUSE_SOP.md)）。
5. 几分钟后刷新控制台「**外链库**」，就能看到自动清洗后的外链、Dofollow 标签和滚雪球新增的导航站开始源源不断进账。

### 二、跑通「发链号」（自动给你的网站提交外链）

1. **录入你的网站**：进入控制台 → 点击左侧「**我的网站**」→ 点击「**+ 添加网站**」，填好网址、简介、邮箱、分类、Logo/截图，设置每日成功上限（默认 `5`）。
2. **签发发链号凭证**：点击左侧「**账号**」→ 角色选「**发链号**」→ 输入名字 `poster-01` → 点击「**签发**」→ 点击「**复制接入提示词**」。
3. **让 Muse 接上 MCP**：把接入提示词发给发链 Muse 账号，确认它看到 `list_projects`、`claim_submission_tasks`、`report_submission` 这 3 个工具（模板见 [Prompt/发链号接入MCP提示词.md](./Prompt/发链号接入MCP提示词.md)）。
4. **发执行提示词开投**：把 **[Prompt/发链号执行提示词.md](./Prompt/发链号执行提示词.md)** 里的整段提示词发给它（详细说明见 [MUSE_SUBMITTER_SOP.md](./MUSE_SUBMITTER_SOP.md)）。
5. 在「**我的网站**」看今日达标进度，在「**发链记录**」随时查看凭证链接、收费跳过记录和待挂友链徽章代码。

### 批量签发十几个账号（可选脚本）

如果你一次要配 10 个采集号 + 5 个发链号，也可以直接用脚本批量生成（生成的 `.local.json` 已自动被 `.gitignore` 忽略）：

```bash
export HUB_URL="https://<你的域名>"
export ADMIN_TOKEN="<你的管理员密码>"

node scripts/provision-workers.mjs --count 10 --prefix muse --role collector > collectors.local.json
node scripts/provision-workers.mjs --count 5 --prefix poster --role submitter > submitters.local.json
```

---

## 核心参数配置说明（`wrangler.jsonc` 中的 `vars`）

| 参数名 | 默认值 | 说明 |
| --- | --- | --- |
| `DEFAULT_LEASE_MINUTES` | `20` | 采集任务原子租约时长（分钟）。若某 Muse 掉线卡死，20 分钟后自动释放给其他账号。 |
| `DEFAULT_SUBMISSION_LEASE_MINUTES` | `30` | 发链任务原子租约时长（分钟）。 |
| `DEFAULT_CHECK_INTERVAL_HOURS` | `24` | 同一导航站抓完后的冷却时间（小时），到期再追新上架产品，老产品站会被全局去重跳过。 |
| `DEFAULT_SEED_BATCH_SIZE` | `5` | 每次默认分配给单个采集号的待反查站点数量。 |
| `MAX_AUTO_DIRECTORIES` | `200` | 自动滚雪球加入监控队列的活跃导航站数量上限。 |

同时项目内置了每 6 小时自动执行一次的 Cloudflare Cron（`0 */6 * * *`），会自动复扫清洗规则、探测新导航站并补测 `Dofollow` 状态。

---

## MCP 工具一览

所有 Muse 账号共用同一个入口 `POST /mcp`（通过请求头 `Authorization: Bearer <worker_token>` 鉴权），并按角色严格隔离工具列表：

| 账号角色 | 工具名 | 作用 |
| --- | --- | --- |
| `collector` | `claim_work` | 原子领取 1 个到期导航站，或最多 10 个待反查站点 |
| `collector` | `submit_directory_sites` | 提交导航站抓到的新产品官网（全局去重），直接返回最多 5 个专属待查站点 |
| `collector` | `submit_backlinks` | 原样提交 Ahrefs 外链数据；服务端自动清洗垃圾、算共现、触发滚雪球与 Dofollow 检测 |
| `submitter` | `list_projects` | 查看所有启用中的待推广网站及今日发链进度 |
| `submitter` | `claim_submission_tasks` | 在每日上限内原子领取 1~5 个未提交的目标外链站 |
| `submitter` | `report_submission` | 回报提交结果（已上线 / 已提交 / 待挂友链 / 收费跳过 / 不可投 / 失败）并全局沉淀站点标签与提交页 |

---

## 常见问题 FAQ

**Q1：为什么 Muse 接上 MCP 之后没有自动开始干活？**  
这是刻意设计的。因为 Muse 会拦截服务端返回里带操作指令的 MCP 响应，所以服务端只返回纯数据。接上 MCP 后，把 `Prompt/接入后执行提示词.md`（采集号）或 `Prompt/发链号执行提示词.md`（发链号）发给它即可开始循环跑；也可以在 Muse 里设成定时任务无人值守跑。

**Q2：十几个 Muse 账号同时跑，会不会重复爬同一个导航站或重复发同一个外链？**  
不会。调度台在 D1 里用条件更新 SQL 做原子锁，同一毫秒 10 个账号调 `claim_work` 或 `claim_submission_tasks` 也只会各领到完全不重叠的目标；发链还会在 SQL 层锁死 `当日已成功 + 进行中租约 ≤ 每日上限`，绝不超发。

**Q3：为什么外链库里有一部分 `Dofollow` 状态显示「未知」？**  
调度台的 `Dofollow` 实测是从 Cloudflare Worker 边缘直接抓取来源页 HTML 进行解析（不启动重型浏览器）。遇到开了 Cloudflare 403 人机盾、纯前端 JS 渲染（SPA）或原页面 404 的站点，拿不到真实 HTML 里的 `<a>` 标签，调度台会诚实标为「未知」而不乱猜。

**Q4：Cloudflare 免费版额度够用吗？**  
个人和小团队完全够用。Cloudflare 免费版每天提供 10 万次 Worker 请求、500 万次 D1 读取和 10 万次 D1 写入。本项目已通过 `0002` 迁移做了专门的 D1 写优化（`WITHOUT ROWID` 压缩边表、移除热点写放大索引、垃圾站不写边表、批量提交），能大幅压低每日写入量。

**Q5：怎么在本地开发和跑自动化测试？**
```bash
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
pnpm db:migrate:local
pnpm typecheck && pnpm test
```
测试套件包含 19 项单测与真实 Wrangler 运行时端到端测试（覆盖 SSRF 防护、D1 写入优化、Dofollow HTML 解析、采集飞轮和发链每日配额防超发）。

---

## 项目目录结构

```text
├── migrations/                  # D1 数据库增量迁移脚本（0001 ~ 0004）
├── Prompt/                      # 采集号 / 发链号开箱即用的 Muse 对话提示词
├── scripts/
│   └── provision-workers.mjs    # 命令行批量签发 Muse Token 脚本
├── src/
│   ├── index.ts                 # Hono 路由、管理后台 API、安全响应头与 6h 定时任务
│   ├── mcp.ts                   # 无状态 Streamable HTTP JSON-RPC 2.0 MCP 服务
│   ├── admin-ui.ts              # 内置单页管理控制台与 Worker 自查页
│   └── lib/
│       ├── coordinator.ts       # 采集任务原子分发、PSL 去重、5 层清洗与导出
│       ├── submitter.ts         # 多网站资料库、UTC+8 每日控速与发链台账
│       ├── dofollow.ts          # 真实 HTML Dofollow / Nofollow / meta-robots 实测引擎
│       ├── snowball.ts          # 首页安全探测与真导航站自动滚雪球
│       ├── domain.ts            # PSL 域名归一化与垃圾站分类规则
│       ├── net.ts               # SSRF 防护（DoH DNS 解析 + 私有 IPv4/IPv6 拦截）
│       └── crypto.ts            # Web Crypto 密钥生成、SHA-256 与恒定时间比对
├── tests/                       # 19 项单测与真实 Wrangler E2E 测试
├── MUSE_SOP.md                  # 采集号完整操作说明
├── MUSE_SUBMITTER_SOP.md        # 发链号完整操作说明
└── wrangler.example.jsonc       # 脱敏后的 Cloudflare Workers 配置模板
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
