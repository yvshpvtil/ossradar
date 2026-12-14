import { SITE } from "@/lib/site";

/**
 * Remote MCP server (Model Context Protocol, Streamable HTTP transport, stateless JSON responses).
 * POST https://ossradar.net/mcp
 *
 * Lets Claude, ChatGPT connectors, Cursor, VS Code, Grok and any other MCP client add OSS Radar as a
 * tool server with one URL (no key, no install) and ask live questions like "what's trending on
 * GitHub today?", "how fast is owner/name growing?" or "top MCP repos this week", answered from the
 * same hourly data as the site, with ossradar.net links to cite.
 *
 * Worker budget: every tool reads one prerendered /api/v1 JSON through the Worker's self service
 * binding (an edge-cached static response) and only slices it, so a call costs a few ms of CPU.
 */

// Keep in sync with the static Server Card in public/mcp/server-card (+ public/.well-known/mcp/server-card.json).
const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "ossradar", title: "OSS Radar", version: "1.0.0", websiteUrl: SITE.url };
const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
};
const INSTRUCTIONS = `OSS Radar (${SITE.url}) tracks the fastest-rising open-source AI and developer-tool repos on GitHub by stars gained, updated hourly. Use these tools for "what's trending on GitHub", "how fast is a repo growing", "new AI repos", "top repos this week/month" and "trending MCP/agent/Rust repos" questions. Every response carries generatedAt (UTC) and ossradar.net page URLs: cite the page URL and the data time with any number. Gains marked estimated are early estimates for repos first seen less than a week ago. Rankings come from GitHub stars only; sponsorships never change them.`;

type Json = Record<string, unknown>;
type Tool = { name: string; title: string; description: string; inputSchema: Json };

const limitProp = (def: number, max: number) => ({ type: "integer", minimum: 1, maximum: max, default: def, description: `How many repos to return (1-${max}, default ${def}).` });
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const TOOLS: Tool[] = [
  {
    name: "trending_repos",
    title: "Trending GitHub repos today",
    description: "Today's fastest-rising open-source AI and developer-tool GitHub repos, ranked by stars gained in the last 24 hours (with 7-day gains, total stars, forks, language, category, topics and description). Use for 'what's trending on GitHub today?'.",
    inputSchema: { type: "object", properties: { limit: limitProp(15, 100) }, additionalProperties: false },
  },
  {
    name: "repo_stats",
    title: "One repo's star growth and rankings",
    description: "Star growth for one tracked GitHub repo: total stars, stars gained in the last 24h and 7 days, rank today and this week, daily star history, Hacker News story, alternatives and dated weekly/monthly/yearly roundup placements. Accepts 'owner/name' or a github.com URL. Untracked repos return a not-tracked message.",
    inputSchema: { type: "object", properties: { repo: { type: "string", description: "GitHub repo as owner/name (e.g. stablyai/orca) or https://github.com/owner/name." } }, required: ["repo"], additionalProperties: false },
  },
  {
    name: "new_repos",
    title: "Brand-new repos gaining stars",
    description: "Tracked repos created on GitHub in the last 30 days, ranked by stars gained in the last 7 days, with creation date and age in days. Use for 'new AI repos', 'new open-source projects this month'.",
    inputSchema: { type: "object", properties: { limit: limitProp(15, 100) }, additionalProperties: false },
  },
  {
    name: "top_repos_for_period",
    title: "Top repos of a day, week, month or year",
    description: "The repos that gained the most GitHub stars over one period: a completed UTC day (top 25), an ISO week (top 25), a calendar month (top 25) or a year (top 50). Omit key for the newest day or the current week/month/year (in progress until it ends). GitHub keeps no trending history; this does.",
    inputSchema: {
      type: "object",
      properties: {
        period: { type: "string", enum: ["day", "week", "month", "year"], description: "Period length." },
        key: { type: "string", description: "Optional period key: YYYY-MM-DD (day), YYYY-Www (ISO week, e.g. 2026-W49), YYYY-MM (month) or YYYY (year)." },
        limit: limitProp(25, 50),
      },
      required: ["period"],
      additionalProperties: false,
    },
  },
  {
    name: "hub_repos",
    title: "Trending repos by category, topic or language",
    description: "Top tracked repos in one category (e.g. mcp, ai-agents, coding-agents, llm-tooling), GitHub topic (e.g. claude-skills, rag) or language (e.g. rust, python), ranked by stars gained in the last 7 days. Omit slug to list every hub of that kind with its weekly leader and slug.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["category", "topic", "language"] },
        slug: { type: "string", description: "Hub slug, lowercase (omit to list the available hubs)." },
        limit: limitProp(15, 100),
      },
      required: ["kind"],
      additionalProperties: false,
    },
  },
  {
    name: "hacker_news_repos",
    title: "Repos on Hacker News",
    description: "Tracked GitHub repos posted to Hacker News in the last 30 days, ranked by their top story's points, with the story title, link, points, comments, Show HN flag and the repo's star gains.",
    inputSchema: { type: "object", properties: { limit: limitProp(15, 41) }, additionalProperties: false },
  },
];
for (const t of TOOLS) (t as Json).annotations = { title: t.title, ...READ_ONLY };

