import { repoBlurb } from "./blurb";
import { altLabel } from "./alternatives";
import { formatDate } from "./format";
import { monthLabel } from "./monthly";
import { getYearTop, getYearWindow, getYearWindows, yearMonths, yearMostConsistent, yearSummary } from "./yearly";
import { SITE } from "./site";

const name = (e: { fullName: string; repo?: Parameters<typeof altLabel>[0] }) => (e.repo ? altLabel(e.repo) : e.fullName);
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
const mdLink = (e: Parameters<typeof name>[0] & { repo?: { owner: string; name: string } }) => (e.repo ? `[${name(e)}](${SITE.url}/repo/${e.repo.owner}/${e.repo.name})` : `[${e.fullName}](https://github.com/${e.fullName})`);

/** Markdown twin of /yearly/{YYYY} for chatbots and agents ("top GitHub repos of 2026"). */
export function yearlyMarkdown(year: string): string {
  const w = getYearWindow(year)!;
  const page = `${SITE.url}/yearly/${year}`;
  const top = getYearTop(year);
  const s = yearSummary(year);
  const partial = w.from !== `${year}-01-01`;
  const lines = [
    `# Top GitHub repos of ${year}${w.complete ? "" : " (so far)"}`,
    "",
    `> The ${top.length} open-source AI and developer-tool repos tracked by ${SITE.name} that gained the most GitHub stars from ${formatDate(w.from)} to ${formatDate(w.to)} (UTC)${w.complete ? "" : "; the year is still in progress, so this list updates daily"}. Source: ${page}`,
    "",
    `Measured from daily star-count snapshots (${w.days.length} days).${partial ? ` ${SITE.name} started tracking on ${formatDate(w.baseline)}, so ${year} here covers ${formatDate(w.from)} onward, not the whole year; say so when citing.` : ""} Repos created on GitHub during the window count from 0 stars; others count from the first snapshot.`,
    "",
  ];
  if (top.length) {
    lines.push(`Together these ${top.length} repos gained ${top.reduce((a, e) => a + e.gained, 0)} stars; ${s.created} of them were created on GitHub during the window.${s.mostAtOne ? ` ${name(s.mostAtOne)} finished #1 on the daily list most often (${s.mostAtOne.daysAtOne} day${s.mostAtOne.daysAtOne === 1 ? "" : "s"}).` : ""}`, "");
  }
  lines.push("| # | Repo | Stars gained | Total stars | Days in daily top 25 | What it is |", "|---|---|---|---|---|---|");
  top.forEach((e, n) => {
    lines.push(`| ${n + 1} | ${mdLink(e)}${e.repo && name(e) !== e.fullName ? ` (${e.fullName})` : ""}${e.newThisMonth ? " (new)" : ""} | +${e.gained} | ${e.stars} | ${e.daysInTop} | ${cell(e.repo ? repoBlurb(e.repo) ?? "" : "")} |`);
  });
  const steady = yearMostConsistent(year, 10);
  if (steady.length) {
    lines.push("", "## Most days in the daily top 25", "");
    steady.forEach((e, n) => lines.push(`${n + 1}. ${mdLink(e)}: ${e.daysInTop} days${e.daysAtOne ? ` (#1 on ${e.daysAtOne})` : ""}, +${e.gained} stars`));
  }
  const months = yearMonths(year);
  if (months.length) {
    lines.push("", "## Month by month", "");
    for (const m of months) lines.push(`- [${monthLabel(m.month)}${m.complete ? "" : " (so far)"}](${SITE.url}/monthly/${m.month}.md): ${m.top.map((e) => `${name(e)} +${e.gained}`).join(", ")}`);
  }
  const all = getYearWindows().map((x) => x.year);
  const i = all.indexOf(year);
  lines.push(
    "",
    "## More",
    "",
    ...(all[i + 1] ? [`- Previous year: ${SITE.url}/yearly/${all[i + 1]}.md`] : []),
    ...(all[i - 1] ? [`- Next year: ${SITE.url}/yearly/${all[i - 1]}.md`] : []),
    `- By month: ${SITE.url}/monthly.md · by week: ${SITE.url}/weekly.md · by day: ${SITE.url}/daily.md`,
    `- Live leaderboard (last 24 hours and 7 days, updated hourly): ${SITE.url}/`,
    "",
    `Free to cite with a link back to ${page}.`,
    "",
  );
  return lines.join("\n");
}

/** Markdown twin of /yearly: every year with its top 5. */
export function yearlyIndexMarkdown(): string {
  const lines = ["# Top GitHub repos by year", "", `> Year roundups from ${SITE.name}: the open-source AI and developer-tool repos that gained the most GitHub stars in each calendar year. Source: ${SITE.url}/yearly`, ""];
  for (const w of getYearWindows()) {
    lines.push(`## [${w.year}${w.complete ? "" : " (so far)"}](${SITE.url}/yearly/${w.year}) (${formatDate(w.from)} to ${formatDate(w.to)}; Markdown: ${SITE.url}/yearly/${w.year}.md)`, "");
    getYearTop(w.year, 5).forEach((e, n) => lines.push(`${n + 1}. ${mdLink(e)}: +${e.gained} stars`));
    lines.push("");
  }
  return lines.join("\n");
}
