/**
 * Off-topic filter. OSS Radar covers open-source AI and developer tools; GitHub search
 * still surfaces viral non-dev repos (life advice, reading lists, etc.). Anything matched
 * here is dropped at collection time AND at render time.
 */
export const BLOCKED_REPOS = new Set<string>([
  // Dec 2 2026: commercial Image-Line synth "for Windows 10/11", 0 forks, 20 unrelated image-* topics, README is a
  // "reference page" whose button points to a github.io page (same pattern as the postman-agent block below).
  "quietbig/image-line-sytrus",
  // Dec 5 2026: bot-forked "Download for Windows" re-uploads of popular projects (repo = README + LICENSE only, the
  // README's download badge points at a releases/latest binary); also caught by the fork-wave rule in starFarmNames.
  "privateinverter/comfyui",
  "barrierpupa58/upscayl",
  "forcecarpenterhearth/freellmapi-hub",
  "scarletdonorhovel/kiri-agent-extended",
  "citychampionboutique/orca-community",
  // Dec 6 2026: next wave of the same campaign, this time new "for Windows" apps (crypto signal bot, image upscaler)
  // from two 2-week-old accounts, created in the same second with 180/179 stars and 87/87 forks; the README's release
  // badge points at a third account's releases/latest. Also caught by the twin rule in starFarmNames.
  "oiltheexemplify/ai-crypto-signals",
  "onyxoacolander/ai-image-upscaler",
  // Dec 6 2026: two more 1-repo accounts registered 30 minutes apart on Nov 13, each repo created Dec 4 15:0x-15:1x
  // and bot-starred to ~1,050. One impersonates MIT ("MIT Institute of AI, free AI API") and its quick start is a
  // PowerShell `irm https://aimitlab.tech/go | iex` remote-script dropper; the other is a README + docs "Blender AI
  // MCP addon" whose only artifact is a Windows x64 download from releases/latest. Both reached the daily top 10.
  "rinbayconra1977/mit-institute-free-ai-api",
  "okimesem1983/blender-ai-mcp-addon",
  // Dec 6 2026: README-only "extended community fork" of pingdotgg/t3code whose releases hold a Setup-x64.exe and a
  // portable zip; 8 KB repo, 208 stars / 54 forks in 2 days. Its account was registered on Nov 21 within 40 minutes
  // of the two Dec 5 twin accounts above, so all three owners are blocked (11-12 repos each, same campaign).
  "beingmogutter/t3code-extended",
  "eternity4719/howtolivebetter", // Chinese life-advice guide
  // Nov 26 2026: no source code, no releases, a 2-day-old single-repo account, 20 stuffed agent-* topics and a
  // "Status: Working / Windows 10|11" badge row pointing at a github.io download page for Postman's proprietary agent.
  "lukcla3889/postman-agent",
  // Dec 8 2026: two more Blender lures from the same campaign as okimesem1983 (word + birth-year handles registered
  // Nov 11 14 minutes apart, 1 repo each): README + LICENSE + docs only, the only artifact is a zip in
  // releases/latest ("keep it as a ZIP"), 400 and 234 stars with 7 and 2 forks on the day they were created.
  // meshmuse was #10 by 24h gain. Also caught by the year-handle rule in starFarmNames.
  "liebridunin1973/meshmuse",
  "onuncapca1973/patchmind-free-api-for-blender",
  // Dec 10 2026: same "Download for Windows" campaign as t3code-extended / VIctory-Plus (the owner's other repos):
  // README + LICENSE only (7 KB, no detected language), releases hold OllamaDesktop-Setup-0.9.4.exe and a portable
  // zip, 592 stars / 173 forks within 3 hours of creation. Owner registered Nov 21 2026 16:03Z, same hour as the
  // Dec 4 twin accounts. Also caught by the README-only rule in starFarmNames.
  "fiendpelicanmarch/ollamadesktop",
  // Dec 12 2026: "Portable Windows exe for chatting with local GGUF models": no source code, the repo root holds
  // llm-win1.0.exe + libcurl.dll + gup.xml (the WinGUp updater layout used for DLL side-loading) and the release is a
  // .7z; single-repo account with 0 followers, 223 stars / 50 forks within 7 hours of creation (Dec 11 19:20Z).
  // Also caught by the README-only rule in starFarmNames (forks >= 1/5 of stars since this block).
  "manmay01-bug/local-llm-chat-ui",
  // Dec 15 2026: advertising list, not software: a "ranking" of 84 paid OpenAI/Claude API relay/reseller sites whose
  // description is a keyword-stuffed SEO string ("OpenAI API reseller · Claude API discount · cheapest ..."); repo is
  // README + index.html + data, 479 stars / 33 forks within 4 days of creation (Dec 11).
  "lmdk321321/ai-api-gateway-rankings",
  // Dec 17 2026: "Local AI Workspace on Windows 10/11" reference page (same pattern as quietbig/image-line-sytrus and
  // lukcla3889/postman-agent): one commit, 168 stars / 0 forks, decoy ~1 KB config stubs in Rust, Go, Python and Lua,
  // and a big "Click" button to a github.io page whose script loads a payload from file-hosting.icu. 3-repo account
  // registered Dec 9 with 0 followers (the other two repos are empty).
  "labsandwhite66/tal-u-no-lx",
]);