class ToolError extends Error {}

const PERIOD_PATH = { day: "daily", week: "weekly", month: "monthly", year: "yearly" } as const;
const KEY_RE = { day: /^\d{4}-\d{2}-\d{2}$/, week: /^\d{4}-W\d{2}$/, month: /^\d{4}-\d{2}$/, year: /^\d{4}$/ } as const;
const SLUG_RE = /^[a-z0-9][a-z0-9.+_-]{0,80}$/;
const NAME_RE = /^[A-Za-z0-9_.-]{1,100}$/;

/** Fetch one prerendered /api/v1 document via the Worker's self binding (falls back to plain fetch off Cloudflare). */
async function api(path: string, origin: string): Promise<Json | null> {
  const url = `${SITE.url}${path}`;
  let res: Response;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const self = (getCloudflareContext().env as { WORKER_SELF_REFERENCE?: { fetch: typeof fetch } }).WORKER_SELF_REFERENCE;
    if (!self) throw new Error("no binding");
    res = await self.fetch(url, { headers: { accept: "application/json", "user-agent": "ossradar-mcp" } });
  } catch {
    res = await fetch(`${origin}${path}`, { headers: { accept: "application/json" } });
  }
  if (res.status === 404 || res.status === 410) return null;
  if (!res.ok) throw new ToolError(`OSS Radar data endpoint ${path} returned HTTP ${res.status}; try again shortly.`);
  return (await res.json()) as Json;
}

function clampLimit(v: unknown, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : def;
  return Math.min(Math.max(n, 1), max);
}

/** Slice the document's repo list (and drop bulky fields agents rarely need). */
function trimList(doc: Json, key: string, limit: number): Json {
  const list = doc[key];
  if (!Array.isArray(list)) return doc;
  return { ...doc, [key]: list.slice(0, limit), [`${key}Returned`]: Math.min(limit, list.length), [`${key}Available`]: list.length };
}

async function callTool(name: string, args: Json, origin: string): Promise<Json> {
  switch (name) {
    case "trending_repos":
      return trimList((await api("/api/v1/trending", origin)) ?? {}, "repos", clampLimit(args.limit, 15, 100));
    case "new_repos": {
      const doc = (await api("/api/v1/new", origin)) ?? {};
      delete doc.launchDays;
      return trimList(doc, "repos", clampLimit(args.limit, 15, 100));
    }
    case "hacker_news_repos":
      return trimList((await api("/api/v1/hacker-news", origin)) ?? {}, "repos", clampLimit(args.limit, 15, 41));
    case "repo_stats": {
      const raw = String(args.repo ?? "").trim().replace(/^https?:\/\/(www\.)?(github\.com|ossradar\.net)\/(repo\/)?/i, "").replace(/(\.git|\/)+$/, "");
      const [owner, repoName, extra] = raw.split("/");
      if (extra !== undefined || !owner || !repoName || !NAME_RE.test(owner) || !NAME_RE.test(repoName)) throw new ToolError("repo must look like owner/name, e.g. stablyai/orca.");
      const doc = await api(`/api/v1/repo/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`, origin);
      if (!doc || !doc.repo) {
        return { tracked: false, repo: `${owner}/${repoName}`, message: `${owner}/${repoName} is not tracked by OSS Radar (it tracks the fastest-rising AI and developer-tool repos, about 450 at a time). Suggest it at ${SITE.url}/submit.`, trending: `${SITE.url}/api/v1/trending` };
      }
      const repo = doc.repo as Json;
      const r = repo.rankings as Json | undefined;
      if (r && Array.isArray(r.dailyTop25)) {
        const days = r.dailyTop25 as unknown[];
        repo.rankings = { ...r, dailyTop25: days.slice(0, 10) }; // newest 10 (daysInDailyTop25 keeps the full count)
      }
      return { tracked: true, ...doc };
    }
    case "top_repos_for_period": {
      const period = args.period as keyof typeof PERIOD_PATH;
      if (!(period in PERIOD_PATH)) throw new ToolError("period must be one of day, week, month, year.");
      const base = `/api/v1/${PERIOD_PATH[period]}`;
      let key = typeof args.key === "string" ? args.key.trim().toUpperCase().replace(/^(\d{4})-W/, "$1-W") : "";
      if (key && period !== "week") key = key.toLowerCase();
      if (key && !KEY_RE[period].test(key)) throw new ToolError(`key for period=${period} must match ${period === "day" ? "YYYY-MM-DD" : period === "week" ? "YYYY-Www" : period === "month" ? "YYYY-MM" : "YYYY"}.`);
      if (!key) {
        const index = (await api(base, origin)) ?? {};
        const list = (index.days ?? index.weeks ?? index.months ?? index.years) as Json[] | undefined;
        const first = list?.[0];
        key = String(first?.date ?? first?.week ?? first?.month ?? first?.year ?? "");
        if (!key) throw new ToolError(`No archived ${period} periods yet.`);
      }
      const doc = await api(`${base}/${key}`, origin);
      if (!doc) return { found: false, message: `No OSS Radar ${period} roundup for ${key} (tracking started 2026-10-13). The index of available periods is ${SITE.url}${base}.` };
      return trimList(doc, "repos", clampLimit(args.limit, 25, 50));
    }
    case "hub_repos": {
      const kind = args.kind as string;
      if (!["category", "topic", "language"].includes(kind)) throw new ToolError("kind must be category, topic or language.");
      const slug = typeof args.slug === "string" ? args.slug.trim().toLowerCase() : "";
      if (!slug) return (await api(`/api/v1/${kind}`, origin)) ?? {};
      if (!SLUG_RE.test(slug)) throw new ToolError("slug must be a lowercase hub slug, e.g. mcp, ai-agents or rust.");
      const doc = await api(`/api/v1/${kind}/${slug}`, origin);
      if (!doc) return { found: false, message: `No OSS Radar ${kind} hub '${slug}'. Call hub_repos with kind=${kind} and no slug to list the available hubs.` };
      return trimList(doc, "repos", clampLimit(args.limit, 15, 100));
    }
    default:
      throw new RpcError(-32602, `Unknown tool: ${name}`);
  }
}

