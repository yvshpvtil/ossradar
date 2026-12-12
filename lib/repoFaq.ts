import { getLatestRelease } from "@/lib/activity";
import { altLabel, getRelatedRepos, hasAlternativesPage } from "@/lib/alternatives";
import { categoryLabel } from "@/lib/categories";
import { getData, getRepos, rankRepos } from "@/lib/data";
import { getDailyAppearances } from "@/lib/daily";
import { getDetails } from "@/lib/details";
import { formatDate } from "@/lib/format";
import { getPlacements } from "@/lib/placements";
import { SITE } from "@/lib/site";
import type { Repo } from "@/lib/types";
import { dropTemplateWhy } from "@/lib/whyNotes";
import { cjkRatio } from "@/lib/blurb";

export type Faq = { q: string; a: string };

const n = (x: number) => x.toLocaleString("en-US");
const signed = (x: number) => `${x >= 0 ? "+" : "−"}${n(Math.abs(x))}`;
const sentence = (s: string) => (/[.!?。…]$/.test(s) ? s : `${s}.`);

function age(iso: string, now: number): string {
  const d = Math.max(0, Math.round((now - Date.parse(iso)) / 86_400_000));
  if (d < 1) return "less than a day";
  if (d < 60) return `${d} day${d === 1 ? "" : "s"}`;
  if (d < 730) return `${Math.round(d / 30)} months`;
  return `${Math.round(d / 365)} years`;
}

function when(iso: string, now: number): string {
  const d = Math.floor((now - Date.parse(iso)) / 86_400_000);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  return `${age(iso, now)} ago (${formatDate(iso)})`;
}

/**
 * Plain-language questions people ask chatbots and search engines about a repo ("What is X?", "How many
 * stars does X have?", "Is X trending?", "What are alternatives to X?", "Is X still maintained?", "How do I
 * install X?"), answered only with facts OSS Radar already shows on the page: the English one-liner, GitHub
 * numbers as of the last hourly update, today's and this week's rank, dated roundup placements, related
 * repos, push/release dates and the README's install command. The repo page renders them as a visible FAQ
 * plus FAQPage JSON-LD, and the Markdown twin as a "Questions" section, so answer engines can lift a
 * self-contained, current answer with its source. Answers are plain text (no links), each standalone.
 */
export function repoFaq(r: Repo): Faq[] {
  const data = getData();
  const now = Date.parse(data.generatedAt);
  const all = getRepos();
  const label = altLabel(r);
  const name = label === r.fullName ? r.fullName : `${label} (${r.fullName})`;
  const out: Faq[] = [];

  // The one-liner can be clipped for cards ("…"); an English GitHub description reads better in a full answer.
  const desc = r.description?.replace(/\s+/g, " ").trim() ?? "";
  const line = dropTemplateWhy(r.oneLiner);
  const summary = (!line || line.endsWith("…")) && desc && desc.length <= 300 && cjkRatio(desc) === 0 ? desc : line || desc;
  const lang = r.language ? `${/^[AEIOU]/i.test(r.language) ? "an" : "a"} ${r.language} project` : "a project";
  const license = r.license?.spdx && r.license.spdx !== "NOASSERTION" ? `, released under the ${r.license.name}` : "";
  out.push({
    q: `What is ${label}?`,
    a: `${summary ? `${sentence(summary)} ` : ""}${name} is ${lang} by ${r.owner} on GitHub${license}, in ${SITE.name}'s ${categoryLabel(r.category)} category.`,
  });

  const est = r.estimated7d || r.estimated24h ? " These gains are early estimates because OSS Radar first saw the repo less than a week ago." : "";
  out.push({
    q: `How many GitHub stars does ${label} have?`,
    a: `${label} has ${n(r.stars)} GitHub stars and ${n(r.forks)} ${r.forks === 1 ? "fork" : "forks"} as of ${formatDate(data.generatedAt)}. It gained ${signed(r.delta24h)} stars in the last 24 hours and ${signed(r.delta7d)} in the last 7 days.${est}`,
  });

  const today = rankRepos(all, "today").findIndex((x) => x.fullName === r.fullName) + 1;
  const week = rankRepos(all, "week").findIndex((x) => x.fullName === r.fullName) + 1;
  if (today > 0 && week > 0) {
    const hot = Math.min(today, week) <= 25;
    const parts = [
      `${hot ? "Yes. " : ""}${label} ranks #${today} of ${all.length} repos tracked by ${SITE.name} by stars gained in the last 24 hours, and #${week} by stars gained in the last 7 days.`,
    ];
    const daily = getDailyAppearances(r.fullName);
    if (daily.length) {
      const latest = daily.reduce((a, b) => (b.date > a.date ? b : a));
      parts.push(daily.length === 1
        ? `It made the daily top 25 once, at #${latest.rank} on ${formatDate(latest.date)}.`
        : `It has made the daily top 25 on ${daily.length} days, most recently #${latest.rank} on ${formatDate(latest.date)}.`);
    }
    const best = [...getPlacements(r.fullName)].sort((a, b) => a.rank - b.rank)[0];
    if (best) parts.push(`Its best roundup placement is #${best.rank} in the top GitHub repos of ${best.label}, with ${signed(best.gained)} stars gained.`);
    out.push({ q: `Is ${label} trending on GitHub?`, a: parts.join(" ") });
  }

  const related = getRelatedRepos(r).slice(0, 4);
  if (related.length) {
    const names = related.map((x) => (altLabel(x) === x.fullName ? x.fullName : `${altLabel(x)} (${x.fullName})`));
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
    out.push({
      q: `What are some alternatives to ${label}?`,
      a: `Similar open-source projects tracked by ${SITE.name} include ${list}.${hasAlternativesPage(r) ? ` ${SITE.name} ranks every ${label} alternative by stars gained this week on its alternatives page.` : ""}`,
    });
  }

  const release = getLatestRelease(r.fullName);
  out.push({
    q: `Is ${label} still maintained?`,
    a: `${label} was created ${age(r.createdAt, now)} ago, on ${formatDate(r.createdAt)}. Its last push to GitHub was ${when(r.pushedAt, now)}${release?.tag ? `, and its latest release is ${release.tag}, published ${formatDate(release.date)}` : ""}.`,
  });

  const install = getDetails(r.fullName)?.installCommand?.trim();
  if (install && install.length <= 200 && !install.includes("\n")) {
    out.push({ q: `How do I install ${label}?`, a: `The project's README gives this install command: ${install}. Check the README on GitHub for requirements and setup steps.` });
  }
  return out;
}

/** schema.org FAQPage node for a repo page (same questions and answers as the visible FAQ). */
export function repoFaqLd(faq: Faq[], pageUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    url: pageUrl,
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
