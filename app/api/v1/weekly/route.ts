import { HISTORY_HEADERS, weeklyIndexJson } from "@/lib/historyApi";

/** GET /api/v1/weekly: every ISO week with archived days (newest first) with its #1 repo and links. Prerendered. */
export async function GET() {
  return Response.json(weeklyIndexJson(), { headers: HISTORY_HEADERS });
}
