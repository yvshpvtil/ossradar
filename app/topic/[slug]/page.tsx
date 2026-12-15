import { altLabel, ldRepoName } from "@/lib/alternatives";
import type { Metadata } from "next";
import Link from "next/link";
import { LeaderLinks } from "@/components/LeaderLinks";
import { BackButton } from "@/components/BackNav";
import { notFound } from "next/navigation";
import { EstimateNote } from "@/components/EstBadge";
import { Leaderboard } from "@/components/Leaderboard";
import { HubIndex } from "@/components/HubIndex";
import { HubFaq } from "@/components/HubFaq";
import { HubAlternatives } from "@/components/HubAlternatives";
import { JsonLd } from "@/components/JsonLd";
import { getData, rankRepos } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { hubLeaderProps } from "@/lib/leader";
import { breadcrumbLd, collectionPageLd, hubDescription, itemListLd, pageAlternates, ogDefaults, RSS_ALTERNATE, twitterDefaults } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getReposByTopic, getTopics, hasTopicPage, relatedTopics, topicLabel, topicVariants } from "@/lib/topics";
import { HubBreakdown } from "@/components/HubBreakdown";
import { RelatedTopics } from "@/components/RelatedTopics";

export function generateStaticParams() {
  return getTopics().map((t) => ({ slug: t.slug }));
}

function topicMeta(slug: string) {
  const n = getReposByTopic(slug).length;
  const label = topicLabel(slug);
  // <title> stays short (Google cuts around 60 chars); the live count lives in the
  // description and in the OG/X title, where length matters less.
  const title = `Trending ${label} GitHub repos`;
  const socialTitle = `${title}: ${n} rising projects`;
  const leader = rankRepos(getReposByTopic(slug), "week")[0];
  const description = hubDescription(`The fastest-rising open-source ${label} repos on GitHub, ranked by stars gained.`, [`${n} tracked, updated hourly on ${SITE.name}.`, `${n} tracked, updated hourly.`, `${n} tracked.`], leader && { ...leader, label: altLabel(leader) });
  return { title, socialTitle, description };
}

export async function generateMetadata({ params }: PageProps<"/topic/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!hasTopicPage(slug)) return {};
  const { title, socialTitle, description } = topicMeta(slug);
  return { title, description, alternates: { ...pageAlternates(`/topic/${slug}`), types: { ...RSS_ALTERNATE, "application/rss+xml": [{ url: `/topic/${slug}/rss.xml`, title: `${title} (RSS)` }, ...RSS_ALTERNATE["application/rss+xml"]], "text/markdown": [{ url: `/topic/${slug}.md`, title: `${title} (Markdown)` }] } }, openGraph: { siteName: ogDefaults.siteName, locale: ogDefaults.locale, type: ogDefaults.type, title: socialTitle, description, url: `/topic/${slug}` }, twitter: { ...twitterDefaults, title: socialTitle, description } };
}

export default async function TopicPage({ params }: PageProps<"/topic/[slug]">) {
  const { slug } = await params;
  if (!hasTopicPage(slug)) notFound();
  const repos = getReposByTopic(slug);
  const label = topicLabel(slug);
  const ranked = rankRepos(repos, "week");
  const top = ranked.slice(0, 3);
  const weekTotal = repos.reduce((n, r) => n + r.delta7d, 0);
  const related = relatedTopics(repos, { exclude: slug });
  return (
    <>
      <JsonLd data={collectionPageLd({ name: topicMeta(slug).title, description: topicMeta(slug).description, path: `/topic/${slug}`, dateModified: getData().generatedAt, ogCard: "card", mainEntity: itemListLd(`Fastest-rising ${label} repos`, ranked, 50, ldRepoName) })} />
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Topics", path: "/topic" }, { name: `Topic: ${label}`, path: `/topic/${slug}` }])} />
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <BackButton fallbackHref="/" />
        <nav aria-label="Breadcrumb" className="min-w-0 text-sm text-zinc-500">
          <Link href="/" className="hover:underline">Home</Link> / <Link href="/topic" className="hover:underline">Topics</Link> / <span className="text-zinc-700 dark:text-zinc-300">Topic: {label}</span>
        </nav>
      </div>
      <section className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Topic</p>
        {/* Matches the <title>; the category hubs use "Trending <label> repos", so mcp and ai-agents no longer share an h1 with /category. */}
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Trending {label} GitHub repos</h1>
        <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Repos whose maintainers tagged them {topicVariants(slug).map((v, i) => (<span key={v}>{i > 0 && " or "}<span className="font-mono">{v}</span></span>))} on GitHub (topics are labels that describe what a project is about), ranked by stars gained.
        </p>
        {top.length > 0 && (
          <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
            {repos.length} repos gained about {formatNumber(weekTotal)} stars in the last 7 days. Leading this week:{" "}
            <LeaderLinks repos={top} />
            .
          </p>
        )}
        <HubBreakdown repos={repos} by="category" />
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">{repos.length} repos tracked · ranked by stars gained · updated hourly</p>
        <RelatedTopics topics={related} />
      </section>
      <h2 id="leaderboard" className="mb-3 scroll-mt-6 text-xl font-semibold tracking-tight">{label} leaderboard</h2>
      {repos.some((r) => r.velocityEstimated) && <EstimateNote className="mb-4" />}
      <Leaderboard {...hubLeaderProps(repos, "week", Date.parse(getData().generatedAt))} defaultPeriod="week" />
      <HubIndex repos={repos} label={label} />
      <HubAlternatives repos={repos} label={label} sameCategory={false} />
      <HubFaq path={`/topic/${slug}`} label={label} kind="topic" repos={repos} />
    </>
  );
}
