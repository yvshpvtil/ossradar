import { repoBlurb } from "@/lib/blurb";
import { abs, breadcrumbLd, linkListLd, ogDefaults, repoPath, withoutContext, websiteRef, pageNodeIds, RSS_ALTERNATE, twitterDefaults } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import Link from "next/link";
import { BackButton } from "@/components/BackNav";
import { notFound } from "next/navigation";
import { monthLabel } from "@/lib/monthly";
import { getYearTop, getYearWindow, getYearWindows, yearMonths, yearMostConsistent, yearSummary } from "@/lib/yearly";
import { altLabel, ldRepoName } from "@/lib/alternatives";
import { formatDate, formatNumber } from "@/lib/format";
import { SITE } from "@/lib/site";

// Years are built from the daily snapshots at build time (rebuilt hourly); unknown years 404 (proxy + notFound below).
export function generateStaticParams() {
  const y = getYearWindows();
  return y.length ? y.map((w) => ({ year: w.year })) : [{ year: "none" }];
}

const titleFor = (year: string, complete: boolean) => `Top GitHub repos of ${year}${complete ? "" : " so far"}`;
const link = "text-indigo-600 hover:underline dark:text-indigo-400";

function yearDescription(year: string) {
  const w = getYearWindow(year)!;
  const head = `The open-source AI & dev-tool repos that gained the most GitHub stars in ${year} (since ${formatDate(w.from).slice(0, -6)}): `;
  const items = getYearTop(year, 3).map((e, i) => `${e.repo ? altLabel(e.repo) : e.fullName} (+${formatNumber(e.gained)}${i ? "" : " stars"})`);
  for (let n = items.length; n > 0; n--) {
    const d = `${head}${n === 1 ? items[0] : `${items.slice(0, n - 1).join(", ")} and ${items[n - 1]}`}.`;
    if (d.length <= 158) return d;
  }
  return `The top 50 open-source AI and developer-tool repos by GitHub stars gained from ${formatDate(w.from)} to ${formatDate(w.to)}, from ${SITE.name}.`;
}

export async function generateMetadata({ params }: { params: Promise<{ year: string }> }): Promise<Metadata> {
  const { year } = await params;
  const w = getYearWindow(year);
  if (!w) return {};
  const title = titleFor(year, w.complete);
  const description = yearDescription(year);
  const path = `/yearly/${year}`;
  return { title, description, alternates: { canonical: path, types: { ...RSS_ALTERNATE, "text/markdown": [{ url: `${path}.md`, title: `${title} (Markdown)` }] } }, openGraph: { siteName: ogDefaults.siteName, locale: ogDefaults.locale, type: ogDefaults.type, title, description, url: path }, twitter: { ...twitterDefaults, title, description } };
}

