import { markdownResponse } from "@/lib/agents";
import { yearlyIndexMarkdown } from "@/lib/yearlyMd";

/** Served at /yearly.md (next.config.ts rewrite). Canonical -> /yearly, noindexed. */
export async function GET() {
  const res = markdownResponse(yearlyIndexMarkdown(), "/yearly");
  res.headers.set("X-Robots-Tag", "noindex, follow");
  res.headers.set("Access-Control-Allow-Origin", "*");
  return res;
}
