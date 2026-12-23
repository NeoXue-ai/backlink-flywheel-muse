把下面这段话里的 `https://hub.example.com/mcp` 换成你部署的 Hub MCP 地址，`这里替换成该账号的token` 换成对应账号的 `bfw_...` Token：

```text
帮我接入一个远程 HTTP MCP 服务器，名称叫 `backlink-flywheel`，URL 是 `https://hub.example.com/mcp`，请求头 `Authorization` 为 `Bearer 这里替换成该账号的token`。接好后检查一下是否能看到 `claim_work`、`submit_directory_sites`、`submit_backlinks` 这三个工具。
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
        "Authorization": "Bearer 这里替换成该账号的token"
      }
    }
  }
}
```
