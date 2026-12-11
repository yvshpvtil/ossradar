import { getData } from "@/lib/data";
import { SITE } from "@/lib/site";

/**
 * OpenAPI 3.1 description of the free public JSON API, so agent frameworks, custom GPT actions and
 * API directories can discover and call /api/v1/trending, /api/v1/repo/{owner}/{name}, /api/v1/new, /api/v1/hacker-news, the category/topic/language hubs and the dated /api/v1/daily, /weekly, /monthly, /yearly history without
 * reverse-engineering the responses. Static (regenerated each deploy, i.e. hourly).
 * GET /api/v1/openapi.json
 */
const num = { type: "integer" } as const;
const str = { type: "string" } as const;
const nstr = { type: ["string", "null"] } as const;
const strArr = { type: "array", items: str } as const;

const baseRepo = {
  fullName: { ...str, description: "owner/name on GitHub" },
  url: { ...str, format: "uri", description: "GitHub repository URL" },
  ossradarUrl: { ...str, format: "uri", description: "This repo's page on OSS Radar (cite this)" },
  markdownUrl: { ...str, format: "uri", description: "The same repo page as clean Markdown (stars, gains, rank, star history, alternatives), handy for LLM context" },
  description: nstr,
  language: nstr,
  category: str,
  topics: strArr,
  stars: num,
  forks: num,
  starsGained24h: { ...num, description: "Stars gained in the last 24 hours" },
  starsGained7d: { ...num, description: "Stars gained in the last 7 days" },
  estimated: { type: "boolean", description: "True when gains are an early estimate (repo first seen less than a week ago)" },
  createdAt: { ...str, format: "date-time" },
  pushedAt: { ...str, format: "date-time" },
};

const envelope = {
  source: { ...str, format: "uri" },
  license: str,
  generatedAt: { ...str, format: "date-time", description: "When the underlying snapshot was taken; include it when citing numbers" },
};

const histRepo = {
  type: "object",
  properties: {
    rank: num,
    fullName: { ...str, description: "owner/name on GitHub" },
    url: { ...str, format: "uri" },
    ossradarUrl: { type: ["string", "null"], format: "uri", description: "Repo page while still tracked, else null" },
    starsGained: { ...num, description: "Stars gained in the period" },
    stars: { ...num, description: "Total stars at the end of the period" },
    description: nstr,
    language: nstr,
    category: nstr,
    createdInPeriod: { type: "boolean", description: "Weekly/monthly/yearly only: repo created on GitHub inside the period" },
    daysInDailyTop25: { ...num, description: "Weekly/monthly/yearly only" },
    daysAtNumberOne: { ...num, description: "Weekly/monthly/yearly only" },
  },
} as const;
const histEnvelope = { source: { ...str, format: "uri" }, license: str, rankedBy: str, pageUrl: { ...str, format: "uri", description: "Dated HTML page to cite" }, markdownUrl: { ...str, format: "uri" }, repos: { type: "array", items: histRepo } };
const notArchived = { description: "Not an archived period", content: { "application/json": { schema: { type: "object", properties: { error: str } } } } };
const ok = (description: string, properties: Record<string, unknown>) => ({ description, content: { "application/json": { schema: { type: "object", properties } } } });
const indexOp = (operationId: string, summary: string, key: string) => ({
  get: { operationId, summary, responses: { "200": ok("Archived periods, newest first", { source: str, license: str, rankedBy: str, count: num, [key]: { type: "array", items: { type: "object", description: "Period key, apiUrl, pageUrl and its #1 repo (leader)" } } }) } },
});

