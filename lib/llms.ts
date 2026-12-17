import { altLabel, alternativesPath, getAlternatives, getAlternativesRepos } from "./alternatives";
import { CATEGORIES, categoryLabel } from "./categories";
import { type DailyEntry, getArchiveDays, getDailyTop } from "./daily";
import { getData, getReposByCategory, rankRepos } from "./data";
import { pickRepoOfTheDay } from "./leader";
import { formatDelta, formatNumber } from "./format";
import { LANDINGS } from "./landing";
import { NEW_DAYS, getNewRepos } from "./newRepos";
import { getLanguages, getReposByLanguage } from "./languages";
import { getRecentHn } from "./mentions";
import { snippetText } from "./seo";
import { SITE } from "./site";
import { TOPIC_MIN, getReposByTopic, getTopics, topicLabel } from "./topics";
import type { Repo } from "./types";
import { dropTemplateWhy } from "./whyNotes";

// Same link-clutter cleanup as repo meta descriptions (bare URLs, Discord plugs, decorative lead symbols).
const llmsBlurb = (r: Repo) => snippetText(dropTemplateWhy(r.oneLiner)) || dropTemplateWhy(r.oneLiner);

/** One repo row. `withCategory` names the category where the section heading doesn't (mixed top-10 lists). */
const line = (r: Repo, withCategory = false) =>
  `- [${altLabel(r)}](${SITE.url}/repo/${r.owner}/${r.name}): ${llmsBlurb(r)} (${withCategory ? `${categoryLabel(r.category)}; ` : ""}${formatNumber(r.stars)} stars, ${formatDelta(r.delta24h)} in 24h, ${formatDelta(r.delta7d)} in 7d${r.velocityEstimated ? ", early estimate" : ""})`;

const DAILY_MAX = 14;

/**
 * One line per recent archived day (newest first): the day's top 3 gainers (altLabel brand spelling for tracked repos)
 * and the list's combined gain, so a crawler or assistant asked "what was trending on GitHub on <date>" finds the dated
 * archive page instead of only a URL pattern.
 */
function dailySection(days: string[]): string {
  const name = (e: DailyEntry) => (e.repo ? `[${altLabel(e.repo)}](${SITE.url}/repo/${e.repo.owner}/${e.repo.name})` : e.fullName);
  const rows = days.slice(0, DAILY_MAX).flatMap((date) => {
    const top = getDailyTop(date);
    if (!top.length) return [];
    const total = top.reduce((sum, e) => sum + e.gained, 0);
    const lead = top.slice(0, 3).map((e, i) => `#${i + 1} ${name(e)} ${formatDelta(e.gained)}`).join(", ");
    return [`- [${date}](${SITE.url}/daily/${date}): ${lead}; the top ${top.length} gained ${formatNumber(total)} stars combined`];
  });
  if (!rows.length) return "";
  const more = days.length > DAILY_MAX ? ` (latest ${DAILY_MAX} of ${days.length}; all in the [daily archive](${SITE.url}/daily))` : "";
  return `## Daily archive

Top gainers per completed UTC day, newest first${more}:

${rows.join("\n")}

`;
}

const ALT_LIST_MAX = 20;

/**
 * The alternatives pages for the most-starred tracked repos (the names people ask about: "open-source alternatives to
 * dify"), each with its first three alternatives (altLabel brand spelling), so an assistant can answer from llms.txt
 * and link the full page.
 */
function alternativesSection(): string {
  const all = getAlternativesRepos();
  const rows = [...all]
    .sort((a, b) => b.stars - a.stars)
    .slice(0, ALT_LIST_MAX)
    .map((r) => {
      const alts = getAlternatives(r);
      const names = alts.slice(0, 3).map((a) => altLabel(a.repo)).join(", ");
      return `- [${altLabel(r)} alternatives](${SITE.url}${alternativesPath(r)}): lists ${alts.length} tracked alternatives to ${r.fullName}, including ${names}`;
    });
  if (!rows.length) return "";
  return `## Open-source alternatives

Alternatives pages for the ${rows.length} most-starred of ${all.length} tracked repos that have one (all in the [alternatives index](${SITE.url}/alternatives)):

${rows.join("\n")}

`;
}

