import { NextResponse, type NextRequest } from "next/server";
import { isoWeekKey } from "@/lib/isoweek";
import { canonicalTopic } from "@/lib/topicAliases";
import routes from "ossradar-data/routes.json";

/**
 * Which repo, hub and alternatives pages exist, precomputed at prebuild by scripts/routes.ts from
 * the same lib functions the pages use (getRepo, getCategory, getLanding, getLanguage, hasTopicPage,
 * hasAlternativesPage, retired repos). Data only changes with a rebuild, so this answers exactly as
 * calling them here would, but keeps repos.json and the data pipeline out of the proxy bundle.
 */
const REPOS: Record<string, string> = routes.repos;
const ALTERNATIVES = new Set<string>(routes.alternatives);
const CATEGORIES = new Set<string>(routes.categories);
const LANDINGS = new Set<string>(routes.landings);
const LANGUAGES = new Set<string>(routes.languages);
const TOPICS = new Set<string>(routes.topics);
const REPO_LANGUAGES = new Set<string>(routes.repoLanguages);
const REPO_TOPICS = new Set<string>(routes.repoTopics);

/** Repos seen in a daily snapshot that have since left the tracked set (written by scripts/retired.ts at prebuild). */
const RETIRED = new Set<string>(routes.retired);

/**
 * Once-tracked repos that GitHub transferred or renamed and that are tracked again under the new
 * owner/name (scripts/renames.ts -> routes.ts): lowercased old owner/name -> canonical new one.
 * Their old URLs 308 to the new pages instead of answering 410, like GitHub's own redirect.
 */
const MOVED: Record<string, string> = (routes as { moved?: Record<string, string> }).moved ?? {};
const movedTo = (owner: string, name: string) => {
  const key = `${owner}/${name}`.toLowerCase();
  return Object.hasOwn(MOVED, key) ? MOVED[key] : undefined;
};

/** Tracked repo by owner/name, case-insensitive, with its canonical casing (same as getRepo). */
function getRepo(owner: string, name: string): { owner: string; name: string; full: string } | undefined {
  const full = `${owner}/${name}`.toLowerCase();
  const canonical = Object.hasOwn(REPOS, full) ? REPOS[full] : undefined;
  if (!canonical) return undefined;
  const [o, n] = canonical.split("/");
  return { owner: o, name: n, full };
}
const hasAlternativesPage = (repo: { full: string }) => ALTERNATIVES.has(repo.full);

/**
 * Archived /daily/[date] pages, from the same getArchiveDays() the page uses. A date-range guess
 * (before today's UTC date) let the just-finished day through for the hours before its closing
 * snapshot existed, so it rendered "Page not found" with a 200 (soft 404) instead of a real 404.
 */
const DAILY_DAYS = new Set<string>(routes.dailyDays ?? []);
const isArchiveDay = (d: string) => DAILY_DAYS.has(d);
/** ISO weeks with at least one archived day (same as lib/weekly.ts getWeekWindows). */
const WEEKS = new Set([...DAILY_DAYS].map(isoWeekKey));
/** Calendar years with at least one archived day (same as lib/yearly.ts getYearWindows). */
const YEARS = new Set([...DAILY_DAYS].map((d) => d.slice(0, 4)));

/** Single-slug hub sections (lowercase slugs) and how to tell a real hub. */
const HUBS: Record<string, (slug: string) => boolean> = {
  category: (s) => CATEGORIES.has(s),
  trending: (s) => LANDINGS.has(s),
  language: (s) => LANGUAGES.has(s),
  topic: (s) => TOPICS.has(s),
  daily: isArchiveDay,
};

/**
 * Language and topic hubs come and go with the tracked set (a hub needs 8 repos in a language or
 * 10 sharing a topic). A slug that was a hub, or could be one again, because some tracked repo
 * still uses that language or topic, gets a temporary redirect to the section index instead of a
 * hard 404, so old links and crawlers land on the live list and the URL is kept for when it returns.
 */
const DORMANT_HUBS: Record<string, (slug: string) => boolean> = {
  language: (s) => REPO_LANGUAGES.has(s),
  topic: (s) => REPO_TOPICS.has(canonicalTopic(s)),
};

