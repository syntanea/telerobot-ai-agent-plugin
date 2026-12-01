/**
 * TeleRobot AI Agent — Streamable HTTP MCP on Cloudflare Workers.
 * Proxies tool calls to https://api.telerobot.pl/functions/v1/agent-api
 *
 * Auth (per request):
 *   Authorization: Bearer atok_…
 *   X-Telerobot-Bot-Id: <uuid>   (optional default for start_call)
 */
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

const DEFAULT_API_BASE =
  "https://api.telerobot.pl/functions/v1/agent-api";

type Env = Cloudflare.Env & {
  /** Public hostname(s) for Host allowlist, comma-separated. */
  MCP_ALLOWED_HOSTNAMES?: string;
};

type ClientAuth = {
  apiKey: string;
  defaultBotId: string;
  apiBase: string;
};

function extractBearer(request: Request): string | null {
  const header = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1].trim();
  return token || null;
}

function unauthorized(message = "Authorization Bearer atok_… required"): Response {
  return new Response(JSON.stringify({ error: { message } }), {
    status: 401,
    headers: {
      "Content-Type": "application/json",
      "WWW-Authenticate":
        'Bearer realm="telerobot-ai-agent", error="invalid_token"',
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        "Authorization, Content-Type, Accept, X-Telerobot-Bot-Id, Mcp-Session-Id",
    },
  });
}

async function agentApi(
  auth: ClientAuth,
  method: string,
  path: string,
  body?: unknown,
  searchParams?: Record<string, string | number | undefined | null>,
): Promise<unknown> {
  const url = new URL(`${auth.apiBase}${path}`);
  if (searchParams) {
    for (const [k, v] of Object.entries(searchParams)) {
      if (v != null && v !== "") url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${auth.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const errBody = json as { error?: { message?: string }; message?: string };
    const err = new Error(
      errBody?.error?.message || errBody?.message || `HTTP ${res.status}`,
    ) as Error & { status?: number; body?: unknown };
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

function toolResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function toolError(e: unknown) {
  const err = e as { body?: { error?: unknown }; message?: string; status?: number };
  const payload = {
    ok: false,
    error: err?.body?.error || { message: err?.message || String(e) },
    status: err?.status,
  };
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
    isError: true,
  };
}

function createServer(auth: ClientAuth) {
  const server = new McpServer({
    name: "telerobot-ai-agent",
    version: "0.1.0",
  });

  server.registerTool(
    "lookup_number",
    {
      description:
        "Validate/normalise a phone number, run firewall + geo permission checks before dialling.",
      inputSchema: z.object({
        to: z.string().describe("Phone number in any human format or E.164"),
        country: z.string().optional().describe("ISO country hint, e.g. PL"),
        bot_id: z.string().uuid().optional(),
        force_soft_block: z.boolean().optional(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        return toolResult(
          await agentApi(auth, "POST", "/v1/lookup", {
            to: args.to,
            country: args.country,
            bot_id: args.bot_id || auth.defaultBotId || undefined,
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
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async () => {
      try {
        return toolResult(await agentApi(auth, "GET", "/v1/bots"));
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
      inputSchema: z.object({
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
          .record(z.string(), z.any())
          .optional()
          .describe("Extra brief fields merged in"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const botId = args.bot_id || auth.defaultBotId;
        if (!botId) {
          return toolError(
            new Error(
              "bot_id required (argument or X-Telerobot-Bot-Id header)",
            ),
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
          await agentApi(auth, "POST", "/v1/calls", {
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
        "Long-poll the next call event (question, status, completed). Prefer timeout_ms ≤ 25000 on cloud agents.",
      inputSchema: z.object({
        call_id: z.string().uuid(),
        after: z.number().int().optional().describe("Last event id seen"),
        timeout_ms: z.number().int().min(1000).max(55000).optional(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        return toolResult(
          await agentApi(auth, "GET", `/v1/calls/${args.call_id}/events`, undefined, {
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
      inputSchema: z.object({
        call_id: z.string().uuid(),
        question_id: z.string(),
        answer: z.string(),
      }),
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
          await agentApi(auth, "POST", `/v1/calls/${args.call_id}/answer`, {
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
      inputSchema: z.object({
        call_id: z.string().uuid(),
      }),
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
          await agentApi(auth, "POST", `/v1/calls/${args.call_id}/hangup`, {}),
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
      inputSchema: z.object({
        call_id: z.string().uuid(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        return toolResult(
          await agentApi(auth, "GET", `/v1/calls/${args.call_id}`),
        );
      } catch (e) {
        return toolError(e);
      }
    },
  );

  server.registerTool(
    "get_result",
    {
      description: "Get structured call result only (404 until ready).",
      inputSchema: z.object({
        call_id: z.string().uuid(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        return toolResult(
          await agentApi(auth, "GET", `/v1/calls/${args.call_id}/result`),
        );
      } catch (e) {
        return toolError(e);
      }
    },
  );

  server.registerTool(
    "list_calls",
    {
      description: "List recent outbound AI Agent calls (cursor pagination).",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(100).optional(),
        cursor: z.string().optional(),
        bot_id: z.string().uuid().optional(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        return toolResult(
          await agentApi(auth, "GET", "/v1/calls", undefined, {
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

  return server;
}

function handlerOptions(env: Env) {
  const allowed = (env.MCP_ALLOWED_HOSTNAMES || "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  return {
    route: "/mcp" as const,
    ...(allowed.length
      ? {
          allowedHostnames: allowed,
          allowedOriginHostnames: "*" as const,
        }
      : {}),
  };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
          "Access-Control-Allow-Headers":
            "Authorization, Content-Type, Accept, X-Telerobot-Bot-Id, Mcp-Session-Id",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      return Response.json({
        ok: true,
        name: "telerobot-ai-agent",
        transport: "streamable-http",
        mcp: "/mcp",
      });
    }

    if (url.pathname !== "/mcp") {
      return new Response("Not found", { status: 404 });
    }

    const apiKey = extractBearer(request);
    if (!apiKey) {
      return unauthorized();
    }

    const auth: ClientAuth = {
      apiKey,
      defaultBotId: (request.headers.get("X-Telerobot-Bot-Id") || "").trim(),
      apiBase: (env.TELEROBOT_API_BASE || DEFAULT_API_BASE).replace(/\/$/, ""),
    };

    const handler = createMcpHandler(() => createServer(auth), handlerOptions(env));
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