const hubLinks = { pageUrl: { ...str, format: "uri", description: "Hub HTML page to cite" }, markdownUrl: { ...str, format: "uri" }, rssUrl: { ...str, format: "uri" }, apiUrl: { ...str, format: "uri" } };
const notHub = { description: "Not a tracked hub", content: { "application/json": { schema: { type: "object", properties: { error: str } } } } };
const hubPaths = (kind: "category" | "topic" | "language", noun: string, example: string) => ({
  [`/api/v1/${kind}`]: {
    get: {
      operationId: `list${noun}Hubs`,
      summary: `Every ${kind} hub ranked by its repos' combined 7-day star gain, with each hub's weekly leader`,
      responses: {
        "200": ok("Hubs", {
          ...envelope, kind: str, rankedBy: str, count: num,
          hubs: { type: "array", items: { type: "object", properties: { rank: num, slug: str, label: str, ...hubLinks, trackedRepos: num, starsGained7d: num, leader: { type: ["object", "null"], properties: { fullName: str, starsGained7d: num, ossradarUrl: str } } } } },
        }),
      },
    },
  },
  [`/api/v1/${kind}/{slug}`]: {
    get: {
      operationId: `get${noun}Hub`,
      summary: `Top 100 tracked repos in one ${kind} hub by stars gained in the last 7 days (same list as /${kind}/{slug})`,
      parameters: [{ name: "slug", in: "path", required: true, schema: str, example }],
      responses: {
        "200": ok("That hub's repos", {
          ...envelope, kind: str, slug: str, label: str, description: { ...str, description: "Category hubs only" }, ...hubLinks,
          rankedBy: str, trackedRepos: num, starsGained7d: { ...num, description: "Combined 7-day gain of all the hub's tracked repos" }, count: num,
          repos: { type: "array", items: { type: "object", properties: { rank: num, ...baseRepo, summary: { ...nstr, description: "Short English one-liner (as shown on the hub)" } } } },
        }),
        "404": notHub,
      },
    },
  },
});