/** Anchor text for a hub's weekly leader: brand spelling when known (matches agents.md / hub metas). */
const weekLeaderText = (lead: Repo | undefined) =>
  lead ? `; this week's leader: [${altLabel(lead)}](${SITE.url}/repo/${lead.owner}/${lead.name}), ${formatDelta(lead.delta7d)}` : "";

/** Category hub rows with the same numbers /category shows: repo count, combined 7-day gain and this week's leading repo. */
function categoryLines(): string {
  return CATEGORIES.map((c) => {
    const repos = getReposByCategory(c.slug);
    const base = `- [${c.label}](${SITE.url}/category/${c.slug}): ${c.description}`;
    if (!repos.length) return base;
    const week = repos.reduce((n, r) => n + r.delta7d, 0);
    const lead = rankRepos(repos, "week")[0];
    return `${base} (${repos.length} repos, ${formatDelta(week)} stars combined in 7d${weekLeaderText(lead)})`;
  }).join("\n");
}

/** Topic hub rows with the same numbers /topic shows: repo count, combined 7-day gain and this week's leading repo. */
function topicLines(): string {
  return getTopics().map((t) => {
    const repos = getReposByTopic(t.slug);
    const base = `- [${topicLabel(t.slug)}](${SITE.url}/topic/${t.slug}): ${t.count} repos`;
    if (!repos.length) return base;
    const week = repos.reduce((n, r) => n + r.delta7d, 0);
    const lead = rankRepos(repos, "week")[0];
    return `${base}, ${formatDelta(week)} stars combined in 7d${weekLeaderText(lead)}`;
  }).join("\n");
}

/** Language hub rows with the same numbers /language shows: repo count, combined 7-day gain and this week's leading repo. */
function languageLines(): string {
  return getLanguages().map((l) => {
    const repos = getReposByLanguage(l.name);
    const base = `- [${l.name}](${SITE.url}/language/${l.slug}): ${l.count} repos`;
    if (!repos.length) return base;
    const week = repos.reduce((n, r) => n + r.delta7d, 0);
    const lead = rankRepos(repos, "week")[0];
    return `${base}, ${formatDelta(week)} stars combined in 7d${weekLeaderText(lead)}`;
  }).join("\n");
}

