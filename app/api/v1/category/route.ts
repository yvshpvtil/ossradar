import { HUB_HEADERS, hubIndexJson } from "@/lib/hubApi";

/** GET /api/v1/category: every category hub ranked by combined 7-day star gain, with its weekly leader and links. Prerendered. */
export async function GET() {
  return Response.json(hubIndexJson("category"), { headers: HUB_HEADERS });
}