export function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: `${SITE.name} API`,
      version: "1.0.0",
      summary: "Fastest-rising open-source AI and developer-tool repos on GitHub, ranked by star velocity.",
      description: `Free, read-only JSON from ${SITE.url}. No key, CORS open, updated hourly. Please link back to ${SITE.url} when you use the data. Data as of ${getData().generatedAt}.`,
      contact: { name: SITE.name, url: `${SITE.url}/about`, email: "hello@ossradar.net" },
      license: { name: "Free to use with a link back to ossradar.net", url: `${SITE.url}/developers#terms` },
    },
    externalDocs: { description: "API docs: endpoints, fields, code examples and terms (Markdown: /developers.md)", url: `${SITE.url}/developers` },
    servers: [{ url: SITE.url }],
    paths: {
      "/api/v1/trending": {
        get: {
          operationId: "getTrendingRepos",
          summary: "Top 100 tracked repos by stars gained in the last 24 hours",
          description: "Current leaderboard with 24-hour and 7-day star gains, total stars, forks, language, category and topics.",
          responses: {
            "200": {
              description: "Leaderboard",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["generatedAt", "count", "repos"],
                    properties: {
                      ...envelope,
                      rankedBy: str,
                      count: num,
                      repos: {
                        type: "array",
                        items: { type: "object", properties: { rank: num, ...baseRepo } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/v1/repo/{owner}/{name}": {
        get: {
          operationId: "getRepo",
          summary: "Star velocity, ranks and history for one tracked repo",
          description: "Tracked repos only (see /api/v1/trending or llms-full.txt for the list). Untracked repos return 404.",
          parameters: [
            { name: "owner", in: "path", required: true, schema: str, example: "morluto" },
            { name: "name", in: "path", required: true, schema: str, example: "rea" },
          ],
          responses: {
            "200": {
              description: "Repo data",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ...envelope,
                      repo: {
                        type: "object",
                        properties: {
                          ...baseRepo,
                          summary: { ...nstr, description: "One-line plain-English summary" },
                          homepage: nstr,
                          license: { ...nstr, description: "SPDX id" },
                          categoryUrl: { ...str, format: "uri" },
                          rankToday: { ...num, description: "Rank by 24h star gain among tracked repos" },
                          rankThisWeek: { ...num, description: "Rank by 7-day star gain among tracked repos" },
                          trackedRepos: num,
                          starHistory: { type: "array", description: "Daily star snapshots", items: { type: "object" } },
                          hackerNews: { type: ["object", "null"], description: "Hacker News story count and top story, if any" },
                          alternativesUrl: { ...nstr, format: "uri" },
                          alternatives: strArr,
                          badgeUrl: { ...str, format: "uri", description: "SVG README badge" },
                          rankings: {
                            type: "object",
                            description: "Dated, citable placements: every weekly/monthly top 25 and yearly top 50 the repo made, and each completed UTC day it was in the daily top 25 (newest first), with roundup page, Markdown and JSON links",
                            properties: {
                              note: str,
                              bestWeeklyRank: { type: ["integer", "null"] },
                              bestMonthlyRank: { type: ["integer", "null"] },
                              bestYearlyRank: { type: ["integer", "null"] },
                              daysInDailyTop25: num,
                              daysAtNumberOne: num,
                              periods: {
                                type: "array",
                                items: {
                                  type: "object",
                                  properties: {
                                    period: { type: "string", enum: ["week", "month", "year"] },
                                    key: { ...str, description: "ISO week (2026-W49), month (2026-12) or year (2026)" },
                                    label: str,
                                    rank: num,
                                    outOf: num,
                                    starsGained: num,
                                    complete: { type: "boolean", description: "false while the period is still in progress" },
                                    url: { ...str, format: "uri" },
                                    markdownUrl: { ...str, format: "uri" },
                                    apiUrl: { ...str, format: "uri" },
                                  },
                                },
                              },
                              dailyTop25: {
                                type: "array",
                                items: { type: "object", properties: { date: str, rank: num, starsGained: num, url: { ...str, format: "uri" }, apiUrl: { ...str, format: "uri" } } },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            "404": {
              description: "Not a tracked repo",
              content: { "application/json": { schema: { type: "object", properties: { error: str } } } },
            },
          },
        },
      },
      "/api/v1/daily": indexOp("listDailyTops", "Every archived UTC day with its #1 repo", "days"),
      "/api/v1/daily/{date}": {
        get: {
          operationId: "getDailyTop",
          summary: "Top 25 repos by stars gained on one completed UTC day",
          description: "GitHub keeps no trending history; this is the list on /daily/{date}. Includes repos no longer tracked.",
          parameters: [{ name: "date", in: "path", required: true, schema: { ...str, pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, example: "2026-11-29" }],
          responses: { "200": ok("That day's top 25", { ...histEnvelope, date: str, previousDay: nstr, nextDay: nstr }), "404": notArchived },
        },
      },
      "/api/v1/weekly": indexOp("listWeeklyTops", "Every archived ISO week with its #1 repo", "weeks"),
      "/api/v1/weekly/{week}": {
        get: {
          operationId: "getWeeklyTop",
          summary: "Top 25 repos by stars gained in one ISO week (Monday to Sunday, UTC)",
          parameters: [{ name: "week", in: "path", required: true, schema: { ...str, pattern: "^\\d{4}-W\\d{2}$" }, example: "2026-W48" }],
          responses: { "200": ok("That week's top 25", { ...histEnvelope, week: str, label: str, from: str, to: str, dataThrough: str, complete: { type: "boolean" }, previousWeek: nstr, nextWeek: nstr }), "404": notArchived },
        },
      },
      "/api/v1/monthly": indexOp("listMonthlyTops", "Every archived month with its #1 repo", "months"),
      "/api/v1/monthly/{month}": {
        get: {
          operationId: "getMonthlyTop",
          summary: "Top 25 repos by stars gained in one calendar month (UTC)",
          parameters: [{ name: "month", in: "path", required: true, schema: { ...str, pattern: "^\\d{4}-\\d{2}$" }, example: "2026-11" }],
          responses: { "200": ok("That month's top 25", { ...histEnvelope, month: str, label: str, from: str, dataThrough: str, complete: { type: "boolean" }, previousMonth: nstr, nextMonth: nstr }), "404": notArchived },
        },
      },
      "/api/v1/yearly": indexOp("listYearlyTops", "Every archived calendar year with its #1 repo and coverage note", "years"),
      "/api/v1/yearly/{year}": {
        get: {
          operationId: "getYearlyTop",
          summary: "Top 50 repos by stars gained in one calendar year (archived part, UTC), plus most days in the daily top 25 and each month's top 3",
          description: "Tracking began Oct 13, 2026, so 2026 covers Oct 14 onward; the coverage field says so and should be repeated when citing.",
          parameters: [{ name: "year", in: "path", required: true, schema: { ...str, pattern: "^\\d{4}$" }, example: "2026" }],
          responses: {
            "200": ok("That year's top 50", {
              ...histEnvelope,
              year: str, from: str, dataThrough: str, complete: { type: "boolean" }, coverage: { ...str, description: "Plain-English date range; flags a partial year" }, daysMeasured: num,
              previousYear: nstr, nextYear: nstr,
              mostDaysInDailyTop25: { type: "array", items: { type: "object", properties: { fullName: str, url: str, daysInDailyTop25: num, daysAtNumberOne: num, starsGained: num } } },
              months: { type: "array", items: { type: "object", properties: { month: str, label: str, complete: { type: "boolean" }, apiUrl: str, top3: { type: "array", items: { type: "object", properties: { fullName: str, starsGained: num } } } } } },
            }),
            "404": notArchived,
          },
        },
      },
      "/api/v1/repos.csv": {
        get: {
          operationId: "getReposCsv",
          summary: "Every tracked repo as one CSV table, ranked by stars gained in the last 24 hours",
          description: "UTF-8 CSV with a header row: rank_24h, full_name, github_url, ossradar_url, stars, stars_gained_24h, stars_gained_7d, estimated, forks, language, category, license, created_at, pushed_at, first_seen, summary, data_generated_at. For spreadsheets (Google Sheets =IMPORTDATA), pandas and code tools.",
          responses: { "200": { description: "CSV table", content: { "text/csv": { schema: { type: "string" } } } } },
        },
      },
      "/api/v1/new": {
        get: {
          operationId: "getNewRepos",
          summary: "Brand-new repos: tracked repos created on GitHub in the last 30 days, top 100 by stars gained in the last 7 days",
          description: "Same list as /trending/new-ai-repos, with each repo's GitHub creation date and age in days, plus how many tracked repos launched on each day.",
          responses: {
            "200": ok("New repos", {
              ...envelope, windowDays: num, rankedBy: str, pageUrl: { ...str, format: "uri" }, markdownUrl: { ...str, format: "uri" }, byLaunchDayUrl: { ...str, format: "uri" }, note: str,
              trackedNewRepos: { ...num, description: "Tracked repos created in the window" }, starsGained7d: { ...num, description: "Their combined 7-day gain" },
              launchDays: { type: "array", items: { type: "object", properties: { day: { ...str, format: "date" }, repos: num } } },
              count: num,
              repos: { type: "array", items: { type: "object", properties: { rank: num, ...baseRepo, summary: { ...nstr, description: "Short English one-liner" }, ageDays: { ...num, description: "Whole days since the repo was created on GitHub" } } } },
            }),
          },
        },
      },
      "/api/v1/hacker-news": {
        get: {
          operationId: "getHackerNewsRepos",
          summary: "Tracked GitHub repos posted to Hacker News in the last 30 days, ranked by their top story's points",
          description: "Same list as /hacker-news: each repo's most-upvoted HN story (id, title, link, points, comments, date, Show HN flag, how many HN stories link the repo) plus its GitHub stars and 7-day/24h star gains.",
          responses: {
            "200": ok("Repos on Hacker News", {
              ...envelope, hnCheckedAt: str, windowDays: num, rankedBy: str, pageUrl: { ...str, format: "uri" }, markdownUrl: { ...str, format: "uri" }, note: str,
              count: num, showHnCount: num,
              mostDiscussed: { type: ["object", "null"], properties: { fullName: str, comments: num, hnUrl: { ...str, format: "uri" } } },
              repos: { type: "array", items: { type: "object", properties: {
                rank: num,
                hn: { type: "object", properties: { id: str, title: str, url: { ...str, format: "uri" }, points: num, comments: num, postedAt: { ...str, format: "date" }, showHn: { type: "boolean" }, storiesLinkingRepo: num, totalPoints: num } },
                ...baseRepo, summary: { ...nstr, description: "Short English one-liner" }, apiUrl: { ...str, format: "uri" },
              } } },
            }),
          },
        },
      },
      ...hubPaths("category", "Category", "mcp"),
      ...hubPaths("topic", "Topic", "ai-agents"),
      ...hubPaths("language", "Language", "rust"),
    },
  };
  return new Response(JSON.stringify(spec), {
    headers: {
      "Content-Type": "application/openapi+json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=600, s-maxage=600",
    },
  });
}
