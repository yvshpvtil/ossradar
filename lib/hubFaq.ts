import { altLabel } from "@/lib/alternatives";
import { repoBlurb } from "@/lib/blurb";
import { getData, rankRepos } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { SITE } from "@/lib/site";
import type { Repo } from "@/lib/types";
import { repoFaqLd, type Faq } from "@/lib/repoFaq";

const n = (x: number) => x.toLocaleString("en-US");
const NEW_DAYS = 30;

export type HubFaqInput = {
  /** Hub label as shown in the h1 ("MCP", "AI agents", "Rust"). */
  label: string;
  /** What the hub groups by, for the method answer. */
  kind: "category" | "topic" | "language";
  repos: Repo[];
};

function item(r: Repo, i: number, stat: string): string {
  const label = altLabel(r);
  const name = label === r.fullName ? label : `${label} (${r.fullName})`;
  return `${i + 1}. ${name}, ${stat}`;
}

function list(rs: Repo[], stat: (r: Repo) => string): string {
  return rs.map((r, i) => item(r, i, stat(r))).join("; ") + ".";
}

/**
 * Questions people ask chatbots and search engines about a whole space ("What are the best MCP servers on
 * GitHub right now?", "Which Rust AI repo gained the most stars today?", "What are the newest agent repos?",
 * "What are the most-starred …?"), answered only with the hub's own live numbers: the weekly and daily
 * rankings, GitHub creation dates and total stars as of the last hourly update. Category, topic and language
 * hubs render them as a visible FAQ plus FAQPage JSON-LD, and their Markdown twins as a "Questions" section,
 * so answer engines can lift a dated, self-contained answer with its source. Answers are plain text.
 */
export function hubFaq({ label, kind, repos }: HubFaqInput): Faq[] {
  if (repos.length < 3) return [];
  const data = getData();
  const asOf = formatDate(data.generatedAt);
  const now = Date.parse(data.generatedAt);
  const subject = `${label} repos`;
  const out: Faq[] = [];
  const est = (rs: Repo[], key: "estimated7d" | "estimated24h") =>
    rs.some((r) => r[key]) ? " Gains for repos OSS Radar first saw less than a week ago are early estimates." : "";

  const week = rankRepos(repos, "week").filter((r) => r.delta7d > 0).slice(0, 5);
  if (week.length) {
    const lead = week[0];
    const b = repoBlurb(lead);
    const blurb = b && !b.endsWith("…") ? b : null;
    out.push({
      q: `What are the best ${subject} on GitHub right now?`,
      a: `By stars gained in the last 7 days (as of ${asOf}), the fastest-rising ${subject} that ${SITE.name} tracks are: ${list(week, (r) => `+${n(r.delta7d)} stars this week (${n(r.stars)} total)`)}${blurb ? ` ${blurb.toLowerCase().startsWith(altLabel(lead).toLowerCase()) ? "" : `${altLabel(lead)}: `}${blurb.replace(/[.!?。]*$/, ".")}` : ""}${est(week, "estimated7d")}`,
    });
  }

  const today = rankRepos(repos, "today").filter((r) => r.delta24h > 0).slice(0, 3);
  if (today.length) {
    const lead = today[0];
    out.push({
      q: `Which ${label} repo gained the most GitHub stars today?`,
      a: `${altLabel(lead)} (${lead.fullName}) gained the most stars among tracked ${subject} in the last 24 hours: +${n(lead.delta24h)}, for ${n(lead.stars)} in total as of ${asOf}.${today.length > 1 ? ` Next: ${today.slice(1).map((r) => `${altLabel(r)} (+${n(r.delta24h)})`).join(" and ")}.` : ""}${est(today, "estimated24h")}`,
    });
  }

  const fresh = rankRepos(repos.filter((r) => now - Date.parse(r.createdAt) <= NEW_DAYS * 86_400_000), "week").slice(0, 3);
  if (fresh.length) {
    out.push({
      q: `What are the newest ${subject} on GitHub?`,
      a: `${fresh.length === 1 ? "One tracked repo" : `${fresh.length === 3 ? "The top three" : "The"} tracked ${subject}`} created on GitHub in the last ${NEW_DAYS} days${fresh.length === 1 ? " is" : ", by stars gained this week, are"}: ${list(fresh, (r) => `created ${formatDate(r.createdAt)}, ${n(r.stars)} stars (+${n(r.delta7d)} this week)`)}`,
    });
  }

  const big = [...repos].sort((a, b) => b.stars - a.stars).slice(0, 3);
  out.push({
    q: `What are the most-starred ${subject} that ${SITE.name} tracks?`,
    a: `By total GitHub stars as of ${asOf}: ${list(big, (r) => `${n(r.stars)} stars`)} ${SITE.name} only tracks repos that are gaining stars quickly, so long-established projects that are growing slowly may not appear.`,
  });

  const total = repos.reduce((s, r) => s + r.delta7d, 0);
  const by =
    kind === "language"
      ? `repos whose main language on GitHub is ${label}`
      : kind === "topic"
        ? `repos their maintainers tagged with the ${label} topic on GitHub`
        : `repos in its ${label} category (assigned from each repo's description, topics and README)`;
  out.push({
    q: `How does ${SITE.name} rank ${subject}?`,
    a: `${SITE.name} tracks ${n(repos.length)} ${by}, and ranks them by stars gained in the last 7 days, measured from its own GitHub star snapshots; together they gained about ${n(total)} stars this week. The ranking is refreshed hourly and is free to cite with a link back to ${SITE.name}.`,
  });
  return out;
}

export function hubFaqLd(faq: Faq[], pageUrl: string) {
  return repoFaqLd(faq, pageUrl);
}

/** Markdown "Questions" section for a hub's .md twin (same text as the page FAQ). */
export function hubFaqMarkdown(faq: Faq[]): string[] {
  if (!faq.length) return [];
  return ["", "## Questions", "", ...faq.flatMap((f) => [`### ${f.q}`, "", f.a, ""])];
}
