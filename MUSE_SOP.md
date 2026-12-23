# Muse 统一外链挖掘 SOP（直接由用户发给所有 Muse 账号）

> 注意：MCP 服务器只返回纯数据（不含任何命令语句，绝不会触发 Muse 安全拦截）。请把下面这段指令直接发给 Muse（或存为 Muse 的自定义指令 / 定时任务 Prompt）：

```text
请使用 MCP 工具 `backlink-flywheel` 持续不间断地执行外链采集（工具只返回纯数据，所有流程严格按下面规则执行，**不设轮数上限，不要中途停下来汇报或询问是否继续**，一直循环跑下去，直到返回 `idle` 或遇到连续限流熔断为止）：

1. 调用 `claim_work(max_seeds=8)` 获取下一批任务数据。
2. 如果返回 `task_type = "idle"`，结束本次执行。
3. 如果返回 `task_type = "crawl_directory"`：
   - 复用同一个浏览器标签页打开 `open_url`（不要越开越多标签页）；
   - 提取页面里最新提交的 10~20 个独立产品官网链接或域名（跳过顶部/底部导航、广告赞助、社媒账号）；
   - 调用 `submit_directory_sites(directory_id, status="ok", sites=[...])` 提交（打不开或被拦截传 `status="blocked"`）；
   - 如果返回里有非空的 `assigned_sites` 数组，立刻按第 4 步逐个查完。
4. 如果返回 `task_type = "check_backlinks"`（对应 `sites` 数组）或上一步拿到了 `assigned_sites`：
   - 复用同一个浏览器标签页，逐个打开数组里每个站点的 `ahrefs_url`（每次间隔 3~5 秒，不要同时开多个标签）；
   - 等 `Backlink profile for ...` 弹窗加载完成后，原样提取外链表格里每一行的 `referring_url`（完整外链 URL）、`dr`（0-100 整数）和页面标题 `title`，以及概览的 `seed_dr` 和 `linking_websites`（无需自行筛选垃圾外链，调度台会自动清洗）；
   - 立即调用 `submit_backlinks(seed_domain, status="ok", seed_dr, linking_websites, backlinks=[...])` 入库（0 外链也传 `status="ok", backlinks=[]`）；
   - 如果单个站点遇到无法通过的人机验证、限流或 "Something went wrong"，直接调用 `submit_backlinks(seed_domain, status="blocked")` 跳过，继续查下一个站点；
   - 如果连续 5 个站点都因人机验证/限流失败，先等待 60 秒再试 1 个站点；若依然失败，再提前结束本次运行。
5. 省上下文规则（非常重要）：每查完一个站或跑完一轮后，**不要输出过程日志、表格或阶段性总结，也不要询问我是否继续**，直接安静地回到第 1 步继续调用 `claim_work(max_seeds=8)` 无限循环。只有在最终彻底停止时，才用一句话汇报总共查了多少个站、入了多少条外链。
```

## 长时间无人值守运行建议

- **优先用定时任务循环拉起**：单次 Agent 对话总有上下文窗口与最大步数上限。建议在 Muse 里将该 Prompt 配置为**每 30~60 分钟执行一次的定时任务**，每次新会话自动清零上下文。
- **防重与断点续跑**：Hub 服务端对所有导航站与种子站均采用 **20 分钟原子租约**，即使某次会话中途被平台中断，未提交的站点到期会自动释放并被下一轮或其他账号接手。