export const BLOCKED_OWNERS = new Set<string>([
  "oiltheexemplify", "onyxoacolander", "beingmogutter",
  // Single-repo lure accounts (Dec 4 and Dec 7 Blender / "free AI API" waves); block any repo they publish next.
  "rinbayconra1977", "okimesem1983", "liebridunin1973", "onuncapca1973",
  "manmay01-bug", // Dec 12 2026 local-llm-chat-ui binary-only lure (single-repo account)
  "labsandwhite66", // Dec 17 2026 tal-u-no-lx github.io download lure (payload on file-hosting.icu)
  "fiendpelicanmarch", // Dec 10 2026 OllamaDesktop lure; also owns t3code-extended, VIctory-Plus, OBS-Studio-Windows-Portable copies
]);

const OFF_TOPIC_TOPICS = new Set([
  "life", "life-advice", "lifestyle", "self-help", "personal-finance-guide", "health", "medicine",
  "parenting", "dating", "relationship", "recipes", "cooking", "fitness", "travel", "immigration",
  "awesome-books", "books", "novel", "fiction", "religion", "astrology", "lottery", "gambling",
]);

const OFF_TOPIC_WORDS = [
  "人生", "养生", "长寿", "恋爱", "婚育", "育儿", "理财", "减肥", "医保", "社保", "life guide", "life advice",
  "self-help", "horoscope", "recipes",
];

/**
 * Adult / sexual-content signals. These always drop the repo, even when it is AI or dev related
 * (e.g. an NSFW image-generation skill): OSS Radar is a work-safe site, and adult listings can
 * get pages filtered out of SafeSearch results. Matched on whole words in name, description and topics.
 */
const ADULT_RE = /(^|[^a-z0-9])(nsfw|porn|porno|pornography|hentai|nudify|nudity|undress|erotic|erotica|onlyfans|r18)([^a-z0-9]|$)|色情|成人内容/i;

export function isAdult(input: { name: string; description: string; topics: string[] }): boolean {
  return ADULT_RE.test(` ${input.name.replace(/[-_]/g, " ")} ${input.description} ${input.topics.join(" ")} `);
}

/**
 * Pirated-software lures: repos posing as "cracked" commercial apps (e.g. an org called
 * free-cracks publishing Adobe-Acrobat-Pro with no code, no description and stuffed topics) are a
 * common malware vector, and listing them hurts trust and search quality. Owners whose name says
 * crack/keygen/warez always drop; elsewhere only unambiguous piracy wording matches, so slang like
 * "codex-on-crack" stays.
 */
const PIRACY_OWNER_RE = /crack|keygen|warez|pirat/i;
const PIRACY_RE = /(^|[^a-z0-9])(keygens?|warez|kmspico|cracked|crack (download|free|full|for windows|for mac)|free crack|full version crack|license key generator|serial key generator)([^a-z0-9]|$)/i;

/**
 * Installer lures: fake "standalone setup" repos for paid apps and games (Revit, Microsoft 365,
 * game trainers and cheats) that ship a download link instead of code, a common malware vector.
 * Matched on name + description wording no real dev tool uses, plus SEO-bait topic slugs
 * (melodyne-download, exitlag-2026-bypass, dxo-photolab-coupon). "Cheat sheet" stays. Nov 26 2026: name-stuffed
 * "Koboldcpp ... Suite Ja [2026] — Standalone Windows 10/11 (x64) Release & Config" repos (win64.zip "Free Download").
 */
