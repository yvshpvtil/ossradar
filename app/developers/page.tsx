import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbLd, staticPageLd, ogDefaults, pageAlternates, RSS_ALTERNATE, twitterDefaults } from "@/lib/seo";
import { PageNav } from "@/components/PageNav";
import { JsonLd } from "@/components/JsonLd";
import { API_BASE, API_TERMS, MCP_CONFIG, MCP_TOOLS, HISTORY_EXAMPLE, HISTORY_FIELDS, REPO_FIELDS, TRENDING_FIELDS, apiExamples, curlTrending, jsTrending, pythonTrending, type Field } from "@/lib/apiDocs";
import { SITE } from "@/lib/site";

// <title> gets the " · OSS Radar" suffix from the root template; social cards carry the brand themselves.
const title = "Free GitHub trending repos API (JSON, no key)";
const socialTitle = `${SITE.name} API: free JSON for trending GitHub repos`;
const description = `GitHub has no trending API. Get the top 100 fast-rising AI and dev-tool repos by 24h star gain, or any tracked repo's star history, as free JSON. No key.`;

/** JSON endpoints are route handlers, not pages: plain <a> links (no client-side navigation or prefetch). */
const API_PATH = "/api/v1";

export const metadata: Metadata = {
  title,
  description,
  alternates: { ...pageAlternates("/developers"), types: { ...RSS_ALTERNATE, "text/markdown": [{ url: "/developers.md", title: `${socialTitle} (Markdown)` }], "application/openapi+json": [{ url: "/api/v1/openapi.json", title: "OpenAPI spec" }] } },
  openGraph: { siteName: ogDefaults.siteName, locale: ogDefaults.locale, type: ogDefaults.type, images: ogDefaults.images, title: socialTitle, description, url: "/developers" },
  twitter: { ...twitterDefaults, title: socialTitle, description },
};

const h2 = "text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100";
const pre = "overflow-x-auto rounded bg-zinc-100 p-3 font-mono text-xs leading-relaxed dark:bg-zinc-900";