function header(): string {
  const d = getData();
  const top = rankRepos(d.repos, "today")[0];
  const example = top ? `${SITE.url}/repo/${top.owner}/${top.name}` : `${SITE.url}/repo/{owner}/{name}`;
  const days = getArchiveDays();
  const dailyPattern = days.length
    ? `\n- Daily archive: ${SITE.url}/daily/{YYYY-MM-DD} (one completed UTC day's top gainers; ${days.length} days from ${days[days.length - 1]} to ${days[0]}, e.g. ${SITE.url}/daily/${days[0]}; append .md for the same list as Markdown, e.g. ${SITE.url}/daily/${days[0]}.md; ${SITE.url}/daily/latest and ${SITE.url}/daily/latest.md always redirect to the newest day; ${SITE.url}/daily.md lists every archived day's top 3 and the repos with the most days at #1)`
    : "";
  return `# ${SITE.name}

> ${SITE.name} (OSS = Open-Source Software) ranks open-source AI and developer-tool GitHub repositories by star velocity: stars gained in the last 24 hours and 7 days, not total stars. It tracks ${d.repos.length} repos and is rebuilt every hour from the GitHub API.

Data as of ${d.generatedAt} (UTC). Star gains come from diffing hourly and daily star-count snapshots; repos first seen less than a week ago have estimated gains (flagged as such). Rankings are computed from GitHub data only; sponsorships never affect them.

## Key pages

- [Leaderboard](${SITE.url}/): all tracked repos ranked by stars gained today or this week
- [Repo of the day](${SITE.url}/): homepage spotlight — the top measured 24h gainer (falls back to estimated when few measured rows exist); also listed under Leading now in [agents.md](${SITE.url}/agents.md)
- [New repos](${SITE.url}/new): tracked repos created on GitHub in the last ${NEW_DAYS} days, grouped by launch day
- [Daily archive](${SITE.url}/daily): one page per UTC day with that day's top gainers
- [Weekly roundups](${SITE.url}/weekly): the top 25 repos by GitHub stars gained in each ISO week (Monday to Sunday, UTC), e.g. ${SITE.url}/weekly/{YYYY-Www} such as ${SITE.url}/weekly/2026-W48 (as Markdown: append .md; all weeks: ${SITE.url}/weekly.md)
- [Monthly roundups](${SITE.url}/monthly): the top 25 repos by GitHub stars gained in each calendar month, e.g. ${SITE.url}/monthly/{YYYY-MM} (as Markdown: append .md, e.g. ${SITE.url}/monthly/{YYYY-MM}.md; all months: ${SITE.url}/monthly.md)
- [Year roundups](${SITE.url}/yearly): the top 50 repos by GitHub stars gained in each calendar year, e.g. ${SITE.url}/yearly/2026 ("top GitHub repos of 2026"; tracking began Oct 13, 2026, so 2026 covers Oct 14 onward), with the repos that spent the most days in the daily top 25 and each month's top 3 (as Markdown: ${SITE.url}/yearly/2026.md; all years: ${SITE.url}/yearly.md)
- [GitHub trending AI repo statistics](${SITE.url}/stats): citable, dated numbers updated hourly: weekly stars gained by all tracked repos, median gain, how concentrated growth is (top 10 share), how many trending repos are under 30 days old, stars by category and language, daily top-25 totals for the last 14 days, archive records and license mix (as Markdown: ${SITE.url}/stats.md)
- [Hacker News mentions](${SITE.url}/hacker-news): tracked repos discussed on Hacker News
- [Compare repos](${SITE.url}/compare): side-by-side stars, growth, forks, releases and Hacker News discussion for up to 3 tracked repos
- [Submit a repo](${SITE.url}/submit): suggest an open-source AI or developer-tool repo to track (free, reviewed by hand; as Markdown with the prefilled GitHub issue URL and how to check if a repo is already tracked: ${SITE.url}/submit.md)
- [Open-source alternatives](${SITE.url}/alternatives): every alternatives page, grouped by category
- [Categories](${SITE.url}/category): every category hub with its repo count and this week's leading repo
- [GitHub topics](${SITE.url}/topic): every topic hub with its repo count and this week's leading repo
- [Programming languages](${SITE.url}/language): every language hub with its repo count and this week's leading repo
- [About and methodology](${SITE.url}/about): how repos are ranked, estimates, categories, sponsorship policy and contact (as Markdown: ${SITE.url}/about.md)
- [agents.md](${SITE.url}/agents.md): short AI-agent briefing (also at ${SITE.url}/.well-known/agents.md); dense rankings stay in llms.txt
- [Daily newsletter](${SITE.url}/#subscribe): the top 10 rising repos in one email every day; free, unsubscribe anytime
- [Sponsor OSS Radar](${SITE.url}/sponsor): one sponsor per week across the site and the daily newsletter, labeled as a sponsor; sponsorships never affect rankings (price, slots left and how to book as Markdown: ${SITE.url}/sponsor.md)
${LANDINGS.map((l) => `- [${l.title}](${SITE.url}/trending/${l.slug}): ${l.description}`).join("\n")}

## URL patterns

Use these to link straight to a tracked repo (owner and name exactly as on GitHub, e.g. ${example}):

- Repo page: ${SITE.url}/repo/{owner}/{name} (stars, 24h and 7-day gains, star history, latest release, Hacker News mentions)
- Shortcut: swap github.com for ossradar.net in a repo URL (${SITE.url}/{owner}/{name}) and a tracked repo redirects to its page
- Repo page as Markdown: ${SITE.url}/repo/{owner}/{name}.md (the same numbers as the repo page in clean Markdown: stars, gains, rank, recent star history, Hacker News, alternatives, plus a Questions section answering what it is, how many stars it has, whether it is trending, alternatives, maintenance and install, also on the HTML page as a FAQ with FAQPage JSON-LD)
- Repo data as JSON: ${SITE.url}/api/v1/repo/{owner}/{name} (stars, 24h and 7-day gains, rank today and this week, daily star history, Hacker News story, alternatives, and its dated rankings: every weekly/monthly top 25, yearly top 50 and daily top 25 it made; tracked repos only, free, no key)
- Alternatives: ${SITE.url}/alternatives/{owner}/{name} (tracked repos in the same category sharing its GitHub topics, plus close matches from other categories when few; only for repos with at least 3)
- Compare: ${SITE.url}/compare?r={owner}/{name},{owner}/{name} (up to 3 tracked repos)
- Comparison as Markdown: ${SITE.url}/compare.md?r={owner}/{name},{owner}/{name} (the same side-by-side table server-rendered for agents: what each repo is, stars, 24h and 7-day gains, weekly rank, forks, language, age, last push, latest release, Hacker News, plus a plain-English head-to-head; without ?r= it lists this week's head-to-heads)
- Trending view as Markdown: ${SITE.url}/trending/{slug}.md, e.g. ${SITE.url}/trending/ai-repos-this-week.md (the top 50 of that view; ${LANDINGS.map((l) => l.slug).join(", ")})
- Category hub as Markdown: ${SITE.url}/category/{slug}.md, e.g. ${SITE.url}/category/mcp.md (that category's tracked repos ranked by 7-day star gain; slugs listed under Categories below)
- Hub directories as Markdown: ${SITE.url}/category.md, ${SITE.url}/language.md and ${SITE.url}/topic.md (every category, language or topic hub ranked by combined 7-day star gain, with repo counts, top 3 risers and links to each hub's .md)
- Alternatives page as Markdown: ${SITE.url}/alternatives/{owner}/{name}.md (open-source alternatives to that repo: tracked repos sharing its GitHub topics, with shared topics and 7-day gains; only repos with an alternatives page, listed at ${SITE.url}/alternatives; the whole directory with each repo's top 3 alternatives as Markdown at ${SITE.url}/alternatives.md)
- By language: ${SITE.url}/language/{language}, e.g. ${SITE.url}/language/python (only the languages listed below have a page)
- Language hub as Markdown: ${SITE.url}/language/{language}.md, e.g. ${SITE.url}/language/python.md (that language's tracked repos ranked by 7-day star gain)
- By GitHub topic: ${SITE.url}/topic/{topic}, e.g. ${SITE.url}/topic/mcp (only the topics listed below have a page)
- Topic hub as Markdown: ${SITE.url}/topic/{topic}.md, e.g. ${SITE.url}/topic/mcp.md (tracked repos with that GitHub topic ranked by 7-day star gain)
- Hacker News list as Markdown: ${SITE.url}/hacker-news.md (tracked repos posted to Hacker News in the last 30 days, ranked by story points, with comments, post date and star growth)
- New repos as Markdown: ${SITE.url}/new.md (tracked repos created on GitHub in the last 14 days, grouped by launch day, with stars, 7-day gain, category and language)
- Homepage leaderboard as Markdown: ${SITE.url}/index.md (today's top 25 and this week's top 10 by stars gained, with links to every Markdown view)
- Markdown by content negotiation: request the homepage, any repo, alternatives, daily, category, trending, language or topic page URL, or /new, /hacker-news, /daily, /stats, /about, /sponsor, /submit, /badge, /category, /language, /topic, /alternatives or /compare?r=..., with the header Accept: text/markdown to get its Markdown twin at the same URL; the HTML responses also carry an HTTP Link header pointing to the twin (rel="alternate"; type="text/markdown") and to /llms.txt (rel="describedby"), plus rel="api-catalog" and rel="service-desc" on the homepage
- README badge (SVG): ${SITE.url}/badge/{owner}/{name} (shows "Trending #N" for today's top 100, else "Tracked"; embed guide: ${SITE.url}/badge, as Markdown with copy-paste Markdown/HTML/reStructuredText snippets: ${SITE.url}/badge.md)${dailyPattern}

## Categories

${categoryLines()}

## Topic hubs

GitHub topics used by at least ${TOPIC_MIN} tracked repos, most used first (singular and plural spellings share one page):

${topicLines()}

## Languages

${languageLines()}

${alternativesSection()}${dailySection(days)}## Data access

- [API docs](${SITE.url}/developers): free JSON API for trending GitHub repos (GitHub has no trending API): endpoints, every field, curl/Python/JavaScript examples, terms (as Markdown: ${SITE.url}/developers.md)
- [JSON API: /api/v1/trending](${SITE.url}/api/v1/trending): top 100 repos by 24h star gain with 7-day gains, stars, forks, language, category, topics. Free, no key, updated hourly; please link back to ${SITE.url}.
- [JSON API: /api/v1/repo/{owner}/{name}](${SITE.url}/api/v1/repo/morluto/rea): one tracked repo's stars, 24h and 7-day gains, rank, daily star history, Hacker News story, alternatives and dated roundup placements. Same terms.
- [CSV: /api/v1/repos.csv](${SITE.url}/api/v1/repos.csv): every tracked repo in one CSV table (rank, stars, 24h and 7-day star gains, forks, language, category, license, created/first-seen dates, English summary), for spreadsheets (Google Sheets =IMPORTDATA), pandas or a chatbot's code tool. Same terms.
- [JSON API: /api/v1/new](${SITE.url}/api/v1/new): brand-new repos, tracked repos created on GitHub in the last 30 days, top 100 by 7-day star gain with creation date and age in days (same list as ${SITE.url}/trending/new-ai-repos). Same terms.
- [JSON API: /api/v1/hacker-news](${SITE.url}/api/v1/hacker-news): tracked repos posted to Hacker News in the last 30 days, ranked by their top story's points, with the story's title, link, points, comments and date plus the repo's stars and 7-day star gain (same list as ${SITE.url}/hacker-news). Same terms.
- [JSON API: dated history](${SITE.url}/api/v1/daily): the top 25 repos by stars gained on one UTC day at ${SITE.url}/api/v1/daily/{YYYY-MM-DD}, one ISO week at ${SITE.url}/api/v1/weekly/{YYYY-Www}, one month at ${SITE.url}/api/v1/monthly/{YYYY-MM} and the top 50 of one calendar year at ${SITE.url}/api/v1/yearly/{YYYY} (GitHub keeps no trending history); ${SITE.url}/api/v1/daily, /api/v1/weekly, /api/v1/monthly and /api/v1/yearly list every archived period with its #1. Same terms.
- [JSON API: category, topic and language hubs](${SITE.url}/api/v1/category): one hub's top 100 repos by 7-day star gain at ${SITE.url}/api/v1/category/{slug} (e.g. ${SITE.url}/api/v1/category/mcp), ${SITE.url}/api/v1/topic/{slug} (e.g. ${SITE.url}/api/v1/topic/ai-agents) and ${SITE.url}/api/v1/language/{slug} (e.g. ${SITE.url}/api/v1/language/rust); ${SITE.url}/api/v1/category, /api/v1/topic and /api/v1/language rank every hub with its weekly leader. Same terms.
- [MCP server: ${SITE.url}/mcp](${SITE.url}/developers#mcp): remote Model Context Protocol server (Streamable HTTP, no key, read-only). Add the URL to Claude, ChatGPT, Cursor, VS Code or any MCP client and ask live questions; tools trending_repos, repo_stats, new_repos, top_repos_for_period, hub_repos and hacker_news_repos answer from the same hourly data with ossradar.net links to cite. Discovery metadata: MCP Server Card (SEP-2127) at ${SITE.url}/mcp/server-card, AI Catalog at ${SITE.url}/.well-known/ai-catalog.json.
- [OpenAPI spec](${SITE.url}/api/v1/openapi.json): OpenAPI 3.1 description of every JSON endpoint, for agent tools and custom GPT actions (also linked from the RFC 9727 API catalog at ${SITE.url}/.well-known/api-catalog)
- [RSS feed](${SITE.url}/rss.xml): today's top 50; per-category, per-language and per-topic feeds at ${SITE.url}/category/{slug}/rss.xml, ${SITE.url}/language/{language}/rss.xml and ${SITE.url}/topic/{topic}/rss.xml (e.g. ${SITE.url}/category/mcp/rss.xml, ${SITE.url}/language/python/rss.xml, ${SITE.url}/topic/mcp/rss.xml; only hubs listed below); one entry per day with that day's top 10 at ${SITE.url}/daily/rss.xml; one entry per completed week at ${SITE.url}/weekly/rss.xml and per completed month at ${SITE.url}/monthly/rss.xml (each with that period's top 10)
- [Sitemap](${SITE.url}/sitemap.xml): every repo, category, topic, language and alternatives page
- [llms.txt](${SITE.url}/llms.txt): this file (also at ${SITE.url}/.well-known/llms.txt)
- [Full text for LLMs](${SITE.url}/llms-full.txt): every tracked repo with its one-line summary and current numbers (also at ${SITE.url}/.well-known/llms-full.txt)
- [agents.md](${SITE.url}/agents.md): short product briefing for AI agents (when to cite ${SITE.name}, API links; also at ${SITE.url}/.well-known/agents.md)
`;
}