const LURE_RE = /(^|[^a-z0-9])(pre[- ]?activated|fully activated|(all|every) features? (activated|enabled|active|unlocked)|full working installer|full installer|(complete |full )?standalone (desktop )?(setup|installer|edition|build|config)|trainer (tool|setup)|standalone (\w+ )?trainer|standalone windows( \d+(\/\d+)?)?( \(x64\))? (release|setup|installer|build|edition)|standalone windows \d+(\/\d+)? \(x64\)|copy trade mev|free download for (windows|pc|mac)|cheats?(?! ?sheets?)|robux generator|executor for pc|ready to play)([^a-z0-9]|$)/i;
const LURE_TOPIC_RE = /(^|-)(download|crack|cracked|keygen|activator|bypass|coupon|discount-code|patched|free-20\d\d)(-|$)|-install-windows|install-setup/i;

/**
 * Keyword-stuffed lure descriptions (Nov 30 - Dec 1 2026 wave: ~60 throwaway repos such as
 * "Oobabooga Webui, Oobabooga Webui Windows, Oobabooga Webui, Oobabooga" or "GMGN Sniper Bot, GMGN
 * Sniper Bot Trading Bot, ..." whose READMEs link a "Setup & Download Portal" instead of code, with
 * 8-17 bot forks so starFarmNames misses them). Real descriptions never repeat the same comma-separated
 * phrase or list a name followed by "<name> Windows".
 */
function isStuffed(description: string): boolean {
  // Repeated multi-word phrase ("Pony Fp8, Pony Fp8 Windows, Pony Fp8"); single words like "OpenAI" can legitimately repeat.
  const parts = description.split(",").map((p) => p.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()).filter((p) => p.includes(" "));
  if (parts.length >= 2 && new Set(parts).size < parts.length) return true;
  return /^\s*([^,]{3,60}?),\s*\1 (windows|trading bot)\b/i.test(description);
}

/** The same wave's topic stuffing: {name}-2026, {name}-setup, {name}-portable, {name}-windows, {name}-installer... */
const LURE_SUFFIX_TOPIC_RE = /-(20\d\d|setup|portable|windows|installe|installer|install|pro)$/i;

export function isPiracy(input: { owner: string; name: string; description: string; topics: string[] }): boolean {
  if (PIRACY_OWNER_RE.test(input.owner)) return true;
  if (isStuffed(input.description ?? "")) return true;
  if (input.topics.filter((t) => LURE_SUFFIX_TOPIC_RE.test(t)).length >= 3) return true;
  if (input.topics.some((t) => LURE_TOPIC_RE.test(t))) return true;
  if (LURE_RE.test(` ${input.name.replace(/[-_]/g, " ")} ${input.description} `)) return true;
  return PIRACY_RE.test(` ${input.name.replace(/[-_]/g, " ")} ${input.description} ${input.topics.join(" ").replace(/-/g, " ")} `);
}

/** A star-farm wave: at least this many repos created the same day with near-identical star counts. */
const FARM_MIN_CLUSTER = 5;
/** Max star spread inside a wave (bots star every repo in a batch the same number of times). */
const FARM_STAR_SPREAD = 10;
const FARM_MIN_STARS = 200;
/** A clone wave: this many different owners publishing the same repo name on the same day. */
const CLONE_MIN_OWNERS = 3;
/** A fork wave: this many repos from the same week with forks >= half their stars and near-identical stars and forks. */
const FORK_WAVE_MIN = 3;
/** Twin lures: repos from different owners created within this many ms of each other with near-identical stars and forks. */
const TWIN_WINDOW_MS = 120_000;
const TWIN_MIN_STARS = 100;
const TWIN_MIN_FORKS = 10;
/** Year-handle lures: throwaway accounts named letters + a birth year ("liebridunin1973", "okimesem1983"). */
const YEAR_HANDLE_RE = /^[a-z]{6,}(19[5-9]\d|200\d)$/;
const YEAR_HANDLE_MIN_STARS = 150;
/** README-only lures: no detected language, this many stars, forks >= 1/5 of stars, at most this many days old when found. */
const README_ONLY_MIN_STARS = 150;
const README_ONLY_MAX_AGE_DAYS = 7;

/**
 * Bot-starred lure campaigns: dozens of throwaway repos created the same day, each with 0-1 forks
 * and the same ~770 stars, which pushes them onto the leaderboard (Nov 6 2026: 60 fake installers
 * for Revit, CorelDraw, game trainers...). Real repos with hundreds of stars always get forks and
 * never land within a few stars of four others born the same day, so the whole wave drops even
 * when one listing's wording slips past isPiracy. Returns lowercased full names.
 */