export default async function YearlyPage({ params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  const w = getYearWindow(year);
  if (!w) notFound();
  const all = getYearWindows().map((x) => x.year);
  const i = all.indexOf(year);
  const newer = all[i - 1], older = all[i + 1];
  const top = getYearTop(year);
  const s = yearSummary(year);
  const steady = yearMostConsistent(year, 10);
  const months = yearMonths(year);
  const title = titleFor(year, w.complete);
  const path = `/yearly/${year}`;
  const partial = w.from !== `${year}-01-01`;
  const nm = (e: (typeof top)[number]) => (e.repo ? altLabel(e.repo) : e.fullName);
  const repoLink = (e: (typeof top)[number]) => (e.repo ? <Link className={link} href={repoPath(e.repo)}>{nm(e)}</Link> : <a className={link} href={`https://github.com/${e.fullName}`}>{e.fullName}</a>);
  return (
    <div className="max-w-3xl">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          ...pageNodeIds(path),
          name: title,
          description: yearDescription(year),
          url: abs(path),
          dateModified: w.to,
          temporalCoverage: `${w.from}/${w.to}`,
          inLanguage: "en",
          isPartOf: websiteRef,
          mainEntity: withoutContext(linkListLd(title, top.map((e) => ({ name: e.repo ? ldRepoName(e.repo) : e.fullName, url: e.repo ? abs(repoPath(e.repo)) : `https://github.com/${e.fullName}` })))),
        }}
      />
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Yearly", path: "/yearly" }, { name: year, path }])} />
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <BackButton fallbackHref="/monthly" />
        <nav aria-label="Breadcrumb" className="min-w-0 text-sm text-zinc-500">
          <Link href="/" className="hover:underline">Home</Link> / <Link href="/yearly" className="hover:underline">Yearly</Link> / <span className="text-zinc-700 dark:text-zinc-300">{year}</span>
        </nav>
      </div>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Stars gained from {formatDate(w.from)} to {formatDate(w.to)} (UTC), measured from our daily snapshots over {w.days.length} days.
        {partial && <> {SITE.name} started tracking on {formatDate(w.baseline)}, so {year} here means {formatDate(w.from).slice(0, -6)} onward, not the whole year.</>}
        {!w.complete && <> The year isn&apos;t over, so this list updates every day.</>}
      </p>
      {top.length >= 3 && (
        <div className="mt-4 rounded-xl bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-300">
          <h2 className="sr-only">The year in numbers</h2>
          <p>
            The {top.length} repos below gained {formatNumber(s.total)} stars between them. {repoLink(top[0])} led with +{formatNumber(top[0].gained)}.
            {s.created > 0 && <> {s.created} of them {s.created === 1 ? "was" : "were"} created on GitHub after {formatDate(w.baseline)}.</>}
            {s.mostAtOne && <> {nm(s.mostAtOne)} topped the <Link className={link} href="/daily">daily list</Link> most often ({s.mostAtOne.daysAtOne} of {w.days.length} days).</>}
            {steady[0] && <> {nm(steady[0])} had the most staying power, in the daily top 25 on {steady[0].daysInTop} days.</>}
          </p>
        </div>
      )}
      <h2 id="leaderboard" className="mb-3 mt-6 scroll-mt-6 text-xl font-semibold tracking-tight">Top {top.length} by stars gained in {year}</h2>
      <ol className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {top.map((e, n) => (
          <li key={e.fullName} className="relative cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60 flex items-start gap-4 p-4">
            <span className="w-6 shrink-0 text-right tabular-nums text-zinc-500">{n + 1}</span>
            <div className="min-w-0 flex-1">
              {e.repo ? (
                <Link className="font-medium hover:underline after:absolute after:inset-0 after:content-['']" href={repoPath(e.repo)} title={e.fullName}>{altLabel(e.repo)}</Link>
              ) : (
                <a className="font-medium hover:underline after:absolute after:inset-0 after:content-['']" href={`https://github.com/${e.fullName}`}>{e.fullName}</a>
              )}
              {e.repo && altLabel(e.repo) !== e.fullName && <span className="ml-1.5 text-xs text-zinc-500">{e.fullName}</span>}
              {e.newThisMonth && <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">new</span>}
              {e.repo && repoBlurb(e.repo) && <p className="mt-0.5 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{repoBlurb(e.repo)}</p>}
              {e.daysInTop > 0 && <p className="mt-0.5 text-xs text-zinc-500">In the daily top 25 on {e.daysInTop} of {w.days.length} days{e.daysAtOne ? `, #1 on ${e.daysAtOne}` : ""}</p>}
            </div>
            <div className="shrink-0 text-right">
              <div className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">+{formatNumber(e.gained)}</div>
              <div className="text-xs text-zinc-500">{formatNumber(e.stars)} total</div>
            </div>
          </li>
        ))}
      </ol>
      {steady.length >= 3 && (
        <>
          <h2 id="staying-power" className="mb-2 mt-8 scroll-mt-6 text-xl font-semibold tracking-tight">Most days in the daily top 25</h2>
          <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">Repos that kept rising day after day rather than spiking once.</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {steady.map((e) => <li key={e.fullName}>{repoLink(e)}: {e.daysInTop} days{e.daysAtOne ? ` (#1 on ${e.daysAtOne})` : ""}, <span className="tabular-nums text-emerald-700 dark:text-emerald-400">+{formatNumber(e.gained)}</span></li>)}
          </ol>
        </>
      )}
      {months.length > 0 && (
        <>
          <h2 id="by-month" className="mb-2 mt-8 scroll-mt-6 text-xl font-semibold tracking-tight">Month by month</h2>
          {months.map((m) => (
            <section key={m.month} className="mt-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <h3 className="font-semibold"><Link className="hover:underline" href={`/monthly/${m.month}`}>{monthLabel(m.month)}{m.complete ? "" : " (so far)"}</Link></h3>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm">
                {m.top.map((e) => <li key={e.fullName}>{repoLink(e)} <span className="tabular-nums text-emerald-700 dark:text-emerald-400">+{formatNumber(e.gained)}</span></li>)}
              </ol>
            </section>
          ))}
        </>
      )}
      <p className="mt-6 text-sm text-zinc-500">
        Shorter periods: <Link className={link} href="/monthly">by month</Link>, <Link className={link} href="/weekly">by week</Link> and <Link className={link} href="/daily">by day</Link>. Right now: <Link className={link} href="/">today&apos;s leaderboard</Link>. As Markdown: <a className={link} href={`${path}.md`}>{path}.md</a>.
      </p>
      <div className="mt-6 flex justify-between text-sm">
        {older ? <Link className={link} href={`/yearly/${older}`}>← {older}</Link> : <span />}
        {newer ? <Link className={link} href={`/yearly/${newer}`}>{newer} →</Link> : <span />}
      </div>
    </div>
  );
}
