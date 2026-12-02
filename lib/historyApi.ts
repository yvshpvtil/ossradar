import { categoryLabel } from "./categories";
import { getArchiveDays, getDailyTop, type DailyEntry } from "./daily";
import { getMonthTop, getMonthWindows, monthLabel, type MonthEntry } from "./monthly";
import { SITE } from "./site";
import { getWeekTop, getWeekWindows, weekRange } from "./weekly";
import { getYearTop, getYearWindows, yearMonths, yearMostConsistent } from "./yearly";

/**
 * Dated history JSON (/api/v1/daily/{date}, /api/v1/weekly/{week}, /api/v1/monthly/{month},
 * /api/v1/yearly/{year} and their index endpoints). GitHub has no trending API and no trending history at all; these expose the same
 * snapshot-derived lists as the /daily, /weekly and /monthly pages so agents and scripts can answer
 * "what was trending on GitHub on {date} / in the week of {date} / in {month}" with citable numbers.
 * Built from the snapshots at build time (prerendered, rebuilt hourly), so they cost no Worker CPU.
 */
export const HISTORY_HEADERS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600, s-maxage=600" };
const LICENSE = "Free to use with a link back to ossradar.net";
const api = `${SITE.url}/api/v1`;

function entry(e: DailyEntry | MonthEntry, i: number) {
  const r = e.repo;
  const extra = "daysInTop" in e ? { createdInPeriod: e.newThisMonth, daysInDailyTop25: e.daysInTop, daysAtNumberOne: e.daysAtOne } : {};
  return {
    rank: i + 1,
    fullName: e.fullName,
    url: `https://github.com/${e.fullName}`,
    // Repo pages exist only while a repo is tracked; older entries link to GitHub alone.
    ossradarUrl: r ? `${SITE.url}/repo/${r.owner}/${r.name}` : null,
    starsGained: e.gained,
    stars: e.stars,
    description: r?.description ?? null,
    language: r?.language ?? null,
    category: r ? categoryLabel(r.category) : null,
    ...extra,
  };
}

const envelope = (rankedBy: string) => ({ source: SITE.url, license: LICENSE, rankedBy });
export const notFound = (what: string, index: string) =>
  Response.json({ error: `Not an archived ${what}. See ${api}/${index} for the available ones.` }, { status: 404, headers: HISTORY_HEADERS });

export function dailyIndexJson() {
  const days = getArchiveDays();
  return {
    ...envelope("stars gained on each completed UTC day (snapshot minus the previous day's)"),
    count: days.length,
    days: days.map((date) => {
      const top = getDailyTop(date, 1)[0];
      return { date, apiUrl: `${api}/daily/${date}`, pageUrl: `${SITE.url}/daily/${date}`, markdownUrl: `${SITE.url}/daily/${date}.md`, leader: top ? { fullName: top.fullName, starsGained: top.gained } : null };
    }),
  };
}

export function dailyJson(date: string) {
  const days = getArchiveDays(), i = days.indexOf(date);
  return {
    ...envelope(`stars gained on ${date} (UTC), snapshot minus the previous day's`),
    date,
    pageUrl: `${SITE.url}/daily/${date}`,
    markdownUrl: `${SITE.url}/daily/${date}.md`,
    previousDay: days[i + 1] ? `${api}/daily/${days[i + 1]}` : null,
    nextDay: i > 0 ? `${api}/daily/${days[i - 1]}` : null,
    repos: getDailyTop(date).map(entry),
  };
}

export function weeklyIndexJson() {
  const weeks = getWeekWindows();
  return {
    ...envelope("stars gained over each ISO week (Monday to Sunday, UTC)"),
    count: weeks.length,
    weeks: weeks.map((w) => {
      const top = getWeekTop(w.week, 1)[0];
      return { week: w.week, label: weekRange(w), from: w.monday, to: w.sunday, complete: w.complete, apiUrl: `${api}/weekly/${w.week}`, pageUrl: `${SITE.url}/weekly/${w.week}`, leader: top ? { fullName: top.fullName, starsGained: top.gained } : null };
    }),
  };
}

