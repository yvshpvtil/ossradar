import { getMonthTop, getMonthWindows, monthLabel } from "@/lib/monthly";
import { roundupFeed } from "@/lib/roundupFeed";
import { SITE } from "@/lib/site";

const MAX_MONTHS = 24;
const DAY = 86_400_000;

/** Monthly roundup feed: one item per completed calendar month (published the 1st of the next month, 00:00 UTC). Advertised on /monthly pages. */
export function GET() {
  const months = getMonthWindows().filter((m) => m.complete).slice(0, MAX_MONTHS);
  return roundupFeed({
    title: `${SITE.name}: top GitHub repos of the month`,
    selfPath: "/monthly/rss.xml",
    linkPath: "/monthly",
    description: `One entry per calendar month (UTC): the 10 open-source AI and developer-tool repos that gained the most GitHub stars that month, from ${SITE.name}'s monthly roundups.`,
    ttl: 1440,
    items: months.map((m) => ({
      path: `/monthly/${m.month}`,
      title: `Top GitHub repos of ${monthLabel(m.month)}`,
      intro: `The ${Math.min(10, getMonthTop(m.month, 10).length)} open-source repos that gained the most GitHub stars in ${monthLabel(m.month)}, measured from ${SITE.name}'s daily snapshots. "New" means the repo was created that month.`,
      linkText: `Full top 25 for ${monthLabel(m.month)}`,
      published: new Date(Date.parse(m.to + "T00:00:00Z") + DAY),
      top: getMonthTop(m.month, 10),
    })),
  });
}
