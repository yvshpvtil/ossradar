import { HISTORY_HEADERS, dailyIndexJson } from "@/lib/historyApi";

/** GET /api/v1/daily: every archived UTC day (newest first) with its #1 repo and links. Prerendered. */
export async function GET() {
  return Response.json(dailyIndexJson(), { headers: HISTORY_HEADERS });
}
