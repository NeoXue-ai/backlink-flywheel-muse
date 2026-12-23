先在 Hub 后台「账号」页选择角色为 **发链号 (`submitter`)** 签发凭证（也可点击签发框的「复制接入提示词」直接复制带真实 Token 的版本）。

如需手动发送，把下面这段话里的 `https://hub.example.com/mcp` 换成你部署的 Hub MCP 地址，`这里替换成发链号的token` 换成对应发链号 Token：

```text
帮我接入一个远程 HTTP MCP 服务器，名称叫 `backlink-flywheel`，URL 是 `https://hub.example.com/mcp`，请求头 `Authorization` 为 `Bearer 这里替换成发链号的token`。接好后检查一下是否能看到 `list_projects`、`claim_submission_tasks`、`report_submission` 这三个发链工具。
```

---

备注：

如果客户端是手动填 JSON 而不是对话接入，配置如下：

```json
{
  "mcpServers": {
    "backlink-flywheel": {
      "url": "https://hub.example.com/mcp",
      "headers": {
        "Authorization": "Bearer 这里替换成发链号的token"
      }
    }
  }
}
```