function Fields({ fields }: { fields: Field[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            <th className="py-2 pr-3 font-semibold">Field</th>
            <th className="py-2 pr-3 font-semibold">Type</th>
            <th className="py-2 font-semibold">Meaning</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((f) => (
            <tr key={f.name} className="border-b border-zinc-100 align-top dark:border-zinc-900">
              <td className="py-2 pr-3 font-mono">{f.name}</td>
              <td className="py-2 pr-3">{f.type}</td>
              <td className="py-2">{f.about}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DevelopersPage() {
  const { top, trending, tracked } = apiExamples();
  const ex = top ? `${top.owner}/${top.name}` : "upstash/context7";
  return (
    <div className="max-w-3xl">
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "API", path: "/developers" }])} />
      <JsonLd data={staticPageLd({ name: socialTitle, description, path: "/developers" })} />
      <PageNav crumbs={[{ name: "API" }]} fallbackHref={"/"} />
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">For developers</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Trending GitHub repos API</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        GitHub doesn&apos;t offer an API for its trending page. {SITE.name} publishes its hourly leaderboard of fast-rising open-source AI and
        developer-tool repos ({tracked} tracked) as free JSON you can call from any script, app or AI agent: no key, no sign-up, open CORS.
      </p>

      <section aria-labelledby="endpoints" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="endpoints" className={h2}>Endpoints</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <a className="font-mono underline" href="/api/v1/trending">GET /api/v1/trending</a>: the top 100 tracked repos ranked by stars gained in the
            last 24 hours, with 7-day gains, stars, forks, language, category and topics.
          </li>
          <li>
            <span className="font-mono">GET /api/v1/repo/{"{owner}/{name}"}</span>: one tracked repo (for example{" "}
            <a className="font-mono underline" href={`/api/v1/repo/${ex}`}>/api/v1/repo/{ex}</a>): stars, gains, rank today and this week, daily star
            history, top Hacker News story, alternatives, its badge URL and its dated rankings (every weekly, monthly and yearly roundup and daily top 25 it
            made, with links). Repos {SITE.name} doesn&apos;t track get a JSON 404.
          </li>
          <li>
            <span className="font-mono">GET /api/v1/daily/{"{YYYY-MM-DD}"}</span>, <span className="font-mono">/api/v1/weekly/{"{YYYY-Www}"}</span> and{" "}
            <span className="font-mono">/api/v1/monthly/{"{YYYY-MM}"}</span>: dated history. The top 25 repos by stars gained on one completed UTC day (for
            example <a className="font-mono underline" href={`/api/v1/daily/${HISTORY_EXAMPLE.day}`}>/api/v1/daily/{HISTORY_EXAMPLE.day}</a>), ISO week (
            <a className="font-mono underline" href={`/api/v1/weekly/${HISTORY_EXAMPLE.week}`}>/api/v1/weekly/{HISTORY_EXAMPLE.week}</a>) or month (
            <a className="font-mono underline" href={`/api/v1/monthly/${HISTORY_EXAMPLE.month}`}>/api/v1/monthly/{HISTORY_EXAMPLE.month}</a>), the same lists
            as the <Link className="underline" href="/daily">daily</Link>, <Link className="underline" href="/weekly">weekly</Link> and{" "}
            <Link className="underline" href="/monthly">monthly</Link> pages. GitHub keeps no trending history; indexes of every archived period:{" "}
            <a className="font-mono underline" href={`${API_PATH}/daily`}>/api/v1/daily</a>, <a className="font-mono underline" href={`${API_PATH}/weekly`}>/api/v1/weekly</a>,{" "}
            <a className="font-mono underline" href={`${API_PATH}/monthly`}>/api/v1/monthly</a>.
          </li>
          <li>
            <span className="font-mono">GET /api/v1/yearly/{"{YYYY}"}</span>: the top 50 repos by stars gained over the archived part of one calendar year (
            <a className="font-mono underline" href={`/api/v1/yearly/${HISTORY_EXAMPLE.year}`}>/api/v1/yearly/{HISTORY_EXAMPLE.year}</a>), the repos with the
            most days in the daily top 25 and each month&apos;s top 3: the same data as the <Link className="underline" href="/yearly">yearly</Link> pages.
            Its <span className="font-mono">coverage</span> field flags a partial year ({SITE.name} began tracking on Oct 13, 2026, so 2026 covers Oct 14
            onward). Index: <a className="font-mono underline" href={`${API_PATH}/yearly`}>/api/v1/yearly</a>.
          </li>
          <li>
            <a className="font-mono underline" href={`${API_PATH}/repos.csv`}>GET /api/v1/repos.csv</a>: every tracked repo as one CSV table (UTF-8, header
            row), ranked by 24-hour star gain, with stars, 24h and 7-day gains, forks, language, category, license, creation and first-seen dates and an
            English summary. Load it in Google Sheets with <span className="font-mono">=IMPORTDATA(&quot;{SITE.url}/api/v1/repos.csv&quot;)</span>, in pandas
            with <span className="font-mono">read_csv</span>, or hand the URL to a chatbot&apos;s code tool.
          </li>
          <li>
            <a className="font-mono underline" href={`${API_PATH}/new`}>GET /api/v1/new</a>: brand-new repos, i.e. tracked repos created on GitHub in the
            last 30 days, top 100 by stars gained in the last 7 days (the list on <Link className="underline" href="/trending/new-ai-repos">new AI repos</Link>),
            each with <span className="font-mono">createdAt</span> and <span className="font-mono">ageDays</span>, plus{" "}
            <span className="font-mono">launchDays</span> (how many tracked repos launched each day). GitHub search can filter by creation date but cannot
            sort by star velocity.
          </li>
          <li>
            <a className="font-mono underline" href={`${API_PATH}/hacker-news`}>GET /api/v1/hacker-news</a>: tracked repos posted to Hacker News in the last
            30 days, ranked by their top story&apos;s points (the list on <Link className="underline" href="/hacker-news">Hacker News</Link>), each with the
            HN story (title, link, points, comments, date, Show HN flag) and the repo&apos;s stars and 7-day and 24-hour star gains. The HN Algolia API has no
            GitHub star data and GitHub has no HN data; this joins them.
          </li>
          <li>
            <span className="font-mono">GET /api/v1/category/{"{slug}"}</span>, <span className="font-mono">/api/v1/topic/{"{slug}"}</span> and{" "}
            <span className="font-mono">/api/v1/language/{"{slug}"}</span>: one hub&apos;s top 100 tracked repos by stars gained in the last 7 days (for example{" "}
            <a className="font-mono underline" href={`${API_PATH}/category/mcp`}>/api/v1/category/mcp</a>,{" "}
            <a className="font-mono underline" href={`${API_PATH}/topic/ai-agents`}>/api/v1/topic/ai-agents</a> or{" "}
            <a className="font-mono underline" href={`${API_PATH}/language/rust`}>/api/v1/language/rust</a>), the same lists as the{" "}
            <Link className="underline" href="/category">category</Link>, <Link className="underline" href="/topic">topic</Link> and{" "}
            <Link className="underline" href="/language">language</Link> hubs. Indexes ranking every hub with its weekly leader:{" "}
            <a className="font-mono underline" href={`${API_PATH}/category`}>/api/v1/category</a>, <a className="font-mono underline" href={`${API_PATH}/topic`}>/api/v1/topic</a>,{" "}
            <a className="font-mono underline" href={`${API_PATH}/language`}>/api/v1/language</a>.
          </li>
          <li>
            <a className="underline" href="/api/v1/openapi.json">OpenAPI 3.1 spec</a> for every endpoint, ready to load as an agent tool or a custom GPT
            action, and an <a className="underline" href="/.well-known/api-catalog">RFC 9727 API catalog</a>.
          </li>
        </ul>
      </section>

      <section aria-labelledby="mcp" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="mcp" className={h2}>MCP server</h2>
        <p>
          {SITE.name} is also a remote MCP (Model Context Protocol) server at <span className="font-mono">{SITE.url}/mcp</span> (Streamable HTTP,
          stateless, no key, read-only). Add that URL as a remote or custom connector in Claude, ChatGPT, Cursor, VS Code, Grok or any MCP client, then ask
          &quot;what&apos;s trending on GitHub today?&quot; or &quot;how fast is owner/name growing?&quot; and get answers from the same hourly data, with
          ossradar.net links to cite. Tools:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {MCP_TOOLS.map((t) => (
            <li key={t.name}>
              <span className="font-mono">{t.name}</span>: {t.about}
            </li>
          ))}
        </ul>
        <p>Client config (mcp.json / claude_desktop_config.json style):</p>
        <pre className={pre}>{MCP_CONFIG}</pre>
        <p>
          Discovery: the{" "}
          <a className="underline" href="/mcp/server-card">MCP Server Card</a> (SEP-2127) is at{" "}
          <span className="font-mono">{SITE.url}/mcp/server-card</span> and the domain&apos;s{" "}
          <a className="underline" href="/.well-known/ai-catalog.json">AI Catalog</a> at{" "}
          <span className="font-mono">{SITE.url}/.well-known/ai-catalog.json</span>, so MCP clients and registries can find and configure the
          server from the domain alone.
        </p>
      </section>

      <section aria-labelledby="quick-start" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="quick-start" className={h2}>Quick start</h2>
        <p>Today&apos;s top 10 risers from the command line:</p>
        <pre className={pre}>{curlTrending}</pre>
        <p>Python:</p>
        <pre className={pre}>{pythonTrending}</pre>
        <p>JavaScript (browser or Node 18+):</p>
        <pre className={pre}>{jsTrending}</pre>
      </section>

      <section aria-labelledby="trending-fields" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="trending-fields" className={h2}>/api/v1/trending fields</h2>
        <Fields fields={TRENDING_FIELDS} />
      </section>

      <section aria-labelledby="repo-fields" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="repo-fields" className={h2}>/api/v1/repo/{"{owner}/{name}"} fields</h2>
        <p>Same identity, stars, gains and dates as the trending list, plus:</p>
        <Fields fields={REPO_FIELDS} />
      </section>

      <section aria-labelledby="history-fields" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="history-fields" className={h2}>/api/v1/daily, /weekly, /monthly and /yearly fields</h2>
        <p>Description, language and category are filled while a repo is still tracked (null afterwards), plus:</p>
        <Fields fields={HISTORY_FIELDS} />
      </section>

      {trending && (
        <section aria-labelledby="example" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          <h2 id="example" className={h2}>Example response</h2>
          <p>Trimmed to one repo and a few fields, from the current data:</p>
          <pre className={pre}>{JSON.stringify(trending, null, 2)}</pre>
        </section>
      )}

      <section aria-labelledby="terms" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="terms" className={h2}>Terms and limits</h2>
        <ul className="list-disc space-y-1 pl-5">
          {API_TERMS.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <p>
          How the numbers are measured: <Link className="underline" href="/about">methodology</Link>. Base URL: <code>{API_BASE}</code>.
        </p>
      </section>

      <section aria-labelledby="no-code" className="mt-10 space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        <h2 id="no-code" className={h2}>Without code</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li><a className="underline" href="/rss.xml">RSS feed</a> of the hourly top repos, or the <a className="underline" href="/daily/rss.xml">daily</a>, <a className="underline" href="/weekly/rss.xml">weekly</a> and <a className="underline" href="/monthly/rss.xml">monthly</a> digest feeds.</li>
          <li>For AI assistants: <a className="underline" href="/llms.txt">llms.txt</a>, <a className="underline" href="/llms-full.txt">llms-full.txt</a>, and any page as Markdown by adding <code>.md</code> (this page: <a className="underline" href="/developers.md">/developers.md</a>).</li>
          <li>Maintainers: a live <Link className="underline" href="/badge">README badge</Link>.</li>
        </ul>
        <p>Need a field that isn&apos;t here? Email <a className="underline" href={`mailto:${SITE.sponsorEmail}`}>{SITE.sponsorEmail}</a>.</p>
      </section>
    </div>
  );
}
