import { formatDate } from "@/lib/format";
import { roundupFeed } from "@/lib/roundupFeed";
import { SITE } from "@/lib/site";
import { getWeekTop, getWeekWindows, weekRange } from "@/lib/weekly";

const MAX_WEEKS = 26;
const DAY = 86_400_000;

/** Weekly roundup feed: one item per completed ISO week (published the Monday after, 00:00 UTC). Advertised on /weekly pages. */
export function GET() {
  const weeks = getWeekWindows().filter((w) => w.complete).slice(0, MAX_WEEKS);
  return roundupFeed({
    title: `${SITE.name}: top GitHub repos of the week`,
    selfPath: "/weekly/rss.xml",
    linkPath: "/weekly",
    description: `One entry per week (Monday to Sunday, UTC): the 10 open-source AI and developer-tool repos that gained the most GitHub stars that week, from ${SITE.name}'s weekly roundups.`,
    ttl: 720,
    items: weeks.map((w) => ({
      path: `/weekly/${w.week}`,
      title: `Top GitHub repos of ${weekRange(w)}`,
      intro: `The ${Math.min(10, getWeekTop(w.week, 10).length)} open-source repos that gained the most GitHub stars in the week of ${formatDate(w.monday)} (${w.week}), measured from ${SITE.name}'s daily snapshots. "New" means the repo was created that week.`,
      linkText: `Full top 25 for the week of ${formatDate(w.monday)}`,
      published: new Date(Date.parse(w.sunday + "T00:00:00Z") + DAY),
      top: getWeekTop(w.week, 10),
    })),
  });
}
