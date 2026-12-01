# TeleRobot AI Agent — phone calls for your AI assistant

**English** · [Polski](./README.pl.md)

<p align="center">
  <img src="assets/logo.png" alt="TeleRobot" width="128" height="128" />
</p>

**Give Grok Bot, Cursor, Claude, and other AI assistants a real Polish phone line.**  
This plugin connects your agent to [TeleRobot](https://telerobot.pl) over MCP so it can place outbound voice calls, stay in the loop while the call is live, and bring back a clear result.

Built for **small businesses** and **personal use** in Poland: confirm appointments, chase a delivery, ask a quick question, follow up with a client — without sitting on hold yourself.

| | |
|---|---|
| **Product** | [telerobot.pl](https://telerobot.pl) |
| **Live MCP** | `https://mcp.telerobot.pl/mcp` |
| **Plugin id** | `telerobot-ai-agent` |
| **Acceptable use** | [telerobot.pl/acceptable-use](https://telerobot.pl/acceptable-use) |

---

## Why this exists

Your assistant is already good at planning and writing. It is bad at **phoning someone in Polish** and coming back with what was said.

TeleRobot is a leading Polish AI voice platform. This repository is the **open plugin** that wires that capability into agents that speak MCP — starting with **Grok Bot** and **Cursor**, and usable from Claude Desktop / Claude Code and any client that can call a remote MCP server.

You keep the conversation with your assistant. TeleRobot runs the voice call. Your agent gets status, mid-call questions, and a structured summary when the call ends.

---

## Who it’s for

**Small business**  
Salons, clinics, trades, local services — “call the customer and confirm tomorrow at 10”, “ask if the part arrived”, “check whether they’re still coming”.

**Personal use**  
Call the dentist, the courier, the school office, a friend you’re coordinating with — when you’d rather ask your assistant to handle the phone hop.

Not for cold calling, spam, or lead-gen blasts. See the [acceptable use policy](https://telerobot.pl/acceptable-use).

---

## What your agent can do

Once the plugin is connected:

1. **Look up** a number (normalise + safety checks) before dialling  
2. **Start** an outbound call with a short brief (who, why, what success looks like) — including a **dry run** with no dial  
3. **Follow the call live** — status events, and questions from the voice agent when it needs your input  
4. **Answer** those questions so the callee isn’t left hanging  
5. **Get the result** — summary, details, commitments, open questions — or hang up early if needed  

Under the hood that is a TeleRobot **AI Agent** bot (Polish voice by default) on a real number, driven by your assistant through MCP tools.

---

## Quick start (Grok Bot)

Until the marketplace listing is live, add a **custom remote MCP** connector:

1. Open **Connect apps** → add a custom connector (Remote HTTPS)  
2. **Server URL:** `https://mcp.telerobot.pl/mcp`  
3. Headers:
   - `Authorization`: `Bearer atok_…` (API key from TeleRobot panel → AI Agent → API keys)  
   - `X-Telerobot-Bot-Id`: your AI Agent bot UUID  
4. Ask e.g. *“Using TeleRobot, list my AI Agent bots”* then *“Dry-run a call to … with objective: …”*

After marketplace approval, install **TeleRobot** / `telerobot-ai-agent` from Connect apps and set the same two variables in plugin settings.

---

## Other assistants (Cursor, Claude, …)

Same remote MCP:

```json
{
  "mcpServers": {
    "telerobot-ai-agent": {
      "url": "https://mcp.telerobot.pl/mcp",
      "headers": {
        "Authorization": "Bearer atok_…",
        "X-Telerobot-Bot-Id": "uuid-of-ai-agent-bot"
      }
    }
  }
}
```

**stdio fallback** (local Node, Claude Desktop / offline):

```json
{
  "mcpServers": {
    "telerobot-ai-agent": {
      "command": "npx",
      "args": ["-y", "https://panel.telerobot.pl/mcp/ai-agent-mcp.tgz"],
      "env": {
        "TELEROBOT_API_KEY": "atok_…",
        "TELEROBOT_BOT_ID": "uuid-of-ai-agent-bot"
      }
    }
  }
}
```

REST (no MCP): `https://api.telerobot.pl/functions/v1/agent-api` with the same Bearer token.

---

## MCP tools

| Tool | Kind | Purpose |
|---|---|---|
| `lookup_number` | read | Normalise + firewall / geo checks |
| `list_bots` | read | List your AI Agent bots |
| `start_call` | write | Place a call (or `dry_run`) |
| `wait_for_event` | read | Long-poll next event |
| `answer_question` | write | Answer a live question from the voice agent |
| `hangup_call` | write | Request hangup |
| `get_call` | read | Status (+ result when finished) |
| `get_result` | read | Structured result only |
| `list_calls` | read | Recent calls |

Skill included: [`skills/place-outbound-call`](./skills/place-outbound-call/SKILL.md) — workflow guidance for agents that load skills.

---

## What’s in this repo

```text
.cursor-plugin/plugin.json   # Grok Bot / Cursor marketplace manifest
mcp.json                     # Streamable HTTP MCP + ${VAR} headers
worker/                      # Cloudflare Worker (live at mcp.telerobot.pl)
src/index.mjs                # stdio MCP server (MIT)
skills/place-outbound-call/  # call workflow skill
assets/logo.png
```

The **plugin is free and MIT-licensed**. TeleRobot’s hosted voice API and panel are a separate product (account + plan required).

Developer notes: [`SUBMISSION.md`](./SUBMISSION.md) (marketplace checklist), [`worker/README.md`](./worker/README.md) (deploy the MCP Worker).

---

## Safety

- Confirm number and objective before a real dial  
- Soft/hard blocks, geo rules, spend and concurrency caps are enforced server-side  
- Disclose AI / TeleRobot on the call (server-enforced opening)  
- Follow [acceptable use](https://telerobot.pl/acceptable-use)

---

## License

MIT — see [`LICENSE`](./LICENSE).
