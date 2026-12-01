#!/usr/bin/env node
/**
 * TeleRobot AI Agent MCP server (stdio).
 * Wraps https://api.telerobot.pl/functions/v1/agent-api
 *
 * Env:
 *   TELEROBOT_API_KEY   — company atok_… (required)
 *   TELEROBOT_API_BASE  — optional override (default prod agent-api base)
 *   TELEROBOT_BOT_ID    — optional default bot_id for start_call
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API_KEY = process.env.TELEROBOT_API_KEY || process.env.TELEROBOT_ATOK || "";
const API_BASE = (
  process.env.TELEROBOT_API_BASE ||
  "https://api.telerobot.pl/functions/v1/agent-api"
).replace(/\/$/, "");
const DEFAULT_BOT_ID = process.env.TELEROBOT_BOT_ID || "";

if (!API_KEY) {
  console.error(
    "TELEROBOT_API_KEY (atok_…) is required. Create one in TeleRobot panel → AI Agent → API keys.",
  );
  process.exit(1);
}

async function api(method, path, body, searchParams) {
  const url = new URL(`${API_BASE}${path}`);
  if (searchParams) {
    for (const [k, v] of Object.entries(searchParams)) {
      if (v != null && v !== "") url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(
      json?.error?.message || json?.message || `HTTP ${res.status}`,
    );
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

function toolResult(data) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

function toolError(e) {
  const payload = {
    ok: false,
    error: e?.body?.error || { message: e?.message || String(e) },
    status: e?.status,
  };
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    isError: true,
  };
}

const server = new McpServer({
  name: "telerobot-ai-agent",
  version: "0.1.0",
});

server.registerTool(
  "lookup_number",
  {
    description:
      "Validate/normalise a phone number, run firewall + geo permission checks before dialling.",
    inputSchema: {
      to: z.string().describe("Phone number in any human format or E.164"),
      country: z.string().optional().describe("ISO country hint, e.g. PL"),
      bot_id: z.string().uuid().optional(),
      force_soft_block: z.boolean().optional(),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      return toolResult(
        await api("POST", "/v1/lookup", {
          to: args.to,
          country: args.country,
          bot_id: args.bot_id || DEFAULT_BOT_ID || undefined,
          force_soft_block: args.force_soft_block,
        }),
      );
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "list_bots",
  {
    description:
      "List AI Agent bots for the authenticated company (id, number, language).",
    inputSchema: {},
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async () => {
    try {
      return toolResult(await api("GET", "/v1/bots"));
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "start_call",
  {
    description:
      "Start an outbound AI Agent call with a brief (objective + to required). Use dry_run=true to preview without dialling.",
    inputSchema: {
      bot_id: z.string().uuid().optional(),
      to: z.string().describe("Callee phone number"),
      objective: z.string().describe("What success looks like on this call"),
      context: z.any().optional(),
      must_collect: z.any().optional(),
      authority: z.any().optional(),
      opener: z.string().optional(),
      principal_name: z.string().optional(),
      principal_form: z.string().optional(),
      language: z.string().optional(),
      max_minutes: z.number().int().min(1).max(30).optional(),
      webhook_url: z.string().url().optional(),
      force_soft_block: z.boolean().optional(),
      dry_run: z.boolean().optional(),
      brief_extra: z
        .record(z.any())
        .optional()
        .describe("Extra brief fields merged in"),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      const botId = args.bot_id || DEFAULT_BOT_ID;
      if (!botId) {
        return toolError(
          new Error("bot_id required (argument or TELEROBOT_BOT_ID env)"),
        );
      }
      const brief = {
        to: args.to,
        objective: args.objective,
        context: args.context,
        must_collect: args.must_collect,
        authority: args.authority,
        opener: args.opener,
        principal_name: args.principal_name,
        principal_form: args.principal_form,
        language: args.language,
        max_minutes: args.max_minutes,
        ...(args.brief_extra || {}),
      };
      return toolResult(
        await api("POST", "/v1/calls", {
          bot_id: botId,
          brief,
          webhook_url: args.webhook_url,
          force_soft_block: args.force_soft_block,
          dry_run: args.dry_run,
        }),
      );
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "wait_for_event",
  {
    description:
      "Long-poll the next call event (question, status, completed). Blocks up to timeout_ms (prefer ≤25000 on cloud agents).",
    inputSchema: {
      call_id: z.string().uuid(),
      after: z.number().int().optional().describe("Last event id seen"),
      timeout_ms: z.number().int().min(1000).max(55000).optional(),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      return toolResult(
        await api("GET", `/v1/calls/${args.call_id}/events`, undefined, {
          after: args.after ?? 0,
          timeout_ms: args.timeout_ms ?? 25000,
        }),
      );
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "answer_question",
  {
    description:
      "Answer a pending ask_requester question from the voice agent.",
    inputSchema: {
      call_id: z.string().uuid(),
      question_id: z.string(),
      answer: z.string(),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      return toolResult(
        await api("POST", `/v1/calls/${args.call_id}/answer`, {
          question_id: args.question_id,
          answer: args.answer,
        }),
      );
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "hangup_call",
  {
    description: "Request Twilio hangup for an in-progress call.",
    inputSchema: {
      call_id: z.string().uuid(),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      return toolResult(
        await api("POST", `/v1/calls/${args.call_id}/hangup`, {}),
      );
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "get_call",
  {
    description: "Get call status (and result fields when terminal).",
    inputSchema: {
      call_id: z.string().uuid(),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      return toolResult(await api("GET", `/v1/calls/${args.call_id}`));
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "get_result",
  {
    description: "Get structured call result only (404 until ready).",
    inputSchema: {
      call_id: z.string().uuid(),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      return toolResult(await api("GET", `/v1/calls/${args.call_id}/result`));
    } catch (e) {
      return toolError(e);
    }
  },
);

server.registerTool(
  "list_calls",
  {
    description: "List recent outbound AI Agent calls (cursor pagination).",
    inputSchema: {
      limit: z.number().int().min(1).max(100).optional(),
      cursor: z.string().optional(),
      bot_id: z.string().uuid().optional(),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      return toolResult(
        await api("GET", "/v1/calls", undefined, {
          limit: args.limit ?? 20,
          cursor: args.cursor,
          bot_id: args.bot_id,
        }),
      );
    } catch (e) {
      return toolError(e);
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
