import { CATEGORIES, categoryLabel } from "./categories";
import { getArchiveDays, getDaySummary } from "./daily";
import { getData, getRepos } from "./data";
import { getLanguages, languageSlug } from "./languages";
import type { CategorySlug, Repo } from "./types";

/**
 * Site-wide statistics for /stats and /stats.md: citable, dated numbers computed from the same data the
 * leaderboards use (data/repos.json + the daily snapshots), so answer engines asked "how fast do trending
 * AI repos grow" or "which languages dominate trending GitHub AI repos" have one page with the figures.
 * Everything is derived at build time (rebuilt hourly); no extra Worker CPU.
 */
export type Share = { key: string; label: string; href: string | null; repos: number; stars7d: number; share: number; leader: Repo | null };
export type DayRow = { date: string; total: number; leader: { fullName: string; gained: number; repo?: Repo } | null; leaderShare: number };
export type SiteStats = {
  generatedAt: string;
  tracked: number;
  stars24h: number;
  stars7d: number;
  totalStars: number;
  median7d: number;
  /** Repos gaining at least this many stars in 7 days (thresholds 500, 1,000, 5,000). */
  over: { threshold: number; count: number }[];
  /** Tracked repos created on GitHub in the last 30 days, and their share of the 7-day stars. */
  young: { count: number; share7d: number };
  /** Of today's top 25 by 24h gain, how many are under 30 days old. */
  youngTop25: number;
  top10Share7d: number;
  orgShare: number;
  license: { label: string; count: number }[];
  categories: Share[];
  languages: Share[];
  days: DayRow[];
  archive: { days: number; first: string | null; avgTop25: number; record: DayRow | null; mostNo1: { fullName: string; days: number; repo?: Repo }[] };
};

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const pos = (n: number) => Math.max(0, n);

let cached: SiteStats | null = null;

export function getSiteStats(): SiteStats {
  if (cached) return cached;
  const data = getData();
  const repos = getRepos();
  const now = Date.parse(data.generatedAt);
  const stars7d = repos.reduce((n, r) => n + pos(r.delta7d), 0);
  const stars24h = repos.reduce((n, r) => n + pos(r.delta24h), 0);
  const sorted7 = repos.map((r) => pos(r.delta7d)).sort((a, b) => a - b);
  const median7d = sorted7.length ? (sorted7.length % 2 ? sorted7[(sorted7.length - 1) / 2] : Math.round((sorted7[sorted7.length / 2 - 1] + sorted7[sorted7.length / 2]) / 2)) : 0;
  const isYoung = (r: Repo) => now - Date.parse(r.createdAt) < 30 * 86_400_000;
  const young = repos.filter(isYoung);
  const top25 = [...repos].sort((a, b) => b.delta24h - a.delta24h || b.stars - a.stars).slice(0, 25);
  const top10 = [...repos].sort((a, b) => b.delta7d - a.delta7d || b.stars - a.stars).slice(0, 10);
  const lead = (list: Repo[]) => [...list].sort((a, b) => b.delta7d - a.delta7d || b.stars - a.stars)[0] ?? null;

  const categories: Share[] = CATEGORIES.map((c) => {
    const list = repos.filter((r) => r.category === c.slug);
    const s = list.reduce((n, r) => n + pos(r.delta7d), 0);
    return { key: c.slug, label: categoryLabel(c.slug as CategorySlug), href: `/category/${c.slug}`, repos: list.length, stars7d: s, share: pct(s, stars7d), leader: lead(list) };
  }).filter((c) => c.repos > 0).sort((a, b) => b.stars7d - a.stars7d);

  const hubs = new Set(getLanguages().map((l) => l.name));
  const byLang = new Map<string, Repo[]>();
  for (const r of repos) {
    const k = r.language ?? "No primary language";
    byLang.set(k, [...(byLang.get(k) ?? []), r]);
  }
  const languages: Share[] = [...byLang.entries()].map(([k, list]) => {
    const s = list.reduce((n, r) => n + pos(r.delta7d), 0);
    return { key: k, label: k, href: hubs.has(k) ? `/language/${languageSlug(k)}` : null, repos: list.length, stars7d: s, share: pct(s, stars7d), leader: lead(list) };
  }).sort((a, b) => b.repos - a.repos || b.stars7d - a.stars7d).slice(0, 12);

  const lic = new Map<string, number>();
  for (const r of repos) {
    const k = r.license === undefined ? null : r.license === null ? "No license" : (r.license.spdx && r.license.spdx !== "NOASSERTION" ? r.license.spdx : "Other license");
    if (k) lic.set(k, (lic.get(k) ?? 0) + 1);
  }
  const licSorted = [...lic.entries()].sort((a, b) => b[1] - a[1]);
  const license = [...licSorted.slice(0, 5).map(([label, count]) => ({ label, count })), ...(licSorted.length > 5 ? [{ label: "Other", count: licSorted.slice(5).reduce((n, [, c]) => n + c, 0) }] : [])];

  const archiveDays = getArchiveDays();
  const allDays: DayRow[] = archiveDays.map((date) => {
    const s = getDaySummary(date);
    return { date, total: s.total, leader: s.leader ? { fullName: s.leader.fullName, gained: s.leader.gained, repo: s.leader.repo } : null, leaderShare: s.leaderShare };
  });
  const record = [...allDays].filter((d) => d.leader).sort((a, b) => b.leader!.gained - a.leader!.gained)[0] ?? null;
  const no1 = new Map<string, number>();
  for (const d of allDays) if (d.leader) no1.set(d.leader.fullName, (no1.get(d.leader.fullName) ?? 0) + 1);
  const byName = new Map(repos.map((r) => [r.fullName, r]));
  const mostNo1 = [...no1.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([fullName, days]) => ({ fullName, days, repo: byName.get(fullName) }));

  cached = {
    generatedAt: data.generatedAt,
    tracked: repos.length,
    stars24h,
    stars7d,
    totalStars: repos.reduce((n, r) => n + r.stars, 0),
    median7d,
    over: [500, 1000, 5000].map((threshold) => ({ threshold, count: repos.filter((r) => r.delta7d >= threshold).length })),
    young: { count: young.length, share7d: pct(young.reduce((n, r) => n + pos(r.delta7d), 0), stars7d) },
    youngTop25: top25.filter(isYoung).length,
    top10Share7d: pct(top10.reduce((n, r) => n + pos(r.delta7d), 0), stars7d),
    orgShare: pct(repos.filter((r) => r.ownerType === "Organization").length, repos.length),
    license,
    categories,
    languages,
    days: allDays.slice(0, 14),
    archive: { days: allDays.length, first: archiveDays[archiveDays.length - 1] ?? null, avgTop25: allDays.length ? Math.round(allDays.reduce((n, d) => n + d.total, 0) / allDays.length) : 0, record, mostNo1 },
  };
  return cached;
}

