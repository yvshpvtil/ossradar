import { markdownResponse } from "@/lib/agents";
import { statsMarkdown } from "@/lib/statsMd";

/**
 * Served at /stats.md (next.config rewrite) and to Accept: text/markdown on /stats (proxy.ts).
 * Built from disk at build time (rebuilt hourly). Canonical points at the HTML page; noindexed.
 */
export async function GET() {
  const res = markdownResponse(statsMarkdown(), "/stats");
  res.headers.set("X-Robots-Tag", "noindex, follow");
  res.headers.set("Access-Control-Allow-Origin", "*");
  return res;
}
