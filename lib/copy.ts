// UI labels that are not rows in the DB. Wording comes from content-pack.md and design/00-shared.md section 3.
import downloads from "./downloads.json";

// CV and resume PDFs offered on /d. `npm run media:import-cv` copies them into public/; git ignores them.
export const DOWNLOADS = downloads.map((d) => ({ ...d, href: `/${d.file}` }));

export const SECTIONS = [
  { id: "projects", title: "Projects" },
  { id: "smaller-projects", title: "Smaller projects" },
  { id: "automation", title: "Automation with n8n" },
  { id: "experience", title: "Experience timeline" },
  { id: "skills", title: "Skills" },
  { id: "contact", title: "Contact" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
export const sectionTitle = (id: SectionId) => SECTIONS.find((s) => s.id === id)!.title;

export const CAPTION = "Illustration · sample data";

export const GRADE_TEXT = {
  counted: { short: "counted", long: "counted from real data" },
  estimated: { short: "estimated", long: "read from docs / estimated" },
} as const;

// Lead sentence of the n8n section: "Site intro line" in content-pack.md (PM decision 2026-11-25).
export const AUTOMATION_LEAD =
  "Monitoring, recovery jobs and a human-approved sync I built on the company's n8n, each tied to the system it keeps running.";

export const VARIANTS = [
  { href: "/a", label: "A · Signal Field" },
  { href: "/b", label: "B · Pipeline" },
  { href: "/c", label: "C · Evidence" },
  { href: "/d", label: "D · Editorial" },
  { href: "/f", label: "F · Playground" },
] as const;

// D · Editorial labels that are not DB rows (PRD-addendum-d-editorial.md, design/d-editorial.md section 12).
export const D_LABELS = {
  about: "About",
  numbers: "By the numbers",
  basedIn: "Based in Nakhon Pathom",
  circle: "AI Engineer · GPU platform · human review ·",
  // from the content-pack heading "### 1. Document archive AI … (FLAGSHIP)"; design/d-editorial.md section 12 (awaiting PM)
  flagship: "Flagship",
  // content-pack "Hero metrics": footnote under the numbers band on /d, replaces the badge legend (2026-11-26)
  numbersNote:
    "Every number was checked on 26 Nov 2026 against production systems, the code, or the record made when it was measured.",
} as const;

// F · Playground labels that are not DB rows. Wording is prototype F2's, approved by the owner on 2026-12-11
// (decision proto-e-ui-copy); the prototype lives in Shared/portfolio-site/prototype-f2-playground-2026-12-11.
// D_LABELS, AUTOMATION_LEAD, GRADE_TEXT, CAPTION, DOWNLOADS and SECTIONS supply the rest.
export const F_LABELS = {
  name: "Prototype F2",
  description:
    "Prototype F2: portfolio landing page with a Playground of four interactive demos on sample data, colour and size tokens matched to the reference site, content from the portfolio database.",
  skip: "Skip to content",
  nav: {
    label: "Main",
    menu: "Menu",
    wordmark: "Home",
    home: "Home",
    about: "About",
    works: "Works",
    automation: "Automation",
    numbers: "Numbers",
    contact: "Contact",
    playground: "Playground",
    landing: "← Landing",
  },
  hero: {
    portrait: (name: string) => `Portrait of ${name}`,
    fullname: ["<fullname>", "</fullname>"],
    profession: ["<profession>", "</profession>"],
  },
  works: {
    eyebrow: "Works",
    prev: "Previous projects",
    next: "Next projects",
    viewAll: "View all",
  },
  automation: {
    eyebrow: "Automation",
    kicker: "n8n",
    readStory: "Read the story",
    prev: "Previous workflows",
    next: "Next workflows",
  },
  contact: {
    email: "Email",
    github: "GitHub",
    rows: "Experience and education",
    education: "Education",
    copyEmail: "Copy email",
    copied: "Email copied",
  },
  backToTop: "Back to top",
  dialog: {
    close: "Close",
    steps: { problem: "Problem", approach: "Approach", result: "Result", impact: "Impact" },
    featuredDemo: "Demo screen for this project",
    cardDemo: (title: string) => `Demo screen of ${title}`,
  },
  playground: {
    title: "Playground",
    lead: "Four small demos of how my systems decide. They run in your browser on sample data; the line under each demo is the real result.",
    real: "What's real",
    search: {
      title: "Search: which tier wins?",
      how: "Type a contract code, a name with a typo, or a phrase. Each document lands in the first of 7 fixed tiers it matches, and exact matches always rank first.",
      label: "Search the sample archive",
      placeholder: "Try CN-2048-117, Somcai or power of attorney",
      examples: "Example searches",
      empty: (n: number) => `Pick an example or type to search ${n} sample documents.`,
      none: "No sample document matches.",
    },
    citation: {
      title: "Citation check",
      how: "The assistant answered with three citations. Run the check: each cited page and line is compared with what the model actually read.",
      question: "Question: When did the instalment schedule change, and why?",
      run: "Run citation check",
      reset: "Reset",
      idle: "Not checked yet. Click a citation to see the line it points to.",
      checked: (kept: number, removed: number) =>
        `${kept} citations kept, ${removed} removed: the model never read page 9. The user is told.`,
      notRead: (line: string) => `${line} is not in the pages the model read.`,
      pagesRead: "Pages the model read",
      cite: (line: string, state: "ok" | "bad" | null) =>
        `Citation ${line}${state === "ok" ? ", backed" : state === "bad" ? ", removed" : ""}`,
    },
    slo: {
      title: "Ready by 08:00?",
      how: "The hourly check asks one question: at the rate measured in the last hour, will today's calls be review-ready by 08:00? Move the sliders.",
      waiting: "Calls still waiting",
      rate: "Calls scored in the last hour",
      perHour: " / h",
      // spoken values of the two sliders (aria-valuetext), so a screen reader says the unit, not a bare number
      waitingValue: (n: string) => `${n} calls`,
      rateValue: (n: string) => `${n} calls per hour`,
      now: "Time now",
      deadline: "08:00 deadline",
      empty: "Nothing waiting: review-ready now.",
      ok: (need: string, done: string) => `On track: needs ${need} h at this rate, done about ${done}.`,
      // done is null when the work would end on a later day: the clock time alone would read as today's
      // (owner decision f2-slo-next-day, 2026-12-11: show no time then)
      alarm: (need: string, done: string | null) =>
        done ? `Alarm: needs ${need} h, done about ${done}, after 08:00.` : `Alarm: needs ${need} h, after 08:00.`,
    },
    queue: {
      title: "Queue order after an outage",
      how: "Twelve calls wait to be scored. Grey ones are older than 48 h. Switch the policy and see which four get scored next.",
      policy: "Queue policy",
      fifo: "FIFO",
      recent: "Recent-first",
      list: "Waiting calls, oldest first",
      scored: (n: number) => `scored ${n}, `,
      age: (h: number) => `${h} h`,
      old: "old",
      fifoNote: "FIFO: the four oldest calls go first, so yesterday's calls wait behind the backlog.",
      recentNote: "Recent-first: calls from the last 48 h jump ahead; the backlog is scored after them.",
    },
  },
} as const;
