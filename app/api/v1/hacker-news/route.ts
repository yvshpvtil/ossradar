import { repoBlurb } from "@/lib/blurb";
import { categoryLabel } from "@/lib/categories";
import { getData, getRepos } from "@/lib/data";
import { getRecentHn, hnUpdatedAt } from "@/lib/mentions";
import { SITE } from "@/lib/site";

/**
 * GET /api/v1/hacker-news: tracked GitHub repos posted to Hacker News in the last 30 days, ranked by
 * their top story's points (the list on /hacker-news), each with the HN story (id, title, points,
 * comments, date, link), how many HN stories link the repo, and the repo's GitHub star growth.
 * Answers "which GitHub repos are on Hacker News right now / did repo X get HN traction" in one fetch:
 * the HN Algolia API returns stories but not GitHub star growth, and GitHub has no HN data. Prerendered (no Worker CPU).
 */
const DAYS = 30;

export function GET() {
  const data = getData();
  const byName = new Map(getRepos().map((r) => [r.fullName, r]));
  const items = getRecentHn(DAYS, Date.parse(data.generatedAt)).flatMap(({ fullName, m }) => {
    const r = byName.get(fullName);
    return r && m.top ? [{ r, m, top: m.top }] : [];
  });
  const showHn = items.filter(({ top }) => /^show hn/i.test(top.title)).length;
  const most = [...items].sort((a, b) => b.top.comments - a.top.comments)[0];
  return Response.json(
    {
      source: SITE.url,
      license: "Free to use with a link back to ossradar.net",
      generatedAt: data.generatedAt,
      hnCheckedAt: hnUpdatedAt(),
      windowDays: DAYS,
      rankedBy: "points (upvotes) of each repo's most-upvoted Hacker News story posted in the last 30 days",
      pageUrl: `${SITE.url}/hacker-news`,
      markdownUrl: `${SITE.url}/hacker-news.md`,
      note: "Only repos OSS Radar tracks (the fastest-rising AI and dev-tool repos) are included. HN data comes from the public HN Algolia API and is refreshed about every 12 hours; star data is updated hourly. Show HN stories are makers presenting their own project.",
      count: items.length,
      showHnCount: showHn,
      mostDiscussed: most ? { fullName: most.r.fullName, comments: most.top.comments, hnUrl: `https://news.ycombinator.com/item?id=${most.top.id}` } : null,
      repos: items.map(({ r, m, top }, i) => ({
        rank: i + 1,
        hn: {
          id: top.id,
          title: top.title,
          url: `https://news.ycombinator.com/item?id=${top.id}`,
          points: top.points,
          comments: top.comments,
          postedAt: top.date,
          showHn: /^show hn/i.test(top.title),
          storiesLinkingRepo: m.count,
          totalPoints: m.points,
        },
        fullName: r.fullName,
        url: r.url,
        ossradarUrl: `${SITE.url}/repo/${r.owner}/${r.name}`,
        markdownUrl: `${SITE.url}/repo/${r.owner}/${r.name}.md`,
        apiUrl: `${SITE.url}/api/v1/repo/${r.owner}/${r.name}`,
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
      })),
    },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600, s-maxage=600" } },
  );
}
