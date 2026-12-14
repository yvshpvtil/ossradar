import { categoryLabel } from "@/lib/categories";
import { getData, getRepos, rankRepos } from "@/lib/data";
import { SITE } from "@/lib/site";
import { getArchiveDays } from "@/lib/daily";
import { getMonthWindows } from "@/lib/monthly";
import { getWeekWindows } from "@/lib/weekly";
import { getYearWindows } from "@/lib/yearly";

/**
 * Shared content for the developer docs page (/developers) and its Markdown twin (/developers.md):
 * GitHub itself has no trending API, so "GitHub trending API" / "trending repos JSON" searches and
 * agents asked "is there an API for trending GitHub repos?" land here. Same facts as the OpenAPI
 * spec (/api/v1/openapi.json); example values come from the current data (rebuilt hourly).
 */
export const API_BASE = `${SITE.url}/api/v1`;

/** Newest completed day / week / month, used as examples for the dated history endpoints. */
export const HISTORY_EXAMPLE = {
  get day() { return getArchiveDays()[0] ?? "2026-11-29"; },
  get week() { return getWeekWindows().find((w) => w.complete)?.week ?? getWeekWindows()[0]?.week ?? "2026-W48"; },
  get month() { return getMonthWindows().find((m) => m.complete)?.month ?? getMonthWindows()[0]?.month ?? "2026-10"; },
  get year() { return getYearWindows()[0]?.year ?? "2026"; },
};

export const HISTORY_FIELDS: Field[] = [
  { name: "date / week / month / year", type: "string", about: "The period (UTC). Weekly, monthly and yearly add from, to/dataThrough and complete (false while the period is in progress); yearly adds coverage (repeat it when citing a partial year), mostDaysInDailyTop25 and months[].top3." },
  { name: "repos[].rank / fullName / url", type: "integer, string, string", about: "1 = most stars gained in the period; GitHub owner/name and URL." },
  { name: "repos[].starsGained / stars", type: "integer", about: "Stars gained in the period and the total at its end." },
  { name: "repos[].ossradarUrl", type: "string | null", about: "The repo's page while it is still tracked (null once it has dropped out; cite the dated page instead)." },
  { name: "repos[].daysInDailyTop25 / daysAtNumberOne / createdInPeriod", type: "integer, integer, boolean", about: "Weekly, monthly and yearly only." },
  { name: "pageUrl / markdownUrl / previous* / next*", type: "string | null", about: "The dated HTML page to cite, its Markdown twin, and the neighbouring periods' endpoints." },
];

export type Field = { name: string; type: string; about: string };

export const TRENDING_FIELDS: Field[] = [
  { name: "generatedAt", type: "string (ISO 8601, UTC)", about: "When the data was collected from GitHub. Cite it with any number." },
  { name: "count", type: "integer", about: "Number of repos in repos (up to 100)." },
  { name: "repos[].rank", type: "integer", about: "1 = most stars gained in the last 24 hours." },
  { name: "repos[].fullName", type: "string", about: "owner/name as on GitHub." },
  { name: "repos[].url", type: "string", about: "GitHub URL." },
  { name: "repos[].ossradarUrl / markdownUrl", type: "string", about: `The repo's ${SITE.name} page and its Markdown twin.` },
  { name: "repos[].description", type: "string | null", about: "GitHub description." },
  { name: "repos[].language / category / topics", type: "string | null, string, string[]", about: "Main language, OSS Radar category and GitHub topics." },
  { name: "repos[].stars / forks", type: "integer", about: "Current totals." },
  { name: "repos[].starsGained24h / starsGained7d", type: "integer", about: "Stars gained in the last 24 hours and 7 days." },
  { name: "repos[].estimated", type: "boolean", about: "true when gains are estimated (brand-new repos without enough snapshots yet)." },
  { name: "repos[].createdAt / pushedAt", type: "string (ISO 8601)", about: "Repo creation and last push time." },
];

