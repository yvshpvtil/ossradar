import { getMonthTop, getMonthWindow, getMonthWindows, monthLabel } from "@/lib/monthly";
import { formatNumber } from "@/lib/format";
import { dayLabel, roundupCardAlt } from "@/lib/card-alt";
import { ogCard, OG_SIZE } from "@/lib/og";

const GENERIC_ALT = "OSS Radar monthly roundup: top GitHub repos by stars gained in one month";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  const m = getMonthWindows();
  return m.length ? m.map((x) => ({ month: x.month })) : [{ month: "none" }];
}

// Per-month alt text naming the month and its top three gainers (card URL: /monthly/{month}/opengraph-image/card).
export async function generateImageMetadata({ params }: { params: { month: string } }) {
  const { month } = await params;
  const w = getMonthWindow(month);
  return [{ id: "card", alt: w ? roundupCardAlt(monthLabel(month), getMonthTop(month, 3), !w.complete) : GENERIC_ALT, size: OG_SIZE, contentType }];
}

// A dated card naming the month's top gainers, so shared roundup links preview what's on the page.
export default async function Image({ params }: { params: Promise<{ month: string }>; id: Promise<string> }) {
  const { month } = await params;
  const w = getMonthWindow(month);
  const top = w ? getMonthTop(month, 3) : [];
  return ogCard({
    eyebrow: "Monthly roundup",
    title: w ? `Top GitHub repos of ${monthLabel(month)}${w.complete ? "" : " (so far)"}` : "Top GitHub repos of the month",
    subtitle: top.length ? top.map((e) => `${dayLabel(e)} +${formatNumber(e.gained)}`).join(" · ") : undefined,
    stat: top.length ? "Stars gained this month" : undefined,
  });
}
