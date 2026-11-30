import { getArchiveDays } from "@/lib/daily";
import { HISTORY_HEADERS, dailyJson, notFound } from "@/lib/historyApi";

export function generateStaticParams() {
  return getArchiveDays().map((date) => ({ date }));
}

/** GET /api/v1/daily/{YYYY-MM-DD}: that day's top 25 repos by stars gained (same list as /daily/{date}). */
export async function GET(_req: Request, ctx: { params: Promise<{ date: string }> }) {
  const { date } = await ctx.params;
  if (!getArchiveDays().includes(date)) return notFound("day (YYYY-MM-DD, UTC)", "daily");
  return Response.json(dailyJson(date), { headers: HISTORY_HEADERS });
}
