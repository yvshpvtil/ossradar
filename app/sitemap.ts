import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/categories";
import { getData } from "@/lib/data";
import { SITE } from "@/lib/site";
import { LANDINGS } from "@/lib/landing";
import { getLanguages } from "@/lib/languages";
import { getArchiveDays } from "@/lib/daily";
import { getMonthWindows } from "@/lib/monthly";
import { getWeekWindows } from "@/lib/weekly";
import { getYearWindows } from "@/lib/yearly";
import { getTopics } from "@/lib/topics";
import { alternativesPath, getAlternativesRepos } from "@/lib/alternatives";
import { STATIC_LASTMOD, alternativesLastmod, repoLastmod, sponsorLastmod } from "@/lib/lastmod";
import { isThinRepo } from "@/lib/thin";

/**
 * Image sitemap: every page that has its own Open Graph card lists it as <image:image>, so Google
 * Images (and crawlers that build link previews from sitemaps) find the 1200x630 cards: repo, hub,
 * daily, weekly/monthly/yearly roundup and alternatives cards are static files written by
 * scripts/cf-postbuild.mjs, index cards are prerendered by Next. Pages that reuse the site-wide card
 * (roundup indexes, text files) list none. URLs omit the ?hash cache-buster that og:image carries; both serve the same PNG.
 */
const card = (path: string) => [`${SITE.url}${path}/opengraph-image/card`];
const indexCard = (path: string) => [`${SITE.url}${path}/opengraph-image`];

export default function sitemap(): MetadataRoute.Sitemap {
  const data = getData();
  const lastModified = new Date(data.generatedAt);
  return [
    { url: SITE.url, lastModified, changeFrequency: "hourly", priority: 1, images: indexCard("") },
    { url: `${SITE.url}/new`, lastModified, changeFrequency: "hourly", priority: 0.9, images: indexCard("/new") },
    { url: `${SITE.url}/sponsor`, lastModified: sponsorLastmod(lastModified), changeFrequency: "monthly", priority: 0.5, images: indexCard("/sponsor") },
    { url: `${SITE.url}/daily`, lastModified, changeFrequency: "daily", priority: 0.7, images: indexCard("/daily") },
    ...getArchiveDays().map((d) => ({ url: `${SITE.url}/daily/${d}`, lastModified: new Date(`${d}T23:59:59Z`), changeFrequency: "yearly" as const, priority: 0.5, images: card(`/daily/${d}`) })),
    { url: `${SITE.url}/monthly`, lastModified, changeFrequency: "daily", priority: 0.6 },
    ...getMonthWindows().map((w) => ({ url: `${SITE.url}/monthly/${w.month}`, lastModified: w.complete ? new Date(`${w.to}T23:59:59Z`) : lastModified, changeFrequency: (w.complete ? "yearly" : "daily") as "yearly" | "daily", priority: 0.6, images: card(`/monthly/${w.month}`) })),
    { url: `${SITE.url}/yearly`, lastModified, changeFrequency: "daily", priority: 0.6 },
    ...getYearWindows().map((w) => ({ url: `${SITE.url}/yearly/${w.year}`, lastModified: w.complete ? new Date(`${w.to}T23:59:59Z`) : lastModified, changeFrequency: (w.complete ? "yearly" : "daily") as "yearly" | "daily", priority: 0.7, images: card(`/yearly/${w.year}`) })),
    { url: `${SITE.url}/weekly`, lastModified, changeFrequency: "daily", priority: 0.6 },
    ...getWeekWindows().map((w) => ({ url: `${SITE.url}/weekly/${w.week}`, lastModified: w.complete ? new Date(`${w.to}T23:59:59Z`) : lastModified, changeFrequency: (w.complete ? "yearly" : "daily") as "yearly" | "daily", priority: 0.6, images: card(`/weekly/${w.week}`) })),
    { url: `${SITE.url}/stats`, lastModified, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE.url}/hacker-news`, lastModified, changeFrequency: "daily", priority: 0.7, images: indexCard("/hacker-news") },
    { url: `${SITE.url}/alternatives`, lastModified, changeFrequency: "daily", priority: 0.6, images: indexCard("/alternatives") },
    { url: `${SITE.url}/topic`, lastModified, changeFrequency: "daily", priority: 0.6, images: indexCard("/topic") },
    { url: `${SITE.url}/category`, lastModified, changeFrequency: "daily", priority: 0.6, images: indexCard("/category") },
    { url: `${SITE.url}/language`, lastModified, changeFrequency: "daily", priority: 0.6, images: indexCard("/language") },
    { url: `${SITE.url}/compare`, lastModified, changeFrequency: "daily", priority: 0.5, images: indexCard("/compare") },
    { url: `${SITE.url}/submit`, lastModified: STATIC_LASTMOD.submit, changeFrequency: "monthly", priority: 0.4, images: indexCard("/submit") },
    { url: `${SITE.url}/developers`, lastModified: STATIC_LASTMOD.developers, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE.url}/badge`, lastModified: STATIC_LASTMOD.badge, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE.url}/about`, lastModified: STATIC_LASTMOD.about, changeFrequency: "monthly", priority: 0.4, images: indexCard("/about") },
    // Agent/chatbot discovery files: also advertised via <link rel="alternate"> and Dataset JSON-LD.
    // Only the canonical root copies are listed: the /.well-known/ twins send Link rel=canonical back
    // to these, and sitemaps should hold canonical URLs only (non-canonical entries show up as
    // "Alternate page with proper canonical tag" in Search Console). Agents probing /.well-known/ still get them.
    { url: `${SITE.url}/llms.txt`, lastModified, changeFrequency: "hourly", priority: 0.7 },
    { url: `${SITE.url}/llms-full.txt`, lastModified, changeFrequency: "hourly", priority: 0.6 },
    { url: `${SITE.url}/agents.md`, lastModified, changeFrequency: "hourly", priority: 0.6 },
    ...CATEGORIES.map((c) => ({
      url: `${SITE.url}/category/${c.slug}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.8,
      images: card(`/category/${c.slug}`),
    })),
    ...getLanguages().map((l) => ({
      url: `${SITE.url}/language/${l.slug}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.7,
      images: card(`/language/${l.slug}`),
    })),
    ...getTopics().map((t) => ({
      url: `${SITE.url}/topic/${encodeURIComponent(t.slug)}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.6,
      images: card(`/topic/${encodeURIComponent(t.slug)}`),
    })),
    ...LANDINGS.map((l) => ({
      url: `${SITE.url}/trending/${l.slug}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.8,
      images: card(`/trending/${l.slug}`),
    })),
    ...data.repos.filter((r) => !isThinRepo(r)).map((r) => ({
      url: `${SITE.url}/repo/${r.owner}/${r.name}`,
      lastModified: repoLastmod(r, lastModified),
      changeFrequency: "daily" as const,
      priority: 0.6,
      images: card(`/repo/${r.owner}/${r.name}`),
    })),
    ...getAlternativesRepos().map((r) => ({
      url: `${SITE.url}${alternativesPath(r)}`,
      lastModified: alternativesLastmod(r, lastModified),
      changeFrequency: "weekly" as const,
      priority: 0.5,
      images: card(alternativesPath(r)),
    })),
  ];
}
