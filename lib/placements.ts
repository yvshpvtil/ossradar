import { formatDate } from "./format";
import { getMonthTop, getMonthWindows, monthLabel } from "./monthly";
import { getWeekTop, getWeekWindows } from "./weekly";
import { getYearTop, getYearWindows } from "./yearly";

/**
 * Where a repo placed in the dated roundups (/weekly/{week} and /monthly/{month} top 25,
 * /yearly/{year} top 50). Repo pages and their Markdown twins list these so each repo links to the
 * permanent roundup pages that feature it (those pages otherwise get inbound links only from their
 * indexes and footers), and agents citing a repo get "#3 in the week of Nov 23" style facts.
 * Built once per process from the same cached period tops the roundup pages use.
 */
export type Placement = { kind: "week" | "month" | "year"; key: string; label: string; href: string; rank: number; gained: number; complete: boolean };

let byRepo: Map<string, Placement[]> | null = null;

function build(): Map<string, Placement[]> {
  const map = new Map<string, Placement[]>();
  const add = (fullName: string, p: Placement) => map.set(fullName, [...(map.get(fullName) ?? []), p]);
  for (const y of getYearWindows())
    getYearTop(y.year, 50).forEach((e, i) => add(e.fullName, { kind: "year", key: y.year, label: y.complete ? y.year : `${y.year} (so far)`, href: `/yearly/${y.year}`, rank: i + 1, gained: e.gained, complete: y.complete }));
  for (const m of getMonthWindows())
    getMonthTop(m.month, 25).forEach((e, i) => add(e.fullName, { kind: "month", key: m.month, label: m.complete ? monthLabel(m.month) : `${monthLabel(m.month)} (so far)`, href: `/monthly/${m.month}`, rank: i + 1, gained: e.gained, complete: m.complete }));
  for (const w of getWeekWindows())
    getWeekTop(w.week, 25).forEach((e, i) => add(e.fullName, { kind: "week", key: w.week, label: `the week of ${formatDate(w.monday)}${w.complete ? "" : " (so far)"}`, href: `/weekly/${w.week}`, rank: i + 1, gained: e.gained, complete: w.complete }));
  return map;
}

/** A repo's roundup placements, newest period first within each kind: years, then months, then weeks. */
export function getPlacements(fullName: string): Placement[] {
  if (!byRepo) byRepo = build();
  const order = { year: 0, month: 1, week: 2 } as const;
  return [...(byRepo.get(fullName) ?? [])].sort((a, b) => order[a.kind] - order[b.kind] || (a.key < b.key ? 1 : -1));
}

/** Placements trimmed for display: every year and month, plus the latest `weeks` weeks. */
export function shownPlacements(fullName: string, weeks = 3): Placement[] {
  const all = getPlacements(fullName);
  return [...all.filter((p) => p.kind !== "week"), ...all.filter((p) => p.kind === "week").slice(0, weeks)];
}


/**
 * Completed placements as plain award strings for schema.org `award` on the repo's JSON-LD
 * ("#1 of 25 top GitHub repos by stars gained in November 2026 (OSS Radar monthly roundup, +41,200 stars)").
 * Partial periods are left out because their ranks still move; weeks are capped at the latest 8.
 */
export function placementAwards(all: Placement[], weeks = 8): string[] {
  const done = all.filter((p) => p.complete);
  const pick = [...done.filter((p) => p.kind !== "week"), ...done.filter((p) => p.kind === "week").slice(0, weeks)];
  const what = { year: "yearly", month: "monthly", week: "weekly" } as const;
  return pick.map(
    (p) =>
      `#${p.rank} of ${p.kind === "year" ? 50 : 25} top GitHub repos by stars gained in ${p.label} (OSS Radar ${what[p.kind]} roundup, +${p.gained.toLocaleString("en-US")} stars)`,
  );
}
