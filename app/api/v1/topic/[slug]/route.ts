import { HUB_HEADERS, hubJson, hubNotFound, hubSlugs } from "@/lib/hubApi";

export function generateStaticParams() {
  return hubSlugs("topic").map((slug) => ({ slug }));
}

/** GET /api/v1/topic/{slug}: the same repos as /topic/{slug}, top 100 by stars gained this week. Prerendered. */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const body = hubJson("topic", slug);
  return body ? Response.json(body, { headers: HUB_HEADERS }) : hubNotFound("topic");
}
