import { HUB_HEADERS, hubJson, hubNotFound, hubSlugs } from "@/lib/hubApi";

export function generateStaticParams() {
  return hubSlugs("language").map((slug) => ({ slug }));
}

/** GET /api/v1/language/{slug}: the same repos as /language/{slug}, top 100 by stars gained this week. Prerendered. */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const body = hubJson("language", slug);
  return body ? Response.json(body, { headers: HUB_HEADERS }) : hubNotFound("language");
}
