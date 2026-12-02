import { HISTORY_HEADERS, yearlyIndexJson } from "@/lib/historyApi";

/** GET /api/v1/yearly: every calendar year with archived days (newest first) with its #1 repo, coverage note and links. Prerendered. */
export async function GET() {
  return Response.json(yearlyIndexJson(), { headers: HISTORY_HEADERS });
}
