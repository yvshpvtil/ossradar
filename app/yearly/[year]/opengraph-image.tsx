import { getYearTop, getYearWindow, getYearWindows } from "@/lib/yearly";
import { formatDate, formatNumber } from "@/lib/format";
import { dayLabel, roundupCardAlt } from "@/lib/card-alt";
import { ogCard, OG_SIZE } from "@/lib/og";

const GENERIC_ALT = "OSS Radar year roundup: top GitHub repos by stars gained in one year";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  const y = getYearWindows();
  return y.length ? y.map((x) => ({ year: x.year })) : [{ year: "none" }];
}

// Per-year alt text naming the year and its top three gainers (card URL: /yearly/{year}/opengraph-image/card).
export async function generateImageMetadata({ params }: { params: { year: string } }) {
  const { year } = await params;
  const w = getYearWindow(year);
  return [{ id: "card", alt: w ? roundupCardAlt(year, getYearTop(year, 3), !w.complete) : GENERIC_ALT, size: OG_SIZE, contentType }];
}

// A card naming the year's top gainers; the stat line states the tracked span (2026 starts Oct 14).
export default async function Image({ params }: { params: Promise<{ year: string }>; id: Promise<string> }) {
  const { year } = await params;
  const w = getYearWindow(year);
  const top = w ? getYearTop(year, 3) : [];
  return ogCard({
    eyebrow: "Year roundup",
    title: w ? `Top GitHub repos of ${year}${w.complete ? "" : " (so far)"}` : "Top GitHub repos of the year",
    subtitle: top.length ? top.map((e) => `${dayLabel(e)} +${formatNumber(e.gained)}`).join(" · ") : undefined,
    stat: w && top.length ? `Stars gained ${formatDate(w.from)} – ${formatDate(w.to)}` : undefined,
  });
}