/** Hub sections whose slug card moved to /opengraph-image/card (per-hub alt text via generateImageMetadata). */
const CARD_ID_HUBS = new Set(["category", "trending", "language", "topic", "daily"]);

/** Sections with a bare index page. */
const INDEXES = new Set(["alternatives", "category", "language", "topic", "daily"]);

/** Index pages with their own Open Graph card (app/{section}/opengraph-image.tsx). */
const INDEX_CARDS = new Set(["alternatives", "category", "language", "topic", "daily"]);

/**
 * Top-level pages and files outside the hub sections above. The matcher is case-sensitive, so a
 * mistyped or wrong-cased link (/About, /Hacker-News, /LLMS.txt) used to 404; it now 308s here.
 */
const TOP_LEVEL = new Set(["stats", "stats.md", "yearly", "yearly.md", "weekly", "weekly.md", "monthly", "monthly.md", "about", "compare", "hacker-news", "hacker-news.md", "new", "new.md", "index.md", "daily.md", "about.md", "category.md", "language.md", "topic.md", "compare.md", "sponsor.md", "alternatives.md", "badge.md", "submit.md", "developers.md", "developers", "sponsor", "submit", "badge", "watchlist", "llms.txt", "llms-full.txt", "agents.md", "rss.xml", "sitemap.xml", "robots.txt", "leaderboard.json", "compare-data.json", "opensearch.xml"]);

/** Internal route folders under app/md (one per .md twin type). */
const MD_TWINS = new Set(["repo", "alternatives", "category", "trending", "language", "topic", "daily", "hacker-news", "new", "home", "about", "compare", "sponsor", "badge", "developers", "submit", "monthly", "weekly", "yearly", "stats"]);

/** First segments that are real routes or sections, never a GitHub owner in the /{owner}/{name} shortcut. */
const RESERVED = new Set([...Object.keys(HUBS), ...INDEXES, ...TOP_LEVEL, "repo", "md", "api", "badge", "trending"]);
const isRepoShortcut = (raw: string[]) =>
  (raw.length === 2 && !/^[._]/.test(raw[0]) && !RESERVED.has(raw[0].toLowerCase())) ||
  (raw.length === 3 && raw[0].toLowerCase() === "github.com");

const escapeHtml = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Content negotiation for agents: a request whose Accept header prefers text/markdown over
 * text/html (e.g. "text/markdown, text/html;q=0.9") gets the page's .md twin at the same URL.
 * Browsers and search crawlers never ask for text/markdown, so they keep getting HTML.
 */
function acceptQ(accept: string, type: string): number {
  let best = -1;
  for (const part of accept.split(",")) {
    const [media, ...params] = part.trim().toLowerCase().split(";").map((x) => x.trim());
    if (media !== type) continue;
    const q = params.find((x) => x.startsWith("q="));
    const v = q ? Number(q.slice(2)) : 1;
    if (Number.isFinite(v) && v > best) best = v;
  }
  return best;
}
function prefersMarkdown(req: NextRequest): boolean {
  const accept = req.headers.get("accept") ?? "";
  const md = acceptQ(accept, "text/markdown");
  if (md <= 0) return false;
  const html = acceptQ(accept, "text/html");
  return md > html || (md === html && accept.toLowerCase().indexOf("text/markdown") < accept.toLowerCase().indexOf("text/html"));
}

/**
 * RFC 8288 Link header on every HTML page that has a Markdown twin, so agents and AI fetchers that
 * read headers (a HEAD request, or before parsing any HTML) find the page's .md version, llms.txt and
 * the API catalog without scraping <link> tags: rel="alternate" type="text/markdown" -> the twin,
 * rel="describedby" -> /llms.txt, and on the homepage rel="api-catalog" (RFC 9727 section 3.2) plus
 * rel="service-desc" -> the OpenAPI document. The page's own React preload Link entries still follow.
 */
const ORIGIN = "https://ossradar.net";
function discoveryLinks(twin: string, home = false): string {
  const links = [
    `<${ORIGIN}${twin}>; rel="alternate"; type="text/markdown"`,
    `<${ORIGIN}/llms.txt>; rel="describedby"; type="text/plain"`,
  ];
  if (home) links.push(`<${ORIGIN}/.well-known/api-catalog>; rel="api-catalog"`, `<${ORIGIN}/api/v1/openapi.json>; rel="service-desc"; type="application/openapi+json"`);
  return links.join(", ");
}