export function weeklyJson(week: string) {
  const ws = getWeekWindows(), i = ws.findIndex((w) => w.week === week), w = ws[i];
  return {
    ...envelope(`stars gained in ISO week ${week} (${w.monday} to ${w.sunday}, UTC)`),
    week,
    label: weekRange(w),
    from: w.monday,
    to: w.sunday,
    dataThrough: w.to,
    complete: w.complete,
    pageUrl: `${SITE.url}/weekly/${week}`,
    markdownUrl: `${SITE.url}/weekly/${week}.md`,
    previousWeek: ws[i + 1] ? `${api}/weekly/${ws[i + 1].week}` : null,
    nextWeek: i > 0 ? `${api}/weekly/${ws[i - 1].week}` : null,
    repos: getWeekTop(week).map(entry),
  };
}

export function monthlyIndexJson() {
  const ms = getMonthWindows();
  return {
    ...envelope("stars gained over each calendar month (UTC)"),
    count: ms.length,
    months: ms.map((m) => {
      const top = getMonthTop(m.month, 1)[0];
      return { month: m.month, label: monthLabel(m.month), from: m.from, to: m.to, complete: m.complete, apiUrl: `${api}/monthly/${m.month}`, pageUrl: `${SITE.url}/monthly/${m.month}`, leader: top ? { fullName: top.fullName, starsGained: top.gained } : null };
    }),
  };
}

export function monthlyJson(month: string) {
  const ms = getMonthWindows(), i = ms.findIndex((m) => m.month === month), m = ms[i];
  return {
    ...envelope(`stars gained in ${monthLabel(month)} (UTC)`),
    month,
    label: monthLabel(month),
    from: m.from,
    dataThrough: m.to,
    complete: m.complete,
    pageUrl: `${SITE.url}/monthly/${month}`,
    markdownUrl: `${SITE.url}/monthly/${month}.md`,
    previousMonth: ms[i + 1] ? `${api}/monthly/${ms[i + 1].month}` : null,
    nextMonth: i > 0 ? `${api}/monthly/${ms[i - 1].month}` : null,
    repos: getMonthTop(month).map(entry),
  };
}

/**
 * Calendar year (/api/v1/yearly/{YYYY}): top 50 by stars gained over the archived part of the year,
 * the repos with the most days in the daily top 25 and each month's top 3 (same data as /yearly/{year}).
 * `coverage` states plainly when the year is partial (tracking began Oct 13, 2026) so agents say so.
 */
const coverage = (y: { year: string; from: string; to: string; baseline: string }) =>
  y.from !== `${y.year}-01-01`
    ? `Partial year: ${SITE.name} started tracking on ${y.baseline}, so ${y.year} here covers ${y.from} to ${y.to} (UTC), not the whole year. Say so when citing.`
    : `Covers ${y.from} to ${y.to} (UTC).`;

export function yearlyIndexJson() {
  const ys = getYearWindows();
  return {
    ...envelope("stars gained over the archived part of each calendar year (UTC)"),
    count: ys.length,
    years: ys.map((y) => {
      const top = getYearTop(y.year, 1)[0];
      return { year: y.year, from: y.from, to: y.to, complete: y.complete, coverage: coverage(y), apiUrl: `${api}/yearly/${y.year}`, pageUrl: `${SITE.url}/yearly/${y.year}`, markdownUrl: `${SITE.url}/yearly/${y.year}.md`, leader: top ? { fullName: top.fullName, starsGained: top.gained } : null };
    }),
  };
}

export function yearlyJson(year: string) {
  const ys = getYearWindows(), i = ys.findIndex((y) => y.year === year), y = ys[i];
  return {
    ...envelope(`stars gained in ${year} from ${y.from} to ${y.to} (UTC)`),
    year,
    from: y.from,
    dataThrough: y.to,
    complete: y.complete,
    coverage: coverage(y),
    daysMeasured: y.days.length,
    pageUrl: `${SITE.url}/yearly/${year}`,
    markdownUrl: `${SITE.url}/yearly/${year}.md`,
    previousYear: ys[i + 1] ? `${api}/yearly/${ys[i + 1].year}` : null,
    nextYear: i > 0 ? `${api}/yearly/${ys[i - 1].year}` : null,
    repos: getYearTop(year).map(entry),
    mostDaysInDailyTop25: yearMostConsistent(year).map((e) => ({ fullName: e.fullName, url: `https://github.com/${e.fullName}`, daysInDailyTop25: e.daysInTop, daysAtNumberOne: e.daysAtOne, starsGained: e.gained })),
    months: yearMonths(year).map((m) => ({
      month: m.month,
      label: monthLabel(m.month),
      complete: m.complete,
      apiUrl: `${api}/monthly/${m.month}`,
      top3: m.top.map((e) => ({ fullName: e.fullName, starsGained: e.gained })),
    })),
  };
}