export function starFarmNames(
  repos: { fullName: string; createdAt?: string | null; forks?: number | null; stars: number; language?: string | null; firstSeen?: string | null }[],
  now = Date.now(),
): Set<string> {
  const byDay = new Map<string, { name: string; stars: number }[]>();
  for (const r of repos) {
    if (!r.createdAt || (r.forks ?? 0) > 1 || r.stars < FARM_MIN_STARS) continue;
    const day = r.createdAt.slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), { name: r.fullName.toLowerCase(), stars: r.stars }]);
  }
  const out = new Set<string>();
  // Clone waves: the same repo name pushed by several throwaway accounts on the same day (Nov 14 2026:
  // 7x "GitHub-Copilot-app" and 9x "ai--manus2.0", identical READMEs, ~370-384 bot stars and bot forks
  // too, so the forks/spread checks below miss them). Real projects never get 200+ stars under three
  // different owners on the day they are created; each copy is also a duplicate page for search engines.
  const byName = new Map<string, { name: string; owner: string }[]>();
  for (const r of repos) {
    const [owner, name] = r.fullName.toLowerCase().split("/");
    if (!r.createdAt || !name || r.stars < FARM_MIN_STARS) continue;
    const key = `${r.createdAt.slice(0, 10)}|${name}`;
    byName.set(key, [...(byName.get(key) ?? []), { name: r.fullName.toLowerCase(), owner }]);
  }
  for (const list of byName.values()) {
    if (new Set(list.map((x) => x.owner)).size >= CLONE_MIN_OWNERS) for (const x of list) out.add(x.name);
  }
  // Fork waves (Dec 2-4 2026): throwaway accounts re-upload a popular project (ComfyUI, Upscayl, Orca, kiri...)
  // as a README + LICENSE repo with a "Download for Windows" binary, then bots give each copy the same ~210
  // stars AND ~155 forks, so the 0-1-fork check below misses them. Real repos don't have forks >= half their
  // stars while landing within a few stars and forks of two other repos born the same week.
  const forky = repos
    .filter((r) => r.createdAt && r.stars >= FARM_MIN_STARS && (r.forks ?? 0) * 2 >= r.stars)
    .map((r) => ({ name: r.fullName.toLowerCase(), stars: r.stars, forks: r.forks ?? 0, t: Date.parse(r.createdAt!) }));
  for (const a of forky) {
    const near = forky.filter(
      (b) => Math.abs(b.stars - a.stars) <= FARM_STAR_SPREAD && Math.abs(b.forks - a.forks) <= FARM_STAR_SPREAD && Math.abs(b.t - a.t) <= 7 * 864e5,
    );
    if (near.length >= FORK_WAVE_MIN) for (const b of near) out.add(b.name);
  }
  // Twin lures (Dec 6 2026): the fork-wave campaign shrank to pairs under 200 stars (180/87 and 179/87, both
  // created at 05:53:18Z by different 2-week-old accounts). Two unrelated owners creating repos within the same
  // two minutes that then gain the same stars AND forks (within a few) only happens when one bot batch drives both.
  const twins = repos
    .filter((r) => r.createdAt && r.stars >= TWIN_MIN_STARS && (r.forks ?? 0) >= TWIN_MIN_FORKS)
    .map((r) => ({ name: r.fullName.toLowerCase(), owner: r.fullName.toLowerCase().split("/")[0], stars: r.stars, forks: r.forks ?? 0, t: Date.parse(r.createdAt!) }));
  for (const a of twins) {
    for (const b of twins) {
      if (a.owner !== b.owner && Math.abs(a.t - b.t) <= TWIN_WINDOW_MS && Math.abs(a.stars - b.stars) <= FARM_STAR_SPREAD && Math.abs(a.forks - b.forks) <= FARM_STAR_SPREAD) {
        out.add(a.name);
        out.add(b.name);
      }
    }
  }
  // Year-handle waves (Nov 12, Nov 19, Dec 4, Dec 7 2026): the Blender-addon / "free AI API" campaign uses fresh
  // single-repo accounts named letters + a birth year, README + docs repos whose only artifact is a release
  // zip/exe, bot-starred to 150-2,300 with almost no forks (under 1 per 20 stars). Two such accounts publishing
  // within a week of each other drop together. Over the last 80 data commits this matched only those waves
  // (blender-ai-copilot-*, blender-ai-mcp-*, mit-institute-free-ai-api, meshmuse, patchmind) and nothing real.
  const yearHandles = repos
    .filter((r) => r.createdAt && r.stars >= YEAR_HANDLE_MIN_STARS && (r.forks ?? 0) * 20 <= r.stars && YEAR_HANDLE_RE.test(r.fullName.toLowerCase().split("/")[0]))
    .map((r) => ({ name: r.fullName.toLowerCase(), owner: r.fullName.toLowerCase().split("/")[0], t: Date.parse(r.createdAt!) }));
  for (const a of yearHandles) {
    if (yearHandles.some((b) => b.owner !== a.owner && Math.abs(b.t - a.t) <= 7 * 864e5)) out.add(a.name);
  }
  // README-only lures (Dec 10 2026: fiendpelicanmarch/OllamaDesktop, 592 stars / 173 forks 3 hours after creation):
  // the "Download for Windows" campaign's repos hold only README + LICENSE, so GitHub detects no language, and bots
  // add forks as well as stars (forks >= 1/5 of stars) within days of creation. Real projects with 150+ stars that
  // young have code. Age is measured at first sighting (firstSeen) when known, so a lure stays dropped as it ages;
  // without it (the collector's raw search results) the repo must be at most a week old. Over all 749 data commits
  // to Dec 10 this matched only the lure waves (GitHub-Copilot-app, ai--manus2.0, ComfyUI/Upscayl/orca-community
  // copies, t3code-extended, ai-crypto-signals, Capri-AI, OllamaDesktop) and NabilRFG12/Reverse-Engineer-anything,
  // a real repo first seen 11 days after creation, which the age limit leaves out. language must be an explicit
  // null: callers that don't pass it (undefined) skip this rule. Dec 12 2026: forks >= 1/5 (was 1/4) to catch
  // MANMAY01-bug/local-llm-chat-ui (223 stars / 50 forks, binary-only); over the last 120 data commits the looser
  // ratio adds only that repo.
  for (const r of repos) {
    if (r.language !== null || !r.createdAt || r.stars < README_ONLY_MIN_STARS || (r.forks ?? 0) * 5 < r.stars) continue;
    const created = Date.parse(r.createdAt);
    const seen = r.firstSeen ? Date.parse(`${r.firstSeen.slice(0, 10)}T23:59:59Z`) : now;
    if (seen - created <= README_ONLY_MAX_AGE_DAYS * 864e5) out.add(r.fullName.toLowerCase());
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => a.stars - b.stars);
    for (let i = 0, j = 0; j < list.length; j++) {
      while (list[j].stars - list[i].stars > FARM_STAR_SPREAD) i++;
      if (j - i + 1 >= FARM_MIN_CLUSTER) for (let k = i; k <= j; k++) out.add(list[k].name);
    }
  }
  return out;
}

