import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { PageNav } from "@/components/PageNav";
import { altLabel } from "@/lib/alternatives";
import { SITE } from "@/lib/site";
import { breadcrumbLd, ogDefaults, pageAlternates, RSS_ALTERNATE, staticPageLd, twitterDefaults } from "@/lib/seo";
import { getSiteStats, n, statsDatasetLd, statsFacts, STATS_TITLE, type Share } from "@/lib/stats";
import type { Repo } from "@/lib/types";

function statsDescription(): string {
  const s = getSiteStats();
  const d = `How fast trending open-source AI repos grow: ${n(s.stars7d)} stars in 7 days across ${s.tracked} tracked GitHub repos, by category, language and age. Updated hourly.`;
  return d.length <= 158 ? d : `Live stats on ${s.tracked} fast-rising open-source AI and dev-tool GitHub repos: weekly stars by category, language and age. Updated hourly.`;
}

export function generateMetadata(): Metadata {
  const description = statsDescription();
  return {
    title: STATS_TITLE,
    description,
    alternates: { ...pageAlternates("/stats"), types: { ...RSS_ALTERNATE, "text/markdown": [{ url: "/stats.md", title: `${STATS_TITLE} (Markdown)` }], "text/csv": [{ url: "/api/v1/repos.csv", title: "Every tracked repo (CSV)" }] } },
    openGraph: { siteName: ogDefaults.siteName, locale: ogDefaults.locale, type: ogDefaults.type, images: ogDefaults.images, title: STATS_TITLE, description, url: "/stats" },
    twitter: { ...twitterDefaults, title: STATS_TITLE, description },
  };
}

const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500";
const td = "px-3 py-2 tabular-nums";

function RepoLink({ r, full }: { r?: Repo | null; full?: string }) {
  if (r) return <Link className="underline underline-offset-2" href={`/repo/${r.owner}/${r.name}`} title={r.fullName}>{altLabel(r)}</Link>;
  return full ? <span>{full}</span> : null;
}

function ShareTable({ id, title, label, rows }: { id: string; title: string; label: string; rows: Share[] }) {
  return (
    <section className="mt-8">
      <h2 id={id} className="mb-3 scroll-mt-6 text-xl font-semibold tracking-tight">{title}</h2>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900"><tr><th className={th}>{label}</th><th className={`${th} text-right`}>Repos</th><th className={`${th} text-right`}>Stars (7d)</th><th className={`${th} text-right`}>Share</th><th className={th}>Fastest-rising</th></tr></thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.map((c) => (
              <tr key={c.key}>
                <td className="px-3 py-2">{c.href ? <Link className="underline underline-offset-2" href={c.href}>{c.label}</Link> : c.label}</td>
                <td className={`${td} text-right`}>{c.repos}</td>
                <td className={`${td} text-right`}>{n(c.stars7d)}</td>
                <td className={`${td} text-right`}>{c.share}%</td>
                <td className="px-3 py-2"><RepoLink r={c.leader} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function StatsPage() {
  const s = getSiteStats();
  const facts = statsFacts(s);
  const rec = s.archive.record;
  return (
    <div className="max-w-3xl">
      <JsonLd data={{ ...staticPageLd({ name: STATS_TITLE, description: statsDescription(), path: "/stats" }), dateModified: s.generatedAt, mainEntity: { "@id": `${SITE.url}/stats#dataset` } }} />
      <JsonLd data={statsDatasetLd(SITE.url, s)} />
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Stats", path: "/stats" }])} />
      <PageNav crumbs={[{ name: "Stats" }]} fallbackHref={"/"} />
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Updated hourly</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{STATS_TITLE}</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        How fast the fastest-rising open-source AI and developer-tool repos on GitHub are growing, where the stars go (by category,
        language and repo age) and how today compares with the archive. Every number comes from the same hourly GitHub star snapshots as
        the leaderboards. Data as of {s.generatedAt.slice(0, 16).replace("T", " ")} UTC.
      </p>

      <h2 id="key-numbers" className="mb-3 mt-8 scroll-mt-6 text-xl font-semibold tracking-tight">Key numbers</h2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm">
        {facts.map((f) => <li key={f.name}>{f.text}</li>)}
      </ul>

      <ShareTable id="categories" title="Weekly stars by category" label="Category" rows={s.categories} />
      <ShareTable id="languages" title="Languages" label="Language" rows={s.languages} />

      <section className="mt-8">
        <h2 id="daily" className="mb-3 scroll-mt-6 text-xl font-semibold tracking-tight">Daily top 25, last 14 days</h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-900"><tr><th className={th}>Day (UTC)</th><th className={`${th} text-right`}>Top 25 stars</th><th className={th}>#1 repo</th><th className={`${th} text-right`}>#1 gain</th></tr></thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {s.days.map((d) => (
                <tr key={d.date}>
                  <td className="px-3 py-2"><Link className="underline underline-offset-2" href={`/daily/${d.date}`}>{d.date}</Link></td>
                  <td className={`${td} text-right`}>{n(d.total)}</td>
                  <td className="px-3 py-2"><RepoLink r={d.leader?.repo} full={d.leader?.fullName} /></td>
                  <td className={`${td} text-right`}>{d.leader ? `${n(d.leader.gained)} (${d.leaderShare}%)` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <h2 id="records" className="mb-3 mt-8 scroll-mt-6 text-xl font-semibold tracking-tight">Archive records</h2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm">
        <li>{n(s.archive.days)} archived days{s.archive.first ? <> since <Link className="underline" href={`/daily/${s.archive.first}`}>{s.archive.first}</Link></> : null}; the daily top 25 gained {n(s.archive.avgTop25)} stars on an average day.</li>
        {rec?.leader && <li>Biggest single-day gain by a daily #1: <RepoLink r={rec.leader.repo} full={rec.leader.fullName} /> with {n(rec.leader.gained)} stars on <Link className="underline" href={`/daily/${rec.date}`}>{rec.date}</Link>.</li>}
        {s.archive.mostNo1.length > 0 && <li>Most days at #1: {s.archive.mostNo1.map((m, i) => <span key={m.fullName}>{i > 0 && ", "}<RepoLink r={m.repo} full={m.fullName} /> ({m.days})</span>)}.</li>}
      </ul>

      <h2 id="licenses" className="mb-3 mt-8 scroll-mt-6 text-xl font-semibold tracking-tight">Licenses</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {s.license.map((l) => <li key={l.label}>{l.label}: {l.count} repos ({Math.round((l.count / s.tracked) * 1000) / 10}%)</li>)}
      </ul>

      <h2 id="method" className="mb-3 mt-8 scroll-mt-6 text-xl font-semibold tracking-tight">Method and citing</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Star gains are differences between hourly and daily GitHub stargazer counts. Only fast-rising AI and developer-tool repos are
        tracked, so these are not all-of-GitHub figures; repos first seen less than a week ago can have estimated gains. See the{" "}
        <Link className="underline" href="/about">methodology</Link>, download <a className="underline" href="/api/v1/repos.csv">every tracked repo as CSV</a>{" "}
        or read this page as <a className="underline" href="/stats.md">Markdown</a>. Free to cite with a link:{" "}
        <span className="italic">{SITE.name}, &ldquo;{STATS_TITLE}&rdquo;, {SITE.url}/stats (data as of {s.generatedAt.slice(0, 10)}).</span>
      </p>
    </div>
  );
}