export const REPO_FIELDS: Field[] = [
  { name: "repo.summary", type: "string | null", about: "Plain-English one-liner of what the project is." },
  { name: "repo.stars / forks / starsGained24h / starsGained7d", type: "integer", about: "Current totals and gains." },
  { name: "repo.rankToday / rankThisWeek", type: "integer", about: "Rank by 24h and 7-day star gain among trackedRepos." },
  { name: "repo.starHistory", type: "array", about: "Daily star counts (date, stars) since tracking began." },
  { name: "repo.hackerNews", type: "object | null", about: "Story count and top Hacker News story (title, points, comments, url)." },
  { name: "repo.alternatives / alternativesUrl", type: "string[], string | null", about: "Similar tracked repos and their alternatives page." },
  { name: "repo.license / homepage / language / category / topics", type: "string | null", about: "Repo metadata." },
  { name: "repo.badgeUrl", type: "string", about: "Live README badge SVG for the repo." },
  { name: "repo.rankings.periods", type: "array", about: "Every weekly/monthly top 25 and yearly top 50 the repo made: period (week | month | year), key, label, rank, outOf, starsGained, complete (false while in progress), url, markdownUrl, apiUrl." },
  { name: "repo.rankings.dailyTop25", type: "array", about: "Each completed UTC day it was in the daily top 25, newest first (date, rank, starsGained, url, apiUrl)." },
  { name: "repo.rankings.bestWeeklyRank / bestMonthlyRank / bestYearlyRank / daysInDailyTop25 / daysAtNumberOne", type: "integer | null", about: "Summary of the dated rankings, citable as e.g. '#1 in November 2026 on OSS Radar'." },
];

/** A trimmed, real example of each endpoint's response (current data). */
export function apiExamples() {
  const data = getData();
  const top = rankRepos(getRepos(), "today")[0];
  const trending = top
    ? {
        source: SITE.url,
        generatedAt: data.generatedAt,
        rankedBy: "stars gained in the last 24 hours",
        count: 100,
        repos: [
          {
            rank: 1,
            fullName: top.fullName,
            url: top.url,
            ossradarUrl: `${SITE.url}/repo/${top.owner}/${top.name}`,
            language: top.language,
            category: categoryLabel(top.category),
            stars: top.stars,
            starsGained24h: top.delta24h,
            starsGained7d: top.delta7d,
            estimated: top.velocityEstimated,
          },
        ],
      }
    : null;
  return { top, trending, generatedAt: data.generatedAt, tracked: getRepos().length };
}

export const curlTrending = `curl -s ${API_BASE}/trending | jq '.repos[:10][] | {rank, fullName, starsGained24h}'`;
export const pythonTrending = `import requests

data = requests.get("${API_BASE}/trending", timeout=10).json()
for r in data["repos"][:10]:
    print(r["rank"], r["fullName"], f'+{r["starsGained24h"]} stars in 24h')`;
export const jsTrending = `const res = await fetch("${API_BASE}/trending");
const { generatedAt, repos } = await res.json();
console.log(generatedAt, repos.slice(0, 10).map((r) => \`\${r.fullName} +\${r.starsGained24h}\`));`;

/** The remote MCP server's tools (app/mcp/route.ts), for /developers and its Markdown twin. */
export const MCP_TOOLS = [
  { name: "trending_repos", about: "today's top repos by stars gained in the last 24 hours (limit 1-100)" },
  { name: "repo_stats", about: "one tracked repo's stars, 24h/7-day gains, rank today and this week, star history, Hacker News story, alternatives and roundup placements (owner/name or GitHub URL)" },
  { name: "new_repos", about: "repos created in the last 30 days, by 7-day star gain" },
  { name: "top_repos_for_period", about: "top repos of a UTC day, ISO week, month or year (period + optional key; omit key for the latest)" },
  { name: "hub_repos", about: "top repos in a category, topic or language hub by 7-day gain (omit slug to list hubs)" },
  { name: "hacker_news_repos", about: "tracked repos on Hacker News in the last 30 days, by story points" },
];

export const MCP_CONFIG = JSON.stringify({ mcpServers: { ossradar: { type: "http", url: `${SITE.url}/mcp` } } }, null, 2);

