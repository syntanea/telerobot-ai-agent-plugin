# Marketplace submission checklist

Target stores: **Grok Bot** and **Cursor**. Prefer one form: [cursor.com/marketplace/publish](https://cursor.com/marketplace/publish).

## Before you push

- [x] GitHub org/repo is **public** — https://github.com/syntanea/telerobot-ai-agent-plugin
- [ ] `LICENSE` is MIT
- [ ] `.cursor-plugin/plugin.json` + `mcp.json` `${VAR}` alignment
- [ ] Worker deployed; **mcp.telerobot.pl/mcp** (or workers.dev) returns MCP protocol responses with Bearer auth
- [ ] `assets/logo.png` square listing mark
- [ ] No secrets committed

## Deploy remote MCP

```bash
cd worker
npm install
npx wrangler login
npm run deploy
```

Then bind **mcp.telerobot.pl** to Worker `telerobot-ai-agent-mcp` and confirm:

```bash
curl -sS https://mcp.telerobot.pl/health
curl -sS -o /dev/null -w "%{http_code}\n" https://mcp.telerobot.pl/mcp
# expect 401 without Authorization
```

## Local Worker test

```bash
cd worker && npm start
# MCP Inspector → http://localhost:8787/mcp
# Header: Authorization: Bearer atok_…
# Header: X-Telerobot-Bot-Id: <bot-uuid>
```

Smoke: `list_bots` → `lookup_number` → `start_call` with `dry_run: true`.

## Form fields (draft)

| Field | Value |
|---|---|
| Organization | TeleRobot / handle `telerobot` |
| Website | https://telerobot.pl |
| Logo | raw GitHub `assets/logo.png` after push |
| List on | Grok Bot, Cursor |
| Server or repo | Public GitHub repo **or** `https://mcp.telerobot.pl/mcp` |
| Short description | Place outbound phone calls from your AI assistant via TeleRobot — lookup, dial, live Q&A, structured result. |

### Reviewer test script

1. Get demo `atok_…` + bot UUID from `hello@telerobot.pl` (or review thread).
2. Install plugin / add remote MCP URL `https://mcp.telerobot.pl/mcp` with Bearer + bot id headers.
3. Ask: “Using TeleRobot, list my AI Agent bots.”
4. Ask for a **dry_run** call to a number you control.
5. Optional: one real short call; answer mid-call question; `get_result`.

## After listing

Request a marketplace **re-index** after material changes. Keep `worker/src` tool surface in sync with root `src/index.mjs` and the panel tarball.