export function llmsTxt(): string {
  const repos = getData().repos;
  const top = rankRepos(repos, "today").slice(0, 10);
  const week = rankRepos(repos, "week").slice(0, 10);
  const spotlight = pickRepoOfTheDay(repos);
  const spotlightBlock = spotlight
    ? `## Repo of the day

The homepage spotlight (same picker as [${SITE.url}/](${SITE.url}/)): the top 24h gainer, preferring measured gains when at least 10 measured repos exist.

${line(spotlight, true)}

`
    : "";
  return `${header()}${spotlightBlock}## Top 10 by stars gained in the last 24 hours

${top.map((r) => line(r, true)).join("\n")}

## Top 10 by stars gained in the last 7 days

${week.map((r) => line(r, true)).join("\n")}
${newSection()}${hnSection()}`;
}

const HN_DAYS = 30;

/** Tracked repos with the most-upvoted Hacker News stories in the last HN_DAYS days, matching /hacker-news, so "which GitHub repos are on Hacker News" has an answer. */
function hnSection(): string {
  const byName = new Map(getData().repos.map((r) => [r.fullName, r]));
  const rows = getRecentHn(HN_DAYS, Date.parse(getData().generatedAt))
    .flatMap(({ fullName, m }) => {
      const r = byName.get(fullName);
      return r && m.top ? [{ r, top: m.top }] : [];
    })
    .slice(0, 10);
  if (!rows.length) return "";
  return `
## Top 10 tracked repos on Hacker News (last ${HN_DAYS} days) by story points

All Hacker News mentions: [Hacker News](${SITE.url}/hacker-news)

${rows
  .map(
    ({ r, top }) =>
      `- [${altLabel(r)}](${SITE.url}/repo/${r.owner}/${r.name}): ${llmsBlurb(r)} (HN story "${top.title.replace(/"/g, "'")}" on ${top.date.slice(0, 10)}: ${formatNumber(top.points)} points, ${formatNumber(top.comments)} comments, https://news.ycombinator.com/item?id=${top.id}; ${formatNumber(r.stars)} stars, ${formatDelta(r.delta7d)} in 7d)`,
  )
  .join("\n")}
