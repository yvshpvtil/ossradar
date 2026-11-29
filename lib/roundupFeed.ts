import { altLabel } from "@/lib/alternatives";
import { formatNumber } from "@/lib/format";
import type { MonthEntry } from "@/lib/monthly";
import { esc } from "@/lib/rss";
import { repoPath } from "@/lib/seo";
import { SITE } from "@/lib/site";

/**
 * RSS 2.0 feeds for the weekly and monthly roundups (/weekly/rss.xml, /monthly/rss.xml): one item per
 * completed period linking to its permanent /weekly/{YYYY-Www} or /monthly/{YYYY-MM} page, with that
 * period's top 10. Only finished periods are published (a week/month "so far" changes every day), so an
 * item never changes once it appears; readers get one quiet entry a week or a month.
 */
export type RoundupItem = { path: string; title: string; intro: string; linkText: string; published: Date; top: MonthEntry[] };

const name = (e: MonthEntry) => (e.repo ? altLabel(e.repo) : e.fullName);

export function roundupFeed(opts: { title: string; selfPath: string; linkPath: string; description: string; ttl: number; items: RoundupItem[] }): Response {
  const items = opts.items
    .filter((it) => it.top.length > 0)
    .map((it) => {
      const link = `${SITE.url}${it.path}`;
      const list = it.top
        .map((e) => {
          const href = e.repo ? `${SITE.url}${repoPath(e.repo)}` : `https://github.com/${e.fullName}`;
          const tag = e.newThisMonth ? " (new)" : "";
          return `<li><a href="${esc(href)}">${esc(name(e))}</a>: +${formatNumber(e.gained)} stars${tag}</li>`;
        })
        .join("");
      const html = `<p>${esc(it.intro)}</p><ol>${list}</ol><p><a href="${link}">${esc(it.linkText)}</a></p>`;
      return `    <item>
      <title>${esc(`${it.title}: ${name(it.top[0])} leads with +${formatNumber(it.top[0].gained)} stars`)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${it.published.toUTCString()}</pubDate>
      <description>${esc(html)}</description>
    </item>`;
    })
    .join("\n");
  const last = opts.items[0]?.published.toUTCString() ?? new Date().toUTCString();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(opts.title)}</title>
    <link>${SITE.url}${opts.linkPath}</link>
    <atom:link href="${SITE.url}${opts.selfPath}" rel="self" type="application/rss+xml" />
    <description>${esc(opts.description)}</description>
    <language>en</language>
    <ttl>${opts.ttl}</ttl>
    <lastBuildDate>${last}</lastBuildDate>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