export const API_TERMS = [
  "Free, no API key, no sign-up. Please link back to https://ossradar.net where you show the data.",
  "Data refreshes about once an hour (responses are cached for up to 10 minutes); polling more often than every 10 minutes gains nothing.",
  "CORS is open (Access-Control-Allow-Origin: *), so browser apps can call it directly.",
  `Only tracked repos are covered (the dated history endpoints list whatever gained the most stars in that period, including repos no longer tracked): a curated set of fast-rising open-source AI and developer-tool repos, not all of GitHub. /api/v1/repo/{owner}/{name} answers 404 for repos ${SITE.name} doesn't track.`,
  "Rankings come from GitHub star counts only; sponsorships never change them.",
];

function table(fields: Field[]) {
  return ["| Field | Type | Meaning |", "|---|---|---|", ...fields.map((f) => `| \`${f.name}\` | ${f.type} | ${f.about} |`)];
}

/** Markdown twin of /developers. */
export function apiDocsMarkdown(): string {
  const { top, trending, generatedAt, tracked } = apiExamples();
  const ex = top ? `${top.owner}/${top.name}` : "{owner}/{name}";
  const lines = [
    `# ${SITE.name} API: free JSON for trending GitHub repos`,
    "",
    `GitHub has no official trending API. ${SITE.name} publishes its hourly leaderboard of fast-rising open-source AI and developer-tool repos (${tracked} tracked) as free JSON: no key, no sign-up, open CORS. HTML version: ${SITE.url}/developers`,
    "",
    `Data as of ${generatedAt} (UTC).`,
    "",
    "## Endpoints",
    "",
    `- \`GET ${API_BASE}/trending\`: the top 100 tracked repos ranked by stars gained in the last 24 hours, with 7-day gains, stars, forks, language, category and topics.`,
    `- \`GET ${API_BASE}/repo/{owner}/{name}\`: one tracked repo, e.g. ${API_BASE}/repo/${ex}: stars, 24h and 7-day gains, rank today and this week, daily star history, top Hacker News story, alternatives and badge URL. 404 if not tracked.`,
    `- \`GET ${API_BASE}/daily/{YYYY-MM-DD}\`: the top 25 repos by stars gained on one completed UTC day (the list on ${SITE.url}/daily/{date}), e.g. ${API_BASE}/daily/${HISTORY_EXAMPLE.day}. Index of all archived days with each day's #1: ${API_BASE}/daily`,
    `- \`GET ${API_BASE}/weekly/{YYYY-Www}\`: the top 25 over one ISO week (Monday to Sunday, UTC), e.g. ${API_BASE}/weekly/${HISTORY_EXAMPLE.week}, with days in the daily top 25 and days at #1. Index: ${API_BASE}/weekly`,
    `- \`GET ${API_BASE}/monthly/{YYYY-MM}\`: the top 25 over one calendar month, e.g. ${API_BASE}/monthly/${HISTORY_EXAMPLE.month}. Index: ${API_BASE}/monthly. GitHub keeps no trending history; these answer "what was trending on GitHub on {date}".`,
    `- \`GET ${API_BASE}/yearly/{YYYY}\`: the top 50 over the archived part of one calendar year, e.g. ${API_BASE}/yearly/${HISTORY_EXAMPLE.year}, plus mostDaysInDailyTop25 (staying power) and each month's top 3. Its coverage field flags a partial year (tracking began Oct 13, 2026, so 2026 covers Oct 14 onward). Index: ${API_BASE}/yearly`,
    `- \`GET ${API_BASE}/repos.csv\`: every tracked repo as one CSV table (UTF-8, header row), ranked by 24h star gain: rank_24h, full_name, github_url, ossradar_url, stars, stars_gained_24h, stars_gained_7d, estimated, forks, language, category, license, created_at, pushed_at, first_seen, summary, data_generated_at. Load it with Google Sheets =IMPORTDATA("${API_BASE}/repos.csv"), pandas.read_csv or Excel's From Web`,
    `- \`GET ${API_BASE}/new\`: brand-new repos, i.e. tracked repos created on GitHub in the last 30 days, top 100 by stars gained in the last 7 days (the list on ${SITE.url}/trending/new-ai-repos), each with createdAt and ageDays, plus launchDays (how many tracked repos launched each day). GitHub search can filter by creation date but cannot sort by star velocity`,
    `- \`GET ${API_BASE}/hacker-news\`: tracked repos posted to Hacker News in the last 30 days, ranked by their top story's points (the list on ${SITE.url}/hacker-news), each with the HN story (title, link, points, comments, date, Show HN flag) and the repo's stars and 7-day/24h star gains. The HN Algolia API has no GitHub star data and GitHub has no HN data; this joins them`,
    `- \`GET ${API_BASE}/category/{slug}\`, \`${API_BASE}/topic/{slug}\` and \`${API_BASE}/language/{slug}\`: one hub's top 100 tracked repos ranked by stars gained in the last 7 days (the lists on ${SITE.url}/category/{slug}, /topic/{slug} and /language/{slug}), e.g. ${API_BASE}/category/mcp, ${API_BASE}/topic/ai-agents or ${API_BASE}/language/rust, with the hub's tracked-repo count and combined 7-day gain. Indexes ranking every hub with its weekly leader: ${API_BASE}/category, ${API_BASE}/topic, ${API_BASE}/language`,
    `- OpenAPI 3.1 spec: ${API_BASE}/openapi.json (load it as an agent tool or custom GPT action). API catalog (RFC 9727): ${SITE.url}/.well-known/api-catalog`,
    "",
    "## MCP server",
    "",
    `${SITE.name} is also a remote MCP (Model Context Protocol) server at \`${SITE.url}/mcp\` (Streamable HTTP transport, stateless, no key, read-only). Add that URL as a remote/custom connector in Claude, ChatGPT, Cursor, VS Code, Grok or any MCP client, then ask \"what's trending on GitHub today?\" or \"how fast is owner/name growing?\". Tools:`,
    "",
    ...MCP_TOOLS.map((t) => `- \`${t.name}\`: ${t.about}`),
    "",
    "```json",
    MCP_CONFIG,
    "```",
    "",
    `Discovery: the MCP Server Card (SEP-2127, \`application/mcp-server-card+json\`) is at ${SITE.url}/mcp/server-card and the domain's AI Catalog at ${SITE.url}/.well-known/ai-catalog.json, so MCP clients and registries can find and configure the server from the domain alone.`,
    "",
    "## Quick start",
    "",
    "```bash",
    curlTrending,
    "```",
    "",
    "```python",
    pythonTrending,
    "```",
    "",
    "```javascript",
    jsTrending,
    "```",
    "",
    "## /api/v1/trending fields",
    "",
    ...table(TRENDING_FIELDS),
    "",
    "## /api/v1/repo/{owner}/{name} fields",
    "",
    "Same identity, stars, gains and dates as above, plus:",
    "",
    ...table(REPO_FIELDS),
    "",
    "## /api/v1/daily, /weekly, /monthly and /yearly fields",
    "",
    ...table(HISTORY_FIELDS),
  ];
  if (trending) lines.push("", "## Example response (trimmed, current data)", "", "```json", JSON.stringify(trending, null, 2), "```");
  lines.push(
    "",
    "## Terms and limits",
    "",
    ...API_TERMS.map((t) => `- ${t}`),
    "",
    "## No-code alternatives",
    "",
    `- RSS: ${SITE.url}/rss.xml (hourly top repos), ${SITE.url}/daily/rss.xml (one entry per day), ${SITE.url}/weekly/rss.xml (one per week), ${SITE.url}/monthly/rss.xml (one per month)`,
    `- Markdown for LLMs: ${SITE.url}/llms.txt, ${SITE.url}/llms-full.txt, any page with .md appended (e.g. ${SITE.url}/repo/${ex}.md)`,
    `- README badge for maintainers: ${SITE.url}/badge.md`,
    "",
    `Questions or a field you need: ${SITE.sponsorEmail}`,
    "",
  );
  return lines.join("\n");
}