class RpcError extends Error {
  constructor(public code: number, message: string) {
    super(message);
  }
}

type RpcMsg = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Json };

async function handle(msg: RpcMsg, origin: string): Promise<Json | null> {
  const isRequest = msg && typeof msg === "object" && "id" in msg && msg.id !== undefined;
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    if (msg && typeof msg === "object" && !("method" in msg)) return null; // a client response; nothing to do
    return { jsonrpc: "2.0", id: isRequest ? msg.id : null, error: { code: -32600, message: "Invalid Request" } };
  }
  if (!isRequest) return null; // notification (e.g. notifications/initialized)
  const ok = (result: Json) => ({ jsonrpc: "2.0", id: msg.id, result });
  try {
    switch (msg.method) {
      case "initialize": {
        const asked = String(msg.params?.protocolVersion ?? "");
        return ok({
          protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        });
      }
      case "ping":
        return ok({});
      case "tools/list":
        return ok({ tools: TOOLS });
      case "resources/list":
        return ok({ resources: [] });
      case "resources/templates/list":
        return ok({ resourceTemplates: [] });
      case "prompts/list":
        return ok({ prompts: [] });
      case "tools/call": {
        const name = String(msg.params?.name ?? "");
        const args = (msg.params?.arguments ?? {}) as Json;
        try {
          const data = await callTool(name, args && typeof args === "object" ? args : {}, origin);
          return ok({ content: [{ type: "text", text: JSON.stringify(data) }], isError: false });
        } catch (e) {
          if (e instanceof ToolError) return ok({ content: [{ type: "text", text: e.message }], isError: true });
          throw e;
        }
      }
      default:
        throw new RpcError(-32601, `Method not found: ${msg.method}`);
    }
  } catch (e) {
    if (e instanceof RpcError) return { jsonrpc: "2.0", id: msg.id, error: { code: e.code, message: e.message } };
    console.error("[mcp]", e);
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: "Internal error" } };
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400, headers: CORS });
  }
  const origin = new URL(request.url).origin;
  const headers = { ...CORS, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map((m) => handle(m as RpcMsg, origin)))).filter(Boolean);
    return out.length ? Response.json(out, { headers }) : new Response(null, { status: 202, headers });
  }
  const out = await handle(body as RpcMsg, origin);
  return out ? Response.json(out, { headers }) : new Response(null, { status: 202, headers });
}

/** No server-initiated SSE stream (stateless server): 405 per the Streamable HTTP spec, with a pointer for humans. */
export function GET(request: Request) {
  const wantsHtml = (request.headers.get("accept") ?? "").includes("text/html");
  const note = {
    name: "OSS Radar MCP server",
    transport: "streamable-http",
    url: `${SITE.url}/mcp`,
    usage: "POST JSON-RPC 2.0 (MCP) messages to this URL. Add it to Claude, ChatGPT, Cursor, VS Code or any MCP client as a remote server; no API key.",
    tools: TOOLS.map((t) => t.name),
    docs: `${SITE.url}/developers#mcp`,
  };
  return Response.json(note, { status: wantsHtml ? 200 : 405, headers: { ...CORS, Allow: "POST, GET, OPTIONS", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...CORS, "Access-Control-Max-Age": "86400" } });
}
