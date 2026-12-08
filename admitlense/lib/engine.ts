import crypto from "node:crypto";
import { aiLenses, extractScholarships, hasClaude, type Extracted } from "./ai";
import { CATALOG } from "./catalog";
import { hasFirecrawl, searchAndScrape } from "./firecrawl";
import { ruleLenses } from "./lenses";
import { matchAll, scoreScholarship, studentFacts } from "./match";
import type { Lens, Match, ScanEvent, Scholarship, StudentProfile } from "./types";

// The scan loop. Plan lenses, search each one, read every page, keep only
// awards whose evidence is literally on the page and whose rules the student
// meets, and stop at the target. Emits events so the UI can show the hunt live.

const TARGET = Number(process.env.ADMITLENSE_TARGET_MATCHES ?? 50);
const MAX_PAGES = Number(process.env.ADMITLENSE_MAX_PAGES ?? 150);
const CONCURRENCY = 4;

export type ScanOptions = {
  // Stop starting new work after this long and save what we have. A Netlify
  // background function lives 15 minutes, so the default leaves room to save.
  budgetMs?: number;
  // Deadline for the AI planner call.
  planTimeoutMs?: number;
};

const squash = (s: string) =>
  s
    .toLowerCase()
    .replace(/[*_`#>\[\]()|\\]/g, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

// The anti-hallucination gate: the quote must actually appear on the page.
export function quoteIsOnPage(quote: string, markdown: string): boolean {
  const q = squash(quote);
  if (q.length < 25) return false;
  const page = squash(markdown);
  if (page.includes(q)) return true;
  // Tolerate markdown link/formatting noise: require a long verbatim core.
  const core = q.slice(Math.floor(q.length * 0.15), Math.ceil(q.length * 0.85));
  return core.length >= 25 && page.includes(core);
}

const keyOf = (name: string, url: string) => {
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  return `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}@${host}`;
};

function toScholarship(e: Extracted, pageUrl: string): Scholarship {
  const url = /^https?:\/\//.test(e.applyUrl) ? e.applyUrl : pageUrl;
  return {
    id: `web-${crypto.createHash("sha1").update(keyOf(e.name, url)).digest("hex").slice(0, 12)}`,
    name: e.name,
    provider: e.provider,
    url,
    amount: e.amount || "varies",
    deadline: e.deadline || "check site",
    eligibilitySummary: e.eligibilitySummary,
    evidenceQuote: e.evidenceQuote,
    requirements: e.requirements,
    tags: e.tags,
    verified: "live_page",
  };
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}


export async function* runScan(profile: StudentProfile, opts: ScanOptions = {}): AsyncGenerator<ScanEvent> {
  const BUDGET_MS = opts.budgetMs ?? Number(process.env.ADMITLENSE_SCAN_BUDGET_SECONDS ?? 780) * 1000;
  const startedAt = Date.now(); // budget counts the planner too
  const live = hasFirecrawl() && hasClaude();
  const found = new Map<string, Match>();
  const facts = studentFacts(profile);

  yield { type: "status", message: "Reading your profile and mapping every door to money it opens" };

  // 1. Plan lenses.
  const lenses: Lens[] = ruleLenses(profile);
  for (const l of lenses) {
    yield { type: "lens", lens: l };
  }
  if (hasClaude()) {
    yield { type: "status", message: "Thinking sideways: connecting dots across family, roots, place and passions" };
    try {
      const extra = await aiLenses(profile, lenses, opts.planTimeoutMs);
      for (const l of extra) {
        lenses.push(l);
        yield { type: "lens", lens: l };
      }
    } catch (err) {
      console.error(`[scan] planner failed: ${(err as Error).message.slice(0, 200)}`);
      yield { type: "status", message: `Creative planner unavailable (${(err as Error).message.slice(0, 80)}). Continuing with rule lenses.` };
    }
  }

  // 2. Catalog: always matched, always verified.
  const catalogMatches = matchAll(CATALOG, profile);
  yield { type: "status", message: `Checking ${CATALOG.length} verified national and state programs` };
  for (const m of catalogMatches) {
    found.set(keyOf(m.name, m.url), m);
    yield { type: "match", match: m };
  }

  // 3. Live web hunt.
  if (!live) {
    const missing = [!hasFirecrawl() && "FIRECRAWL_API_KEY", !hasClaude() && "ANTHROPIC_API_KEY"].filter(Boolean).join(" and ");
    yield {
      type: "done",
      total: found.size,
      mode: "demo",
      note: `Demo mode: matched against the built-in verified catalog only. The ${lenses.length} lenses above are the live searches AdmitLense will run once ${missing} ${missing.includes(" and ") ? "are" : "is"} set.`,
    };
    return;
  }

  const outOfTime = () => Date.now() - startedAt > BUDGET_MS;
  const seenUrls = new Set<string>();
  let pages = 0;
  // Event queue with a wake-up signal: the generator sleeps until a worker
  // pushes an event or all work is done. No polling timers.
  const queue: ScanEvent[] = [];
  let finished = false;
  let wake: (() => void) | null = null;
  const notify = () => {
    const w = wake;
    wake = null;
    w?.();
  };
  const emit = (ev: ScanEvent) => {
    queue.push(ev);
    notify();
  };

  const work = pool(lenses, CONCURRENCY, async (lens) => {
    if (found.size >= TARGET || pages >= MAX_PAGES || outOfTime()) return;
    emit({ type: "searching", lensId: lens.id, query: lens.query });
    let results;
    try {
      results = await searchAndScrape(lens.query, 5);
    } catch (err) {
      emit({ type: "rejected", url: lens.query, reason: `search failed: ${(err as Error).message.slice(0, 100)}` });
      return;
    }
    for (const page of results) {
      if (found.size >= TARGET || pages >= MAX_PAGES || outOfTime()) return;
      if (seenUrls.has(page.url)) continue;
      seenUrls.add(page.url);
      pages++;
      emit({ type: "page", url: page.url, title: page.title });
      let extracted: Extracted[] = [];
      try {
        extracted = await extractScholarships(page);
      } catch (err) {
        emit({ type: "rejected", url: page.url, reason: `could not read page: ${(err as Error).message.slice(0, 80)}` });
        continue;
      }
      for (const e of extracted) {
        if (!e.appearsOpenOrRecurring) {
          emit({ type: "rejected", url: page.url, reason: `${e.name}: closed or discontinued` });
          continue;
        }
        if (!quoteIsOnPage(e.evidenceQuote, page.markdown)) {
          emit({ type: "rejected", url: page.url, reason: `${e.name}: evidence not found on page, discarded` });
          continue;
        }
        const s = toScholarship(e, page.url);
        const key = keyOf(s.name, s.url);
        if (found.has(key)) continue;
        const r = scoreScholarship(s, facts);
        if (!r) {
          emit({ type: "rejected", url: page.url, reason: `${e.name}: you don't meet a hard requirement` });
          continue;
        }
        const m: Match = { ...s, ...r, foundVia: lens.label };
        found.set(key, m);
        emit({ type: "match", match: m });
      }
    }
  }).finally(() => {
    finished = true;
    notify();
  });

  while (!finished || queue.length) {
    while (queue.length) yield queue.shift()!;
    if (!finished && !queue.length) await new Promise<void>((r) => (wake = r));
  }
  await work;

  const total = found.size;
  yield {
    type: "done",
    total,
    mode: "live",
    note:
      total >= TARGET
        ? `Target reached: ${total} verified matches.`
        : outOfTime()
        ? `${total} verified matches so far. This scan hit its time limit; rescan to keep hunting.`
        : `${total} verified matches. We never pad the list with guesses. Add parent employers, unions, activities, languages and your county to open more lenses, then rescan.`,
  };
}

export function rankMatches(ms: Match[]): Match[] {
  return [...ms].sort((a, b) => b.score - a.score);
}