/** Body of the 410 answer for a repo that has left the tracked set. */
function gonePage(fullName: string): string {
  const name = escapeHtml(fullName);
  const gh = `https://github.com/${fullName.split("/").map(encodeURIComponent).join("/")}`;
  const link = "color:#4f46e5;text-decoration:none";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} is no longer tracked · OSS Radar</title><meta name="robots" content="noindex, follow">
<link rel="icon" href="/favicon.ico"></head>
<body style="margin:0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#18181b;background:#fff">
<main style="max-width:560px;margin:0 auto;padding:72px 20px;text-align:center;line-height:1.6">
<p style="margin:0 0 8px;font-weight:600"><a href="/" style="${link}">OSS Radar</a></p>
<h1 style="font-size:28px;margin:0 0 12px">${name} is no longer on the radar</h1>
<p style="color:#52525b;margin:0 0 24px">OSS Radar tracked this repo when it was rising fast. It has since dropped out of the tracked set, so its page was retired. The project itself is still on GitHub.</p>
<p style="margin:0 0 8px"><a href="${gh}" style="${link}" rel="nofollow">View ${name} on GitHub</a></p>
<p style="margin:0"><a href="/" style="${link}">Today's leaderboard</a> · <a href="/new" style="${link}">New repos</a> · <a href="/daily" style="${link}">Daily top 25 archive</a> · <a href="/category" style="${link}">Categories</a></p>
</main></body></html>`;
}

/**
 * With Cache Components, unknown dynamic params render on request and the static shell
 * streams before the page calls notFound(), so they'd answer 200 + noindex. Reject unknown
 * slugs here, before rendering, so crawlers get a real 404. Also 308 wrong-cased URLs
 * (section folder, hub slug, repo owner/name) to the canonical lowercase path.
 */
function route(req: NextRequest) {
  const raw = req.nextUrl.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const notFound = () => NextResponse.rewrite(new URL("/__not-found", req.url), { status: 404 });
  // A repo seen in an earlier snapshot that has since dropped out of the tracked set answers
  // 410 Gone, so search engines drop the old URL instead of retrying it as a 404. A rewrite's
  // status is overridden by the page it renders, so this is a small standalone page instead.
  const gone = (fullName: string) =>
    new NextResponse(gonePage(fullName), {
      status: 410,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-robots-tag": "noindex, follow",
        "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  // Route folders and hub slugs are lowercase, but the matcher (and the dynamic routes behind it)
  // also accept other casings, so /Category/mcp or /TOPIC/mcp would serve a duplicate 200 while
  // /topic/MCP 404s. Look everything up lowercased (repo owner/name stay as typed; getRepo is
  // case-insensitive) and 308 any wrong-cased page URL to its canonical path.
  const section = (raw[0] ?? "").toLowerCase();
  const slug = (raw[1] ?? "").toLowerCase();
  const parts = [section, ...raw.slice(1)];
  const redirectTo = (pathname: string) => {
    const url = req.nextUrl.clone();
    url.pathname = pathname;
    return NextResponse.redirect(url, 308);
  };
  // Serve the internal .md route at the HTML page's own URL when the client asked for Markdown.
  const negotiate = (mdPath: string) => {
    if (prefersMarkdown(req)) {
      const md = NextResponse.rewrite(new URL(mdPath, req.url));
      md.headers.set("vary", "Accept");
      return md;
    }
    const res = NextResponse.next();
    res.headers.set("vary", "Accept");
    res.headers.set("link", discoveryLinks(mdPath === "/md/home" ? "/index.md" : `${mdPath.slice(3)}.md`, mdPath === "/md/home"));
    return res;
  };
  const redirectTemp = (pathname: string) => {
    const url = req.nextUrl.clone();
    url.pathname = pathname;
    return NextResponse.redirect(url, 307);
  };

  // Wrong-cased top-level page or file (only reaches the proxy via the uppercase matcher entry).
  if (raw[0] !== section && TOP_LEVEL.has(section)) return redirectTo(`/${[section, ...raw.slice(1)].map(encodeURIComponent).join("/")}`);

  // /new and /hacker-news have .md twins too (plain next.config rewrites); negotiate them here.
  if (raw.length === 1 && (raw[0] === "new" || raw[0] === "hacker-news")) return negotiate(`/md/${raw[0]}`);
  // The homepage leaderboard's twin is /index.md (next.config rewrite to /md/home).
  if (raw.length === 0) return negotiate("/md/home");
  // The daily archive index's twin is /daily.md (next.config rewrite to /md/daily).
  if (raw.length === 1 && raw[0] === "daily") return negotiate("/md/daily");
  // Roundup feeds: /weekly/rss.xml and /monthly/rss.xml (one item per completed week / month; lowercase path enforced).
  if (raw.length === 2 && (section === "weekly" || section === "monthly") && slug === "rss.xml") {
    if (`/${raw.join("/")}` !== `/${section}/rss.xml`) return redirectTo(`/${section}/rss.xml`);
    return NextResponse.next();
  }
  // Monthly roundups: /monthly.md and /monthly/{YYYY-MM}.md are next.config rewrites; negotiate the HTML URLs here.
  if (raw.length === 1 && raw[0] === "monthly") return negotiate("/md/monthly");
  if (raw.length === 2 && raw[0] === "monthly" && /^\d{4}-\d{2}$/.test(raw[1])) {
    // Same months as getMonthWindows(): any month with an archived day. Others 404 here (the page alone would soft-404 with a 200).
    if (![...DAILY_DAYS].some((d) => d.startsWith(raw[1]))) return notFound();
    return negotiate(`/md/monthly/${raw[1]}`);
  }
  // Roundup cards: /{weekly|monthly|yearly}/{known period}/opengraph-image/card (per-period alt text via
  // generateImageMetadata); the bare /opengraph-image path redirects to it. Period checks match the pages below.
  if ((section === "weekly" || section === "monthly" || section === "yearly") && (raw.length === 3 || raw.length === 4) && raw[2] === "opengraph-image") {
    const known =
      section === "monthly" ? /^\d{4}-\d{2}$/.test(raw[1]) && [...DAILY_DAYS].some((d) => d.startsWith(raw[1]))
      : section === "weekly" ? WEEKS.has(raw[1])
      : /^\d{4}$/.test(raw[1]) && YEARS.has(raw[1]);
    if (!known || (raw.length === 4 && raw[3] !== "card")) return notFound();
    if (raw.length === 3) return redirectTo(`/${section}/${raw[1]}/opengraph-image/card`);
    return NextResponse.next();
  }
  if (raw[0] === "monthly" && raw.length >= 2) {
    // Only /monthly/{known YYYY-MM}.md passes through (to the next.config rewrite); anything else under /monthly 404s.
    const m = raw.length === 2 ? /^(\d{4}-\d{2})\.md$/.exec(raw[1]) : null;
    if (!m || ![...DAILY_DAYS].some((d) => d.startsWith(m[1]))) return notFound();
  }
  // Weekly roundups: /weekly.md and /weekly/{YYYY-Www}.md are next.config rewrites; negotiate the HTML URLs here.
  if (raw.length === 1 && raw[0] === "weekly") return negotiate("/md/weekly");
  if (raw[0] === "weekly" && raw.length >= 2) {
    // Same weeks as getWeekWindows(): any ISO week with an archived day. Others 404 here (the page alone would soft-404 with a 200).
    const m = raw.length === 2 ? /^(\d{4})-([wW])(\d{2})(\.md)?$/.exec(raw[1]) : null;
    const key = m ? `${m[1]}-W${m[3]}` : "";
    if (!m || !WEEKS.has(key)) return notFound();
    if (m[2] === "w") return redirectTo(`/weekly/${key}${m[4] ?? ""}`); // lowercase w -> canonical uppercase
    if (!m[4]) return negotiate(`/md/weekly/${key}`);
  }
  // Year roundups: /yearly.md and /yearly/{YYYY}.md are next.config rewrites; negotiate the HTML URLs here.
  if (raw.length === 1 && raw[0] === "yearly") return negotiate("/md/yearly");
  if (raw[0] === "yearly" && raw.length >= 2) {
    // Only years with an archived day exist; anything else under /yearly 404s (the page alone would soft-404 with a 200).
    const m = raw.length === 2 ? /^(\d{4})(\.md)?$/.exec(raw[1]) : null;
    if (!m || !YEARS.has(m[1])) return notFound();
    if (!m[2]) return negotiate(`/md/yearly/${m[1]}`);
  }
  // The about/methodology page's twin is /about.md (next.config rewrite to /md/about).
  if (raw.length === 1 && raw[0] === "about") return negotiate("/md/about");
  // The statistics page's twin is /stats.md (next.config rewrite to /md/stats).
  if (raw.length === 1 && raw[0] === "stats") return negotiate("/md/stats");
  // The sponsor page's twin is /sponsor.md (next.config rewrite to /md/sponsor).
  if (raw.length === 1 && raw[0] === "sponsor") return negotiate("/md/sponsor");
  // The README badge guide's twin is /badge.md (next.config rewrite to /md/badge); /badge/{owner}/{name} stays the SVG.
  if (raw.length === 1 && raw[0] === "badge") return negotiate("/md/badge");
  // The API docs page's twin is /developers.md (next.config rewrite to /md/developers).
  if (raw.length === 1 && raw[0] === "developers") return negotiate("/md/developers");
  // The submit-a-repo page's twin is /submit.md (next.config rewrite to /md/submit).
  if (raw.length === 1 && raw[0] === "submit") return negotiate("/md/submit");
  // The hub directories' twins are /category.md, /language.md and /topic.md (next.config rewrites to /md/{section}).
  if (raw.length === 1 && (raw[0] === "category" || raw[0] === "language" || raw[0] === "topic")) return negotiate(`/md/${raw[0]}`);
  // The alternatives directory's twin is /alternatives.md (next.config rewrite to /md/alternatives).
  if (raw.length === 1 && raw[0] === "alternatives") return negotiate("/md/alternatives");

  // /compare's twin is /compare.md (next.config rewrite to /md/compare); keep ?r= so the comparison survives.
  if (raw.length === 1 && raw[0] === "compare") {
    const res = prefersMarkdown(req) ? NextResponse.rewrite(new URL(`/md/compare${req.nextUrl.search}`, req.url)) : NextResponse.next();
    res.headers.set("vary", "Accept");
    if (!prefersMarkdown(req)) res.headers.set("link", discoveryLinks(`/compare.md${req.nextUrl.search}`));
    return res;
  }

  // An index page's own card, e.g. /topic/opengraph-image (not a hub slug), when requested exactly as generated.
  if (raw.length === 2 && raw[0] === section && raw[1] === "opengraph-image" && INDEX_CARDS.has(section)) return NextResponse.next();

  // The internal /md/... route handlers behind the .md twins (proxy rewrites and the /hacker-news.md
  // rewrite in next.config.ts) also answered 200 when hit directly, a duplicate URL for every twin.
  // Rewrites don't re-enter the proxy, so only direct hits land here: 308 them to the public .md URL
  // (which validates the slug and casing itself); a bare /md is a 404.
  if (section === "md") {
    if (parts.length < 2 || !MD_TWINS.has(raw[1])) return notFound();
    if (raw[1] === "home") return parts.length === 2 ? redirectTo("/index.md") : notFound();
    return redirectTo(`/${raw.slice(1).map(encodeURIComponent).join("/")}.md`);
  }

  if (section === "repo") {
    if (parts.length < 3) return notFound();
    // Markdown twin for chatbots and agents: /repo/{owner}/{name}.md (canonical casing enforced).
    if (parts.length === 3 && raw[0] === "repo" && /\.md$/i.test(parts[2])) {
      const md = getRepo(parts[1], parts[2].slice(0, -3));
      const mdMoved = md ? undefined : movedTo(parts[1], parts[2].slice(0, -3));
      if (mdMoved) return redirectTo(`/repo/${mdMoved}.md`);
      if (!md) return notFound();
      const want = `/repo/${md.owner}/${md.name}.md`;
      if (`/${raw.join("/")}` !== want) return redirectTo(want);
      return NextResponse.rewrite(new URL(`/md/repo/${md.owner}/${md.name}`, req.url));
    }
    const repo = getRepo(parts[1], parts[2]);
    const moved = repo || parts.length !== 3 ? undefined : movedTo(parts[1], parts[2]);
    if (moved) return redirectTo(`/repo/${moved}`);
    if (!repo) return parts.length === 3 && RETIRED.has(`${parts[1]}/${parts[2]}`.toLowerCase()) ? gone(`${parts[1]}/${parts[2]}`) : notFound();
    const canonical = `/repo/${repo.owner}/${repo.name}`;
    if (parts.length === 3 && `/${raw.join("/")}` !== canonical) return redirectTo(canonical);
    if (parts.length === 3) return negotiate(`/md/repo/${repo.owner}/${repo.name}`);
    if (parts.length > 3 && raw[0] !== "repo") return notFound();
    // The card moved to /opengraph-image/card (per-repo alt text via generateImageMetadata);
    // previews cached with the old card URL follow it instead of breaking.
    if (parts.length === 4 && parts[3] === "opengraph-image") return redirectTo(`${canonical}/opengraph-image/card`);
  } else if (section === "alternatives" && parts.length === 3 && /\.md$/i.test(parts[2])) {
    // Markdown twin for chatbots and agents: /alternatives/{owner}/{name}.md (canonical casing enforced).
    const md = getRepo(parts[1], parts[2].slice(0, -3));
    const mdMoved = md ? undefined : movedTo(parts[1], parts[2].slice(0, -3));
    if (mdMoved) return redirectTo(ALTERNATIVES.has(mdMoved.toLowerCase()) ? `/alternatives/${mdMoved}.md` : `/repo/${mdMoved}.md`);
    if (!md || !hasAlternativesPage(md)) return notFound();
    const want = `/alternatives/${md.owner}/${md.name}.md`;
    if (`/${raw.join("/")}` !== want) return redirectTo(want);
    return NextResponse.rewrite(new URL(`/md/alternatives/${md.owner}/${md.name}`, req.url));
  } else if (section === "alternatives" && parts.length > 1) {
    // Bare /alternatives is the index page; only owner/name paths are checked.
    // Owner/name, plus that page's Open Graph card route.
    const isCard = parts[3] === "opengraph-image" && raw[0] === "alternatives";
    const ok = parts.length === 3 || (isCard && (parts.length === 4 || (parts.length === 5 && parts[4] === "card")));
    const repo = ok ? getRepo(parts[1], parts[2]) : undefined;
    const moved = repo || parts.length !== 3 ? undefined : movedTo(parts[1], parts[2]);
    if (moved) return redirectTo(ALTERNATIVES.has(moved.toLowerCase()) ? `/alternatives/${moved}` : `/repo/${moved}`);
    // A tracked repo whose alternatives page was retired (too few close matches) sends visitors and
    // old links to its repo page, which still lists related repos, instead of a dead end.
    if (repo && parts.length === 3 && !hasAlternativesPage(repo)) return redirectTo(`/repo/${repo.owner}/${repo.name}`);
    if (!repo || !hasAlternativesPage(repo)) return notFound();
    const canonical = `/alternatives/${repo.owner}/${repo.name}`;
    if (parts.length === 3 && `/${raw.join("/")}` !== canonical) return redirectTo(canonical);
    // The card moved to /opengraph-image/card (per-page alt text via generateImageMetadata);
    // previews cached with the old card URL follow it instead of breaking.
    if (parts.length === 4) return redirectTo(`${canonical}/opengraph-image/card`);
    if (parts.length === 3) return negotiate(`/md/alternatives/${repo.owner}/${repo.name}`);
  } else if (section === "trending" && parts.length === 1) {
    // Bare /trending has no page of its own; the homepage is the trending leaderboard.
    return redirectTo("/");
  } else if (parts.length === 1 && raw[0] !== section && INDEXES.has(section)) {
    // Wrong-cased index page, e.g. /Category.
    return redirectTo(`/${section}`);
  } else if (section === "trending" && parts.length === 2 && /\.md$/i.test(raw[1])) {
    // Markdown twin for chatbots and agents: /trending/{slug}.md (lowercase path enforced).
    const view = slug.slice(0, -3);
    if (!LANDINGS.has(view)) return notFound();
    if (`/${raw.join("/")}` !== `/trending/${view}.md`) return redirectTo(`/trending/${view}.md`);
    return NextResponse.rewrite(new URL(`/md/trending/${view}`, req.url));
  } else if (section === "category" && parts.length === 2 && /\.md$/i.test(raw[1])) {
    // Markdown twin for chatbots and agents: /category/{slug}.md (lowercase path enforced).
    const hub = slug.slice(0, -3);
    if (!CATEGORIES.has(hub)) return notFound();
    if (`/${raw.join("/")}` !== `/category/${hub}.md`) return redirectTo(`/category/${hub}.md`);
    return NextResponse.rewrite(new URL(`/md/category/${hub}`, req.url));
  } else if (section === "language" && parts.length === 2 && /\.md$/i.test(raw[1])) {
    // Markdown twin for chatbots and agents: /language/{slug}.md (lowercase path enforced).
    const hub = slug.slice(0, -3);
    if (!LANGUAGES.has(hub)) return notFound();
    if (`/${raw.join("/")}` !== `/language/${hub}.md`) return redirectTo(`/language/${hub}.md`);
    return NextResponse.rewrite(new URL(`/md/language/${hub}`, req.url));
  } else if (section === "topic" && parts.length === 2 && /\.md$/i.test(raw[1])) {
    // Markdown twin for chatbots and agents: /topic/{slug}.md (lowercase path enforced; a
    // singular/plural alias of a hub 308s to the hub's own .md).
    const hub = canonicalTopic(slug.slice(0, -3));
    if (!TOPICS.has(hub)) return notFound();
    if (`/${raw.join("/")}` !== `/topic/${hub}.md`) return redirectTo(`/topic/${hub}.md`);
    return NextResponse.rewrite(new URL(`/md/topic/${hub}`, req.url));
  } else if (section === "daily" && parts.length === 2 && /\.md$/i.test(raw[1])) {
    // Markdown twin for chatbots and agents: /daily/{YYYY-MM-DD}.md (lowercase path enforced).
    const day = slug.slice(0, -3);
    if (!isArchiveDay(day)) return notFound();
    if (`/${raw.join("/")}` !== `/daily/${day}.md`) return redirectTo(`/daily/${day}.md`);
    return NextResponse.rewrite(new URL(`/md/daily/${day}`, req.url));
  } else if (section === "daily" && parts.length === 2 && slug === "rss.xml") {
    // Daily digest feed: /daily/rss.xml (lowercase path enforced).
    if (`/${raw.join("/")}` !== "/daily/rss.xml") return redirectTo("/daily/rss.xml");
    return NextResponse.next();
  } else if (section === "category" && parts.length === 3 && parts[2] === "rss.xml") {
    // Per-category RSS feed: /category/{slug}/rss.xml (lowercase path enforced).
    if (!CATEGORIES.has(slug)) return notFound();
    if (`/${raw.join("/")}` !== `/category/${slug}/rss.xml`) return redirectTo(`/category/${slug}/rss.xml`);
    return NextResponse.next();
  } else if (section === "language" && parts.length === 3 && parts[2] === "rss.xml") {
    // Per-language RSS feed: /language/{slug}/rss.xml (lowercase path enforced).
    if (!LANGUAGES.has(slug)) return notFound();
    if (`/${raw.join("/")}` !== `/language/${slug}/rss.xml`) return redirectTo(`/language/${slug}/rss.xml`);
    return NextResponse.next();
  } else if (section === "topic" && parts.length === 3 && parts[2] === "rss.xml") {
    // Per-topic RSS feed: /topic/{slug}/rss.xml (lowercase path enforced; a singular/plural alias
    // of a hub 308s to the hub's own feed).
    const hub = canonicalTopic(slug);
    if (!TOPICS.has(hub)) return notFound();
    if (`/${raw.join("/")}` !== `/topic/${hub}/rss.xml`) return redirectTo(`/topic/${hub}/rss.xml`);
    return NextResponse.next();
  } else if (parts.length > 1 && Object.hasOwn(HUBS, section)) {
    // Bare /category, /language, /topic and /daily are index pages; only hub paths are checked:
    // the slug page, plus its Open Graph card route when requested exactly as generated.
    const withId = CARD_ID_HUBS.has(section);
    const cardPath = parts[2] === "opengraph-image" && raw[0] === section && raw[1] === slug;
    const card = cardPath && (parts.length === 3 || (withId && parts.length === 4 && parts[3] === "card"));
    if (parts.length === 2 && !HUBS[section](slug) && DORMANT_HUBS[section]?.(slug)) return redirectTemp(`/${section}`);
    if ((parts.length > 2 && !card) || !HUBS[section](slug)) return notFound();
    if (!card && raw[0] + "/" + raw[1] !== `${section}/${slug}`) return redirectTo(`/${section}/${slug}`);
    // Previews cached with the old card URL follow it to /opengraph-image/card instead of breaking.
    if (card && withId && parts.length === 3) return redirectTo(`/${section}/${slug}/opengraph-image/card`);
    if (!card) return negotiate(`/md/${section}/${slug}`);
  } else if (isRepoShortcut(raw)) {
    // GitHub-style shortcut: swapping github.com for ossradar.net in a repo URL (/{owner}/{name},
    // also /github.com/{owner}/{name} and a trailing .git) 308s to that repo's page when it is
    // tracked or moved. Anything else falls through to the normal route (or its 404).
    const [owner, rawName] = raw.length === 3 ? raw.slice(1) : raw;
    const name = rawName.replace(/\.git$/i, "");
    const repo = getRepo(owner, name);
    const target = repo ? `${repo.owner}/${repo.name}` : movedTo(owner, name);
    if (target) return redirectTo(`/repo/${target}`);
  }
  return NextResponse.next();
}

/**
 * Conditional GET for crawlers. Pages only change when the site is rebuilt (hourly data updates
 * and code pushes both redeploy), so the build time is an exact Last-Modified for every page this
 * proxy lets through. Googlebot, Bingbot and feed readers send If-Modified-Since on recrawls; a
 * 304 Not Modified tells them nothing changed (Google spends crawl budget on new URLs instead)
 * and skips rendering the page in the Worker, which saves CPU time (Cloudflare 1102 limit).
 * Redirects, 404s and 410s pass through untouched: only plain 200 pass-throughs and rewrites
 * (Markdown twins) get the header.
 */
const BUILT_AT = Date.parse((routes as { builtAt?: string }).builtAt ?? "");
const LAST_MODIFIED = Number.isFinite(BUILT_AT) ? new Date(BUILT_AT).toUTCString() : null;

export function proxy(req: NextRequest) {
  const res = route(req);
  if (!LAST_MODIFIED || (req.method !== "GET" && req.method !== "HEAD") || res.status !== 200) return res;
  // Documents only: client-side navigations fetch RSC payloads from the same URLs (Next strips the
  // rsc header before the proxy sees it, but keeps the ?_rsc cache-busting param).
  if (req.nextUrl.searchParams.has("_rsc") || req.headers.has("rsc") || req.headers.has("next-router-prefetch")) return res;
  if (!res.headers.has("x-middleware-next") && !res.headers.has("x-middleware-rewrite")) return res;
  const since = Date.parse(req.headers.get("if-modified-since") ?? "");
  // If-None-Match takes precedence over If-Modified-Since (RFC 9110 13.2.2); we send no ETag, so
  // a request carrying one is answered in full.
  if (!req.headers.has("if-none-match") && Number.isFinite(since) && since >= BUILT_AT) {
    const headers: Record<string, string> = { "last-modified": LAST_MODIFIED };
    const vary = res.headers.get("vary");
    if (vary) headers.vary = vary;
    return new NextResponse(null, { status: 304, headers });
  }
  res.headers.set("last-modified", LAST_MODIFIED);
  return res;
}

export const config = {
  // The two-segment entry (first segment not starting with . or _) and the github.com entry feed
  // the /{owner}/{name} repo shortcut. The uppercase entry catches any path whose first segment has an uppercase letter (/Category/mcp,
  // /About), so wrong-cased section folders and top-level pages 308 to lowercase instead of 404ing.
  matcher: ["/", "/new", "/hacker-news", "/about", "/stats", "/compare", "/sponsor", "/badge", "/developers", "/submit", "/md/:path*", "/repo/:path*", "/alternatives/:path*", "/category/:path*", "/trending/:path*", "/language/:path*", "/topic/:path*", "/daily/:path*", "/monthly", "/monthly/:path*", "/weekly", "/weekly/:path*", "/yearly", "/yearly/:path*", "/:first([^/]*[A-Z][^/]*)/:rest*", "/:owner([^/._][^/]*)/:name", "/github.com/:owner/:name"],
};
