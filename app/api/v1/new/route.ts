import { repoBlurb } from "@/lib/blurb";
import { categoryLabel } from "@/lib/categories";
import { getData, getRepos, rankRepos } from "@/lib/data";
import { SITE } from "@/lib/site";

/**
 * GET /api/v1/new: brand-new repos. Tracked repos created on GitHub in the last 30 days, ranked by
 * stars gained in the last 7 days (the list on /trending/new-ai-repos; /new groups the last 14 days
 * by launch day), with each repo's GitHub creation date and age. Answers "what new open-source AI
 * repos launched this month / are breaking out" for agents and scripts: GitHub's search can filter by
 * creation date but has no star-velocity sort, and its trending page has no API. Prerendered (no Worker CPU).
 */
const WINDOW_DAYS = 30;
const LIMIT = 100;
const DAY = 86_400_000;

export function GET() {
  const data = getData();
  const now = Date.parse(data.generatedAt);
  const fresh = getRepos().filter((r) => now - Date.parse(r.createdAt) <= WINDOW_DAYS * DAY);
  const ranked = rankRepos(fresh, "week");
  const byDay = new Map<string, number>();
  for (const r of fresh) byDay.set(r.createdAt.slice(0, 10), (byDay.get(r.createdAt.slice(0, 10)) ?? 0) + 1);
  return Response.json(
    {
      source: SITE.url,
      license: "Free to use with a link back to ossradar.net",
      generatedAt: data.generatedAt,
      windowDays: WINDOW_DAYS,
      rankedBy: "stars gained in the last 7 days, among tracked repos created on GitHub in the last 30 days",
      pageUrl: `${SITE.url}/trending/new-ai-repos`,
      markdownUrl: `${SITE.url}/trending/new-ai-repos.md`,
      byLaunchDayUrl: `${SITE.url}/new`,
      note: "Gains flagged estimated are early estimates for repos first seen less than a week ago. Only repos OSS Radar tracks (the fastest-rising AI and dev-tool repos) are included, not every new GitHub repo.",
      trackedNewRepos: fresh.length,
      starsGained7d: fresh.reduce((n, r) => n + Math.max(0, r.delta7d), 0),
      launchDays: [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([day, repos]) => ({ day, repos })),
      count: Math.min(ranked.length, LIMIT),
      repos: ranked.slice(0, LIMIT).map((r, i) => ({
        rank: i + 1,
        fullName: r.fullName,
        url: r.url,
        ossradarUrl: `${SITE.url}/repo/${r.owner}/${r.name}`,
        markdownUrl: `${SITE.url}/repo/${r.owner}/${r.name}.md`,
        description: r.description,
        summary: repoBlurb(r),
        language: r.language,
        category: categoryLabel(r.category),
        topics: r.topics,
        stars: r.stars,
        forks: r.forks,
        starsGained7d: r.delta7d,
        starsGained24h: r.delta24h,
        estimated: r.velocityEstimated,
        createdAt: r.createdAt,
        ageDays: Math.max(0, Math.floor((now - Date.parse(r.createdAt)) / DAY)),
        pushedAt: r.pushedAt,
      })),
    },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600, s-maxage=600" } },
  );
}
