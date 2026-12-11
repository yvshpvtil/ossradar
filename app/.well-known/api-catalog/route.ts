import { getData, rankRepos } from "@/lib/data";
import { SITE } from "@/lib/site";

/**
 * RFC 9727 API catalog: the well-known entry point API crawlers and agent frameworks probe to find
 * a site's APIs. A Linkset (RFC 9264) listing the free JSON endpoints with their OpenAPI 3.1
 * description (service-desc), human docs (service-doc) and the agent briefing (describedby).
 * GET/HEAD /.well-known/api-catalog
 */
const TYPE = 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';

function linkset() {
  const api = `${SITE.url}/api/v1`;
  const example = rankRepos(getData().repos, "today")[0]?.fullName ?? "libracoder/kiri";
  return {
    linkset: [
      // The catalog itself: one API (/api/v1: current leaderboard, per-repo data and dated history).
      { anchor: `${SITE.url}/.well-known/api-catalog`, item: [{ href: api, title: `${SITE.name} JSON API v1 (free, no key)` }] },
      {
        anchor: api,
        "service-desc": [{ href: `${api}/openapi.json`, type: "application/openapi+json" }],
        "service-doc": [
          { href: `${SITE.url}/developers`, type: "text/html" },
          { href: `${SITE.url}/developers.md`, type: "text/markdown" },
        ],
        describedby: [
          { href: `${SITE.url}/agents.md`, type: "text/markdown" },
          { href: `${SITE.url}/llms.txt`, type: "text/plain" },
        ],
        // Endpoints (the per-repo one is /api/v1/repo/{owner}/{name}; example shown).
        item: [
          { href: `${api}/trending`, type: "application/json", title: "Top 100 tracked repos by 24h GitHub star gain" },
          { href: `${api}/repo/${example}`, type: "application/json", title: "One tracked repo (/api/v1/repo/{owner}/{name})" },
          { href: `${api}/repos.csv`, type: "text/csv", title: "Every tracked repo as one CSV table (spreadsheets, pandas), ranked by 24h star gain" },
          { href: `${api}/new`, type: "application/json", title: "Brand-new repos: created in the last 30 days, top 100 by 7-day star gain" },
          { href: `${api}/hacker-news`, type: "application/json", title: "Tracked repos on Hacker News in the last 30 days, by top story points, with star growth" },
          { href: `${api}/daily`, type: "application/json", title: "Archived days; /api/v1/daily/{YYYY-MM-DD} = that day's top 25 by star gain" },
          { href: `${api}/weekly`, type: "application/json", title: "Archived ISO weeks; /api/v1/weekly/{YYYY-Www} = that week's top 25" },
          { href: `${api}/monthly`, type: "application/json", title: "Archived months; /api/v1/monthly/{YYYY-MM} = that month's top 25" },
          { href: `${api}/category`, type: "application/json", title: "Category hubs; /api/v1/category/{slug} = that category's top 100 by 7-day star gain" },
          { href: `${api}/topic`, type: "application/json", title: "Topic hubs; /api/v1/topic/{slug} = that GitHub topic's top 100 by 7-day star gain" },
          { href: `${api}/language`, type: "application/json", title: "Language hubs; /api/v1/language/{slug} = that language's top 100 by 7-day star gain" },
          { href: `${api}/yearly`, type: "application/json", title: "Archived years; /api/v1/yearly/{YYYY} = that year's top 50, most days in the daily top 25, monthly top 3" },
        ],
      },
    ],
  };
}

const headers = {
  "Content-Type": TYPE,
  "Cache-Control": "public, max-age=86400",
  "Access-Control-Allow-Origin": "*",
  Link: `<${SITE.url}/.well-known/api-catalog>; rel="api-catalog"`,
  "X-Robots-Tag": "noindex",
};

export function GET() {
  return new Response(JSON.stringify(linkset(), null, 2) + "\n", { headers });
}

export function HEAD() {
  return new Response(null, { headers });
}
