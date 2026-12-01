# TeleRobot AI Agent MCP Worker

Streamable HTTP MCP server on Cloudflare Workers (`createMcpHandler`).

- Endpoint: `/mcp`
- Health: `/` or `/health`
- Auth: `Authorization: Bearer atok_…` (required)
- Optional: `X-Telerobot-Bot-Id: <uuid>`

```bash
npm install
npm start          # wrangler dev → http://localhost:8787/mcp
npx wrangler login
npm run deploy
```

Production hostname target: `https://mcp.telerobot.pl/mcp` (custom domain on the `telerobot.pl` Cloudflare zone).
