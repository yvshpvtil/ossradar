import { getWeekTop, getWeekWindow, getWeekWindows, weekRange } from "@/lib/weekly";
import { formatDate, formatNumber } from "@/lib/format";
import { dayLabel, roundupCardAlt } from "@/lib/card-alt";
import { ogCard, OG_SIZE } from "@/lib/og";

const GENERIC_ALT = "OSS Radar weekly roundup: top GitHub repos by stars gained in one week";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  const w = getWeekWindows();
  return w.length ? w.map((x) => ({ week: x.week })) : [{ week: "none" }];
}

// Per-week alt text naming the week and its top three gainers (card URL: /weekly/{week}/opengraph-image/card).
export async function generateImageMetadata({ params }: { params: { week: string } }) {
  const { week } = await params;
  const w = getWeekWindow(week);
  return [{ id: "card", alt: w ? roundupCardAlt(`the week of ${formatDate(w.monday)}`, getWeekTop(week, 3), !w.complete) : GENERIC_ALT, size: OG_SIZE, contentType }];
}

// A dated card naming the week's top gainers, so shared roundup links preview what's on the page
// instead of the site-wide card.
export default async function Image({ params }: { params: Promise<{ week: string }>; id: Promise<string> }) {
  const { week } = await params;
  const w = getWeekWindow(week);
  const top = w ? getWeekTop(week, 3) : [];
  return ogCard({
    eyebrow: "Weekly roundup",
    title: w ? `Top GitHub repos, ${weekRange(w)}${w.complete ? "" : " (so far)"}` : "Top GitHub repos of the week",
    subtitle: top.length ? top.map((e) => `${dayLabel(e)} +${formatNumber(e.gained)}`).join(" · ") : undefined,
    stat: top.length ? "Stars gained this week" : undefined,
  });
}
