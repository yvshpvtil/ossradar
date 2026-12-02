import { HISTORY_HEADERS, notFound, yearlyJson } from "@/lib/historyApi";
import { getYearWindows } from "@/lib/yearly";

export function generateStaticParams() {
  return getYearWindows().map((y) => ({ year: y.year }));
}

/** GET /api/v1/yearly/{YYYY}: that year's top 50 repos by stars gained (same data as /yearly/{year}). */
export async function GET(_req: Request, ctx: { params: Promise<{ year: string }> }) {
  const { year } = await ctx.params;
  if (!getYearWindows().some((y) => y.year === year)) return notFound("year (YYYY)", "yearly");
  return Response.json(yearlyJson(year), { headers: HISTORY_HEADERS });
}