/** Words that signal a repo is actually software / AI / dev related. */
const DEV_SIGNALS = [
  "code", "coding", "cli", "api", "sdk", "library", "framework", "developer", "dev ", "plugin",
  "server", "agent", "llm", "model", "ai", "app", "tool", "open-source", "open source", "python",
  "typescript", "rust", "go ", "javascript", "react", "docker", "kubernetes", "database", "github",
  "terminal", "editor", "browser", "extension", "compiler", "runtime", "engine", "webgpu", "mcp",
  "代码", "开发", "模型", "智能体", "插件", "工具", "框架", "部署", "编程", "接口", "开源", "爬虫", "终端",
];

export function isOffTopic(input: { fullName: string; owner: string; topics: string[]; description: string; name: string }): boolean {
  const full = input.fullName.toLowerCase();
  if (BLOCKED_REPOS.has(full) || BLOCKED_OWNERS.has(input.owner.toLowerCase())) return true;
  if (isAdult(input) || isPiracy(input)) return true;
  const text = ` ${input.name.replace(/[-_]/g, " ")} ${input.description} ${input.topics.join(" ")} `.toLowerCase();
  const offTopicHit =
    input.topics.some((t) => OFF_TOPIC_TOPICS.has(t.toLowerCase())) || OFF_TOPIC_WORDS.some((w) => text.includes(w));
  // Conservative: only drop when there is an off-topic signal AND no dev/AI signal at all.
  return offTopicHit && !DEV_SIGNALS.some((s) => text.includes(s));
}
