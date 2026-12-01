import { getArchiveDays } from "./daily";
import { getMonthTop, getMonthWindows, getPeriodTop, periodSummary, type MonthEntry, type PeriodWindow } from "./monthly";

/**
 * Year roundups (/yearly/{YYYY}): which tracked repos gained the most GitHub stars over a calendar
 * year, from the same daily snapshots as /daily, /weekly and /monthly. Targets "top / most starred
 * GitHub repos of 2026" searches and year-in-review chatbot questions with one dated, citable page.
 * Tracking began on Oct 13, 2026, so 2026 covers Oct 14 onward; the page says so plainly.
 */

export type YearWindow = PeriodWindow & { year: string; complete: boolean; months: string[] };

const prevDay = (d: string) => new Date(Date.parse(d + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10);

/** Each calendar year with at least one archived day, newest first. A year in progress is "so far". */
export function getYearWindows(): YearWindow[] {
  const byYear = new Map<string, string[]>();
  for (const d of getArchiveDays()) byYear.set(d.slice(0, 4), [...(byYear.get(d.slice(0, 4)) ?? []), d]);
  return [...byYear.entries()].map(([year, ds]) => {
    const days = [...ds].sort();
    const to = days[days.length - 1];
    const months = getMonthWindows().filter((m) => m.month.startsWith(year)).map((m) => m.month).sort();
    return { year, from: days[0], to, baseline: prevDay(days[0]), complete: to === `${year}-12-31`, days, months };
  }).sort((a, b) => (a.year < b.year ? 1 : -1));
}

export const getYearWindow = (year: string) => getYearWindows().find((w) => w.year === year);

/** Top repos by stars gained over the archived part of a year. `newThisMonth` here means created on GitHub inside the window. */
export function getYearTop(year: string, limit = 50): MonthEntry[] {
  const w = getYearWindow(year);
  return w ? getPeriodTop(`y:${year}`, w, limit) : [];
}

export const yearSummary = (year: string) => periodSummary(getYearTop(year, 50), getYearTop(year, 1000));

/** Repos that made the daily top 25 on the most days in the year (staying power rather than one spike). */
export const yearMostConsistent = (year: string, limit = 10) =>
  getYearTop(year, 1000).filter((e) => e.daysInTop > 0).sort((a, b) => b.daysInTop - a.daysInTop || b.gained - a.gained).slice(0, limit);

/** Each month of the year with its top 3 (newest first). */
export const yearMonths = (year: string) => (getYearWindow(year)?.months ?? []).slice().reverse().map((m) => ({ month: m, top: getMonthTop(m, 3), complete: getMonthWindows().find((x) => x.month === m)!.complete }));
