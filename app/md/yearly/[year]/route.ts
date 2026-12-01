import { markdownResponse } from "@/lib/agents";
import { getYearWindows } from "@/lib/yearly";
import { yearlyMarkdown } from "@/lib/yearlyMd";

// Snapshots are read at build time, so every year is prerendered.
export function generateStaticParams() {
  return getYearWindows().map((w) => ({ year: w.year }));
}

/** Served at /yearly/{YYYY}.md (next.config.ts rewrite). Canonical -> the HTML page, noindexed. */
export async function GET(_req: Request, ctx: { params: Promise<{ year: string }> }) {
  const { year } = await ctx.params;
  if (!getYearWindows().some((w) => w.year === year)) return new Response("Not an archived year\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const res = markdownResponse(yearlyMarkdown(year), `/yearly/${year}`);
  res.headers.set("X-Robots-Tag", "noindex, follow");
  res.headers.set("Access-Control-Allow-Origin", "*");
  return res;
}
