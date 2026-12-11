import { repoBlurb } from "@/lib/blurb";
import { categoryLabel } from "@/lib/categories";
import { getData, getRepos, rankRepos } from "@/lib/data";
import { SITE } from "@/lib/site";

/**
 * GET /api/v1/repos.csv: every tracked repo as one CSV table (RFC 4180, UTF-8), ranked by stars
 * gained in the last 24 hours. For spreadsheets (Google Sheets =IMPORTDATA, Excel), pandas/R,
 * dataset search engines (listed as a text/csv DataDownload in the Dataset JSON-LD) and chatbot
 * code tools that load a CSV URL directly. Same numbers as /api/v1/trending but all tracked repos,
 * flat columns, no nesting. Prerendered (regenerated each deploy, i.e. hourly; no Worker CPU).
 */
const COLUMNS = [
  "rank_24h", "full_name", "github_url", "ossradar_url", "stars", "stars_gained_24h", "stars_gained_7d", "estimated",
  "forks", "language", "category", "license", "created_at", "pushed_at", "first_seen", "summary", "data_generated_at",
] as const;

function cell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Guard against spreadsheet formula injection from repo descriptions; quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\r\n]/.test(safe) || safe !== s ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function GET() {
  const data = getData();
  const rows = rankRepos(getRepos(), "today").map((r, i) =>
    [
      i + 1, r.fullName, r.url, `${SITE.url}/repo/${r.owner}/${r.name}`, r.stars, r.delta24h, r.delta7d, r.velocityEstimated,
      r.forks, r.language, categoryLabel(r.category), r.license?.spdx ?? r.license?.name ?? null, r.createdAt, r.pushedAt, r.firstSeen,
      repoBlurb(r), data.generatedAt,
    ].map(cell).join(","),
  );
  const body = "\uFEFF" + [COLUMNS.join(","), ...rows].join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8; header=present",
      "Content-Disposition": 'inline; filename="ossradar-repos.csv"',
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=600, s-maxage=600",
      Link: `<${SITE.url}/developers>; rel="describedby", <${SITE.url}/api/v1/trending>; rel="alternate"; type="application/json"`,
    },
  });
}
