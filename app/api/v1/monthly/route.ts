import { HISTORY_HEADERS, monthlyIndexJson } from "@/lib/historyApi";

/** GET /api/v1/monthly: every month with archived days (newest first) with its #1 repo and links. Prerendered. */
export async function GET() {
  return Response.json(monthlyIndexJson(), { headers: HISTORY_HEADERS });
}
