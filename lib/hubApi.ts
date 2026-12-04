import { repoBlurb } from "./blurb";
import { CATEGORIES, categoryLabel, getCategory } from "./categories";
import { getData, getReposByCategory, rankRepos } from "./data";
import { getLanguage, getLanguages, getReposByLanguage } from "./languages";
import { SITE } from "./site";
import { getReposByTopic, getTopics, topicLabel } from "./topics";
import type { Repo } from "./types";

/**
 * Hub JSON (/api/v1/category/{slug}, /api/v1/topic/{slug}, /api/v1/language/{slug} and their index
 * endpoints): the same repos as the category, topic and language hub pages, ranked by stars gained
 * this week (the hubs' default), so agents and scripts can answer "trending MCP servers / Rust repos
 * / RAG repos right now" with citable numbers instead of scraping HTML. GitHub's trending page has a
 * language filter but no API and no topic or category view. Prerendered at build (rebuilt hourly).
 */
export type HubKind = "category" | "topic" | "language";
export const HUB_KINDS: HubKind[] = ["category", "topic", "language"];
export const HUB_HEADERS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600, s-maxage=600" };
const LICENSE = "Free to use with a link back to ossradar.net";
const api = `${SITE.url}/api/v1`;
const HUB_LIMIT = 100;

interface Hub {
  slug: string;
  label: string;
  description?: string;
  repos: Repo[];
}

function hubs(kind: HubKind): Hub[] {
  if (kind === "category")
    return CATEGORIES.map((c) => ({ slug: c.slug, label: c.label, description: c.description, repos: getReposByCategory(c.slug) })).filter((h) => h.repos.length > 0);
  if (kind === "topic") return getTopics().map((t) => ({ slug: t.slug, label: topicLabel(t.slug), repos: getReposByTopic(t.slug) }));
  return getLanguages().map((l) => ({ slug: l.slug, label: l.name, repos: getReposByLanguage(l.name) }));
}

function hub(kind: HubKind, slug: string): Hub | undefined {
  if (kind === "category") {
    const c = getCategory(slug);
    return c ? { slug: c.slug, label: c.label, description: c.description, repos: getReposByCategory(c.slug) } : undefined;
  }
  if (kind === "language") {
    const l = getLanguage(slug);
    return l ? { slug: l.slug, label: l.name, repos: getReposByLanguage(l.name) } : undefined;
  }
  return getTopics().some((t) => t.slug === slug) ? { slug, label: topicLabel(slug), repos: getReposByTopic(slug) } : undefined;
}

export const hubSlugs = (kind: HubKind) => hubs(kind).map((h) => h.slug);

const links = (kind: HubKind, slug: string) => ({
  pageUrl: `${SITE.url}/${kind}/${slug}`,
  markdownUrl: `${SITE.url}/${kind}/${slug}.md`,
  rssUrl: `${SITE.url}/${kind}/${slug}/rss.xml`,
  apiUrl: `${api}/${kind}/${slug}`,
});

const weekTotal = (repos: Repo[]) => repos.reduce((n, r) => n + r.delta7d, 0);

export function hubJson(kind: HubKind, slug: string) {
  const h = hub(kind, slug);
  if (!h) return null;
  const ranked = rankRepos(h.repos, "week");
  const data = getData();
  return {
    source: SITE.url,
    license: LICENSE,
    generatedAt: data.generatedAt,
    kind,
    slug: h.slug,
    label: h.label,
    ...(h.description ? { description: h.description } : {}),
    ...links(kind, h.slug),
    rankedBy: "stars gained in the last 7 days",
    trackedRepos: h.repos.length,
    starsGained7d: weekTotal(h.repos),
    count: Math.min(ranked.length, HUB_LIMIT),
    repos: ranked.slice(0, HUB_LIMIT).map((r, i) => ({
      rank: i + 1,
      fullName: r.fullName,
      url: r.url,
      ossradarUrl: `${SITE.url}/repo/${r.owner}/${r.name}`,
      markdownUrl: `${SITE.url}/repo/${r.owner}/${r.name}.md`,
      description: r.description,
      // Short English one-liner (hand-checked translation for non-English descriptions), as shown on the hub.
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
      pushedAt: r.pushedAt,
    })),
  };
}

export function hubIndexJson(kind: HubKind) {
  const list = hubs(kind)
    .map((h) => ({ h, total: weekTotal(h.repos), leader: rankRepos(h.repos, "week")[0] }))
    .sort((a, b) => b.total - a.total || b.h.repos.length - a.h.repos.length);
  return {
    source: SITE.url,
    license: LICENSE,
    generatedAt: getData().generatedAt,
    kind,
    rankedBy: "combined stars gained in the last 7 days by the hub's tracked repos",
    count: list.length,
    hubs: list.map(({ h, total, leader }, i) => ({
      rank: i + 1,
      slug: h.slug,
      label: h.label,
      ...links(kind, h.slug),
      trackedRepos: h.repos.length,
      starsGained7d: total,
      leader: leader ? { fullName: leader.fullName, starsGained7d: leader.delta7d, ossradarUrl: `${SITE.url}/repo/${leader.owner}/${leader.name}` } : null,
    })),
  };
}

export const hubNotFound = (kind: HubKind) =>
  Response.json({ error: `Not a tracked ${kind} hub. See ${api}/${kind} for the available ones.` }, { status: 404, headers: HUB_HEADERS });
