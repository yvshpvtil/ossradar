import { HISTORY_HEADERS, notFound, weeklyJson } from "@/lib/historyApi";
import { getWeekWindows } from "@/lib/weekly";

export function generateStaticParams() {
  return getWeekWindows().map((w) => ({ week: w.week }));
}

/** GET /api/v1/weekly/{YYYY-Www}: that ISO week's top 25 repos by stars gained (same list as /weekly/{week}). */
export async function GET(_req: Request, ctx: { params: Promise<{ week: string }> }) {
  const { week } = await ctx.params;
  if (!getWeekWindows().some((w) => w.week === week)) return notFound("ISO week (YYYY-Www)", "weekly");
  return Response.json(weeklyJson(week), { headers: HISTORY_HEADERS });
}
