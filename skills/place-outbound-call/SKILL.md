---
name: place-outbound-call
description: Place an outbound phone call with TeleRobot AI Agent via MCP. Use when the user wants you to call someone, confirm an appointment by phone, collect spoken information, or follow up on a prior TeleRobot call.
---

# Place an outbound call (TeleRobot AI Agent)

## Acceptable use

Follow https://telerobot.pl/acceptable-use

- Only call numbers the user supplies or clearly intends.
- No cold calling, lead-gen, or marketing campaigns.
- Do not hide that the callee is speaking with an AI / TeleRobot.

## Credentials

Configured via plugin variables (never invent, never echo back):

- `TELEROBOT_API_KEY` — company `atok_…` (sent as `Authorization: Bearer`)
- `TELEROBOT_BOT_ID` — AI Agent bot UUID (sent as `X-Telerobot-Bot-Id`)

Remote MCP: `https://mcp.telerobot.pl/mcp` (Streamable HTTP).

## Workflow

Prefer MCP tools in this order:

1. Confirm with the user: number, objective, and any authority limits (unless already confirmed).
2. `lookup_number` — check firewall / geo before dialling.
3. `start_call` with `dry_run: true` first when unsure; then real dial without `dry_run`.
4. Loop `wait_for_event` (`timeout_ms` ≤ 25000 on cloud agents).
5. On `question` events → `answer_question` quickly (person is on hold).
6. When terminal → `get_result`. Use `hangup_call` only if the user asks to end early.

## Safety

- Respect `HARD_BLOCK` / `SOFT_BLOCK` / `GEO_BLOCKED` / `spend_cap` / `concurrency`.
- Soft blocks need the user's explicit yes before `force_soft_block: true`.
- Keep `max_minutes` modest (default server cap applies; hard ceiling 30).

## Tools

`lookup_number`, `list_bots`, `start_call`, `wait_for_event`, `answer_question`, `hangup_call`, `get_call`, `get_result`, `list_calls`.
