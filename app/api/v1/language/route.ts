import { HUB_HEADERS, hubIndexJson } from "@/lib/hubApi";

/** GET /api/v1/language: every language hub ranked by combined 7-day star gain, with its weekly leader and links. Prerendered. */
export async function GET() {
  return Response.json(hubIndexJson("language"), { headers: HUB_HEADERS });
}