export const STATS_TITLE = "GitHub trending AI repo statistics";
export const n = (x: number) => x.toLocaleString("en-US");
const day = (iso: string) => iso.slice(0, 10);

/** One-line headline facts, shared by the page, its Markdown twin and the Dataset JSON-LD. */
export function statsFacts(s: SiteStats = getSiteStats()): { name: string; value: number; unit: string; text: string }[] {
  const asOf = day(s.generatedAt);
  const lastDay = s.days[0];
  const facts = [
    { name: "Tracked repositories", value: s.tracked, unit: "repositories", text: `OSS Radar tracks ${n(s.tracked)} fast-rising open-source AI and developer-tool GitHub repos (as of ${asOf}).` },
    { name: "Stars gained in the last 7 days by tracked repos", value: s.stars7d, unit: "stars", text: `Together they gained ${n(s.stars7d)} GitHub stars in the last 7 days.` },
    { name: "Median 7-day star gain", value: s.median7d, unit: "stars", text: `The median tracked repo gained ${n(s.median7d)} stars in 7 days.` },
    ...s.over.filter((o) => o.threshold >= 1000).map((o) => ({ name: `Repos gaining ${n(o.threshold)}+ stars in 7 days`, value: o.count, unit: "repositories", text: `${n(o.count)} repos gained ${n(o.threshold)} or more stars this week.` })),
    { name: "Share of 7-day stars going to the top 10", value: s.top10Share7d, unit: "percent", text: `The 10 fastest-rising repos took ${s.top10Share7d}% of all stars gained this week.` },
    { name: "Tracked repos created in the last 30 days", value: s.young.count, unit: "repositories", text: `${n(s.young.count)} tracked repos are less than 30 days old, and they earned ${s.young.share7d}% of this week's stars.` },
    { name: "Repos under 30 days old in today's top 25", value: s.youngTop25, unit: "repositories", text: `${s.youngTop25} of today's top 25 repos by 24-hour star gain were created in the last 30 days.` },
    { name: "Repos owned by organizations", value: s.orgShare, unit: "percent", text: `${s.orgShare}% of tracked repos belong to GitHub organizations; the rest to individual accounts.` },
  ];
  if (lastDay) facts.push({ name: `Stars gained by the daily top 25 on ${lastDay.date}`, value: lastDay.total, unit: "stars", text: `On ${lastDay.date} (the last completed UTC day), the day's top 25 repos gained ${n(lastDay.total)} stars combined${lastDay.leader ? `, led by ${lastDay.leader.fullName} with ${n(lastDay.leader.gained)}` : ""}.` });
  if (s.archive.days) facts.push({ name: "Average stars gained by the daily top 25", value: s.archive.avgTop25, unit: "stars", text: `Across ${n(s.archive.days)} archived days since ${s.archive.first}, the daily top 25 gained ${n(s.archive.avgTop25)} stars on an average day.` });
  return facts;
}

/** schema.org Dataset for /stats: each headline number as a PropertyValue, so the figures are citable with their date and source. */
export function statsDatasetLd(siteUrl: string, s: SiteStats = getSiteStats()) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${siteUrl}/stats#dataset`,
    name: `OSS Radar ${STATS_TITLE}`,
    description: `Live statistics on the ${s.tracked} fastest-rising open-source AI and developer-tool GitHub repos tracked by OSS Radar: weekly star gains by category and language, how concentrated growth is, how many trending repos are brand new, license mix, and daily top-25 totals from the archive since ${s.archive.first ?? "launch"}. Computed from hourly and daily GitHub star snapshots; updated hourly.`,
    url: `${siteUrl}/stats`,
    isAccessibleForFree: true,
    license: "https://creativecommons.org/licenses/by/4.0/",
    creator: { "@id": `${siteUrl}/#organization` },
    publisher: { "@id": `${siteUrl}/#organization` },
    dateModified: s.generatedAt,
    ...(s.archive.first ? { temporalCoverage: `${s.archive.first}/${day(s.generatedAt)}` } : {}),
    isBasedOn: { "@id": `${siteUrl}/about#dataset` },
    measurementTechnique: "Diffs of hourly and daily GitHub stargazer counts for the tracked repos.",
    variableMeasured: statsFacts(s).map((f) => ({ "@type": "PropertyValue", name: f.name, value: f.value, unitText: f.unit })),
    distribution: [
      { "@type": "DataDownload", encodingFormat: "text/markdown", contentUrl: `${siteUrl}/stats.md`, name: "These statistics as Markdown" },
      { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${siteUrl}/api/v1/repos.csv`, name: "Every tracked repo (CSV)" },
    ],
  };
}