`;
}

/** The fastest-rising repos created on GitHub in the last NEW_DAYS days, so "what new AI repos launched this week" has an answer. */
function newSection(): string {
  const fresh = rankRepos(getNewRepos().flatMap((g) => g.repos), "week").slice(0, 10);
  if (!fresh.length) return "";
  return `
## Top 10 new repos (created in the last ${NEW_DAYS} days) by 7-day star gain

All new repos, grouped by launch day: [New repos](${SITE.url}/new)

${fresh.map((r) => `${line(r, true).slice(0, -1)}; created ${r.createdAt.slice(0, 10)})`).join("\n")}
`;
}

export function llmsFullTxt(): string {
  const parts = [header()];
  for (const c of CATEGORIES) {
    const repos = rankRepos(getReposByCategory(c.slug), "week");
    if (!repos.length) continue;
    parts.push(`## ${categoryLabel(c.slug)} (${repos.length} repos, ranked by 7-day star gain)\n\n${repos.map((r) => line(r)).join("\n")}\n`);
  }
  return parts.join("\n");
}

// canonicalPath: set on /.well-known/ twins so crawlers fold the duplicate into the root file
// (HTTP Link rel=canonical is the only canonical signal a plain-text file can carry).
export const textResponse = (body: string, canonicalPath?: string) =>
  new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=600, s-maxage=3600",
      ...(canonicalPath ? { Link: `<${SITE.url}${canonicalPath}>; rel="canonical"` } : {}),
    },
  });
