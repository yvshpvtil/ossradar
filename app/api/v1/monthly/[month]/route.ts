import { HISTORY_HEADERS, monthlyJson, notFound } from "@/lib/historyApi";
import { getMonthWindows } from "@/lib/monthly";

export function generateStaticParams() {
  return getMonthWindows().map((m) => ({ month: m.month }));
}

/** GET /api/v1/monthly/{YYYY-MM}: that month's top 25 repos by stars gained (same list as /monthly/{month}). */
export async function GET(_req: Request, ctx: { params: Promise<{ month: string }> }) {
  const { month } = await ctx.params;
  if (!getMonthWindows().some((m) => m.month === month)) return notFound("month (YYYY-MM)", "monthly");
  return Response.json(monthlyJson(month), { headers: HISTORY_HEADERS });
}
