// Logic and SAMPLE DATA of the four Playground demos on /f. Every name, code, page, line and number here is
// made up for the demo (no real records); the real result sits in the "What's real" line under each demo.
// No imports, so `node --test` can load this file directly (scripts/f-playground.test.mjs).

export interface SampleDoc {
  code: string;
  name: string;
  type: string;
  page: string;
}

export const SAMPLE_DOCS: readonly SampleDoc[] = [
  { code: "CN-2048-117", name: "Somchai Jaidee", type: "Loan agreement", page: "Signed power of attorney attached on page 3." },
  { code: "CN-2048-902", name: "Malee Sukjai", type: "Payment record", page: "Instalment schedule revised in March." },
  { code: "CN-3310-004", name: "Somchai Rakdee", type: "Power of attorney", page: "The borrower authorises a representative to sign." },
  { code: "LG-7781-020", name: "Anong Meesuk", type: "Court summons", page: "Hearing date set at the provincial court." },
  { code: "CN-1204-551", name: "Prasert Thongdee", type: "Loan agreement", page: "Guarantor Somchai Jaidee co-signed the contract." },
  { code: "DE-5560-318", name: "Wanida Saelim", type: "Address change", page: "New contact address recorded by the branch." },
];

export const SEARCH_EXAMPLES = ["CN-2048-117", "Somchai", "Somcai", "power of attorney", "2048", "CN-33"] as const;
export const SEARCH_DEFAULT = "Somchai";

// Tier names in the order of the real ranking (the ECM bullet that starts "One box searches").
export const TIERS = ["exact code", "person name", "field text", "contract digits", "near-miss name", "contract prefix", "OCR page content"] as const;

export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** The first tier (1-7) the document matches for a lower-cased, trimmed query; 0 when none. */
export function tierOf(doc: SampleDoc, q: string): number {
  const code = doc.code.toLowerCase();
  const tokens = doc.name.toLowerCase().split(" ");
  if (code === q) return 1;
  if (doc.name.toLowerCase() === q || tokens.includes(q)) return 2;
  if (doc.type.toLowerCase().includes(q)) return 3;
  if (/^\d{3,}$/.test(q) && code.replace(/\D/g, "").includes(q)) return 4;
  if (q.length >= 4 && tokens.some((t) => editDistance(q, t) === 1)) return 5;
  if (q.length >= 2 && code.startsWith(q)) return 6;
  if (q.length >= 3 && doc.page.toLowerCase().includes(q)) return 7;
  return 0;
}

export interface Hit {
  doc: SampleDoc;
  tier: number;
}

/** Matching documents, best tier first, then by code. `query` is the raw input. */
export function search(query: string, docs: readonly SampleDoc[] = SAMPLE_DOCS): Hit[] {
  const q = normalize(query);
  if (!q) return [];
  return docs
    .map((doc) => ({ doc, tier: tierOf(doc, q) }))
    .filter((h) => h.tier > 0)
    .sort((a, b) => a.tier - b.tier || a.doc.code.localeCompare(b.doc.code));
}

export const normalize = (query: string) => query.trim().toLowerCase();

/** Splits `text` around the first case-insensitive match of `q`, found on the original text (no index drift). */
export function markIn(text: string, q: string): { before: string; match: string; after: string } | null {
  if (!q) return null;
  const m = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "iu").exec(text);
  if (!m) return null;
  return { before: text.slice(0, m.index), match: m[0], after: text.slice(m.index + m[0].length) };
}

// Demo 2: the pages the model read ("page-line" -> text) and the answer's sentences with the line each cites.
export const READ_LINES: Readonly<Record<string, string>> = {
  "2-4": "Instalment schedule revised in March.",
  "5-1": "Payment for February not received.",
};
export const ANSWER: readonly (readonly [sentence: string, cite: string])[] = [
  ["The schedule was revised in March", "2-4"],
  ["after the February payment was missed", "5-1"],
  ["and a new guarantor was added", "9-3"],
];
export const citeLabel = (key: string) => {
  const [p, l] = key.split("-");
  return `p.${p} · l.${l}`;
};
export const isBacked = (key: string) => Object.hasOwn(READ_LINES, key);

// Demo 3: will the waiting calls be review-ready by 08:00 at the last hour's rate?
export const DEADLINE_H = 8;
export const SLO_DEFAULTS = { waiting: 40000, rate: 9000, now: 3 } as const;
export const SLO_RANGE = {
  waiting: { min: 0, max: 150000, step: 1000 },
  rate: { min: 1000, max: 30000, step: 500 },
  nowHours: [0, 1, 2, 3, 4, 5, 6, 7],
} as const;

export type SloStatus = "empty" | "ok" | "bad";

export interface SloView {
  status: SloStatus;
  /** hours of work left, one decimal */
  need: string;
  /** clock time the work ends, or null when that is on a later day (owner decision f2-slo-next-day) */
  done: string | null;
  /** bar fill and 08:00 marker positions, percent of the axis */
  fill: number;
  limit: number;
  axisStart: string;
  /** null when the axis ends on a later day, for the same reason as `done` */
  axisEnd: string | null;
}

/** Clock time for an hour offset from midnight today; null from 24 h on (it would read as today's). */
export function clock(h: number): string | null {
  const t = Math.round(h * 60);
  if (t >= 24 * 60) return null;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function slo(waiting: number, rate: number, now: number): SloView {
  const need = waiting / rate;
  const left = DEADLINE_H - now;
  const ok = need <= left;
  const span = Math.max(left * 1.5, need * 1.1, 1);
  return {
    status: waiting === 0 ? "empty" : ok ? "ok" : "bad",
    need: need.toFixed(1),
    done: clock(now + need),
    fill: Math.min(100, (need / span) * 100),
    limit: (left / span) * 100,
    axisStart: clock(now) ?? "",
    axisEnd: clock(now + span),
  };
}

// Demo 4: ages (hours) of twelve waiting calls, oldest first, and the four that get scored next.
export const QUEUE_AGES = [96, 80, 72, 60, 52, 47, 30, 20, 12, 6, 3, 1] as const;
export const RECENT_H = 48;
export type Policy = "fifo" | "recent";

/** Rank 1-4 by index into QUEUE_AGES for the calls scored next. */
export function nextUp(policy: Policy, ages: readonly number[] = QUEUE_AGES): Map<number, number> {
  const idx = ages.map((_, i) => i);
  const order =
    policy === "fifo"
      ? idx
      : [...idx.filter((i) => ages[i] < RECENT_H).sort((a, b) => ages[a] - ages[b]), ...idx.filter((i) => ages[i] >= RECENT_H)];
  return new Map(order.slice(0, 4).map((i, k) => [i, k + 1]));
}

// "What's real": the start of each verbatim bullet a demo quotes. `realLines` finds them in the content.
export const REAL_STARTS = {
  search: "One box searches",
  citation: "Citation check:",
  slo: "Hourly SLO check",
  queue: "Scoring queue changed",
} as const;
export type DemoId = keyof typeof REAL_STARTS;

export function realLines<B extends { body: string }>(projects: readonly { bullets: readonly B[] }[]): Record<DemoId, B | null> {
  const find = (start: string) => {
    for (const p of projects) for (const b of p.bullets) if (b.body.startsWith(start)) return b;
    return null;
  };
  return {
    search: find(REAL_STARTS.search),
    citation: find(REAL_STARTS.citation),
    slo: find(REAL_STARTS.slo),
    queue: find(REAL_STARTS.queue),
  };
}
