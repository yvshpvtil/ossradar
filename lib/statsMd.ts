import { SITE } from "./site";
import { getRepos } from "./data";
import { getSiteStats, n, statsFacts, STATS_TITLE } from "./stats";

/** /stats.md: the statistics page as Markdown for chatbots and agents (same numbers as /stats). */
export function statsMarkdown(): string {
  const s = getSiteStats();
  const u = (p: string | null) => (p ? `${SITE.url}${p}` : "");
  const link = (label: string, p: string | null) => (p ? `[${label}](${u(p)})` : label);
  // Only tracked repos have a live page; archive leaders that dropped out are plain text.
  const tracked = new Set(getRepos().map((r) => r.fullName));
  const repo = (full: string) => (tracked.has(full) ? `[${full}](${SITE.url}/repo/${full})` : full);
  const lines = [
    `# ${STATS_TITLE}`,
    "",
    `> Live numbers on the fastest-rising open-source AI and developer-tool repos on GitHub, from ${SITE.name}'s hourly star snapshots. Data as of ${s.generatedAt.replace(/\.\d+Z$/, "Z")}. HTML version: ${SITE.url}/stats`,
    "",
    "## Key numbers",
    "",
    ...statsFacts(s).map((f) => `- ${f.text}`),
    "",
    "## Weekly stars by category",
    "",
    "| Category | Repos | Stars gained (7d) | Share | Fastest-rising |",
    "|---|---:|---:|---:|---|",
    ...s.categories.map((c) => `| ${link(c.label, c.href)} | ${c.repos} | ${n(c.stars7d)} | ${c.share}% | ${c.leader ? repo(c.leader.fullName) : ""} |`),
    "",
    "## Languages",
    "",
    "| Language | Repos | Stars gained (7d) | Share | Fastest-rising |",
    "|---|---:|---:|---:|---|",
    ...s.languages.map((c) => `| ${link(c.label, c.href)} | ${c.repos} | ${n(c.stars7d)} | ${c.share}% | ${c.leader ? repo(c.leader.fullName) : ""} |`),
    "",
    "## Daily top 25, last 14 days",
    "",
    "| Day (UTC) | Top 25 stars gained | #1 repo | #1 gain | #1 share |",
    "|---|---:|---|---:|---:|",
    ...s.days.map((d) => `| [${d.date}](${SITE.url}/daily/${d.date}) | ${n(d.total)} | ${d.leader ? repo(d.leader.fullName) : ""} | ${d.leader ? n(d.leader.gained) : ""} | ${d.leaderShare}% |`),
    "",
    "## Archive records",
    "",
    `- Archived days: ${n(s.archive.days)}${s.archive.first ? ` (since ${s.archive.first})` : ""}; average daily top-25 total: ${n(s.archive.avgTop25)} stars.`,
    ...(s.archive.record?.leader ? [`- Biggest single-day gain by a daily #1: ${repo(s.archive.record.leader.fullName)} with ${n(s.archive.record.leader.gained)} stars on [${s.archive.record.date}](${SITE.url}/daily/${s.archive.record.date}).`] : []),
    ...(s.archive.mostNo1.length ? [`- Most days at #1: ${s.archive.mostNo1.map((m) => `${repo(m.fullName)} (${m.days})`).join(", ")}.`] : []),
    "",
    "## Licenses",
    "",
    ...s.license.map((l) => `- ${l.label}: ${l.count} repos (${Math.round((l.count / s.tracked) * 1000) / 10}%)`),
    "",
    "## Method and citing",
    "",
    `Star gains are differences between hourly and daily GitHub stargazer counts for the tracked repos (only fast-rising AI and developer-tool repos are tracked, so these are not all-of-GitHub figures). Repos first seen less than a week ago can have estimated gains. Methodology: ${SITE.url}/about. Every tracked repo as CSV: ${SITE.url}/api/v1/repos.csv.`,
    "",
    `Cite as: ${SITE.name}, "${STATS_TITLE}", ${SITE.url}/stats (data as of ${s.generatedAt.slice(0, 10)}).`,
    "",
  ];
  return lines.join("\n");
}
