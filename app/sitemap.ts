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

export default function sitemap(): MetadataRoute.Sitemap {
  const data = getData();
  const lastModified = new Date(data.generatedAt);
  return [
    { url: SITE.url, lastModified, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE.url}/new`, lastModified, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE.url}/sponsor`, lastModified: sponsorLastmod(lastModified), changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE.url}/daily`, lastModified, changeFrequency: "daily", priority: 0.7 },
    ...getArchiveDays().map((d) => ({ url: `${SITE.url}/daily/${d}`, lastModified: new Date(`${d}T23:59:59Z`), changeFrequency: "yearly" as const, priority: 0.5 })),
    { url: `${SITE.url}/monthly`, lastModified, changeFrequency: "daily", priority: 0.6 },
    ...getMonthWindows().map((w) => ({ url: `${SITE.url}/monthly/${w.month}`, lastModified: w.complete ? new Date(`${w.to}T23:59:59Z`) : lastModified, changeFrequency: (w.complete ? "yearly" : "daily") as "yearly" | "daily", priority: 0.6 })),
    { url: `${SITE.url}/yearly`, lastModified, changeFrequency: "daily", priority: 0.6 },
    ...getYearWindows().map((w) => ({ url: `${SITE.url}/yearly/${w.year}`, lastModified: w.complete ? new Date(`${w.to}T23:59:59Z`) : lastModified, changeFrequency: (w.complete ? "yearly" : "daily") as "yearly" | "daily", priority: 0.7 })),
    { url: `${SITE.url}/weekly`, lastModified, changeFrequency: "daily", priority: 0.6 },
    ...getWeekWindows().map((w) => ({ url: `${SITE.url}/weekly/${w.week}`, lastModified: w.complete ? new Date(`${w.to}T23:59:59Z`) : lastModified, changeFrequency: (w.complete ? "yearly" : "daily") as "yearly" | "daily", priority: 0.6 })),
    { url: `${SITE.url}/hacker-news`, lastModified, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE.url}/alternatives`, lastModified, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE.url}/topic`, lastModified, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE.url}/category`, lastModified, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE.url}/language`, lastModified, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE.url}/compare`, lastModified, changeFrequency: "daily", priority: 0.5 },
    { url: `${SITE.url}/submit`, lastModified: STATIC_LASTMOD.submit, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE.url}/developers`, lastModified: STATIC_LASTMOD.developers, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE.url}/badge`, lastModified: STATIC_LASTMOD.badge, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE.url}/about`, lastModified: STATIC_LASTMOD.about, changeFrequency: "monthly", priority: 0.4 },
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
    })),
    ...getLanguages().map((l) => ({
      url: `${SITE.url}/language/${l.slug}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...getTopics().map((t) => ({
      url: `${SITE.url}/topic/${encodeURIComponent(t.slug)}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...LANDINGS.map((l) => ({
      url: `${SITE.url}/trending/${l.slug}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...data.repos.filter((r) => !isThinRepo(r)).map((r) => ({
      url: `${SITE.url}/repo/${r.owner}/${r.name}`,
      lastModified: repoLastmod(r, lastModified),
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...getAlternativesRepos().map((r) => ({
      url: `${SITE.url}${alternativesPath(r)}`,
      lastModified: alternativesLastmod(r, lastModified),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
