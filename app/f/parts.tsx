// Server parts of /f: cards, case-study bodies, legend and icons. No state, so no client JavaScript.
import { existsSync } from "node:fs";
import path from "node:path";
import type { CSSProperties, ReactNode } from "react";
import { featureGroups, isPublicBuild, type Automation, type Bullet, type Grade, type Project, type StoryLine } from "@/lib/content";
import { CAPTION, D_LABELS, F_LABELS, GRADE_TEXT } from "@/lib/copy";
import { EvidenceBadge, Glued } from "@/components/shared";

const L = F_LABELS;
export const IMG = "/d";

// F art in public/d (redesign 2026-12-11), each at 720 and 1440 px wide: a cover per featured project and a drawing
// per smaller card, named by project slug, and the demo screen in the dialog, named by demo prefix. The browser
// picks the width from srcSet and sizes. A missing file fails the build, and so does a stem that is not a plain
// file name: slug and demo_prefix come from the DB, and only slug has a DB check.
type Art = { src: string; srcSet: string };
function art(stem: string): Art {
  if (!/^[a-z0-9-]+$/.test(stem)) throw new Error(`/f: image stem ${JSON.stringify(stem)} is not [a-z0-9-]+`);
  const file = (w: number) => `${IMG}/${stem}-${w}.webp`;
  for (const w of [720, 1440]) {
    if (!existsSync(path.join(process.cwd(), "public", file(w)))) throw new Error(`/f: missing public${file(w)}`);
  }
  return { src: file(720), srcSet: `${file(720)} 720w, ${file(1440)} 1440w` };
}
const coverOf = (p: Project) => art(`f-cover-${p.slug}`);
const cardArtOf = (p: Project) => (p.kind === "featured" ? coverOf(p) : art(`f-card-${p.slug}`));
const screenOf = (p: Project) => (p.demoPrefix ? art(`f-screen-${p.demoPrefix}`) : null);

// A demo screen's alt text, by demo prefix; the caption under it repeats the sentence without "Sample data."
// for sighted readers and hides it from screen readers, which already have the alt. Unknown prefix: no build.
const SAMPLE_DATA = " Sample data.";
function demoText(p: Project): { alt: string; caption: string } {
  const alt = p.demoPrefix ? L.dialog.demoAlt[p.demoPrefix] : undefined;
  if (!alt?.endsWith(SAMPLE_DATA)) throw new Error(`/f: no alt text ending in "${SAMPLE_DATA.trim()}" for demo prefix ${p.demoPrefix} (lib/copy.ts demoAlt)`);
  return { alt, caption: alt.slice(0, -SAMPLE_DATA.length) };
}

function DemoFigure({ project }: { project: Project }) {
  const screen = screenOf(project);
  if (!screen) return null;
  const { alt, caption } = demoText(project);
  return (
    <figure className="case-fig">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...screen} sizes={DIALOG_SIZES} alt={alt} loading="lazy" width={720} height={450} />
      <figcaption>
        <span aria-hidden="true">{caption}</span> {CAPTION}
      </figcaption>
    </figure>
  );
}

// The tag of an automation story (card kicker and dialog tag), by slug. Unknown slug: no build.
function autoTag(a: Automation): string {
  const tag = L.automation.tags[a.slug];
  if (!tag) throw new Error(`/f: automation ${a.slug} has no tag in lib/copy.ts (automation.tags)`);
  return tag;
}
const CARD_SIZES = "238px";
// the dialog body: 784 px from 912 px wide; below that the dialog's side margins and padding (48 px, 20 px on phones)
const DIALOG_SIZES = "(max-width: 679px) calc(100vw - 72px), (max-width: 911px) calc(100vw - 128px), 784px";
const isFlagship = (p: Project) => featureGroups(p).length > 0;

// Keys of the case-study dialog: which body a [data-open] button shows.
export type CaseKey = `featured:${number}` | `card:${number}` | `auto:${number}` | "all";
const ALL_KEY: CaseKey = "all";
const autoKey = (i: number): CaseKey => `auto:${i}`;

// Grade badges and their legend show in the local build only. The public site shows none, as design D did
// after the 2026-11-26 fact check (EM decision 2026-12-11, f2-public-root); the grade stays in the DB, and the
// footnote under the numbers takes the legend's place.
export const SHOW_GRADES = !isPublicBuild;

export const Badge = ({ grade }: { grade: Grade | null | undefined }) => (SHOW_GRADES && grade ? <EvidenceBadge grade={grade} /> : null);

export function Legend({ as: Tag = "p", className = "legend", style }: { as?: "p" | "span"; className?: string; style?: CSSProperties }) {
  if (!SHOW_GRADES) return null;
  return (
    <Tag className={className} style={style}>
      <span className="nowrap">
        <EvidenceBadge grade="counted" hidden /> {GRADE_TEXT.counted.long}
      </span>
      <span className="nowrap">
        <EvidenceBadge grade="estimated" hidden /> {GRADE_TEXT.estimated.long}
      </span>
    </Tag>
  );
}

export const Graded = ({ text, grade }: { text: string; grade: Grade | null }) => <Glued text={text} grade={SHOW_GRADES ? grade : null} />;

/* ------------------------------------------------------------------ icons (our own drawings) */
const svg = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
export const ArrowUpRight = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2.4" {...svg}>
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
);
export const ArrowDown = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2.4" {...svg}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);
export const Chevron = ({ dir }: { dir: -1 | 1 }) => (
  <svg viewBox="0 0 24 24" strokeWidth="2.4" {...svg}>
    <path d={dir < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </svg>
);
export function Shapes({ petal = true }: { petal?: boolean }) {
  return (
    <>
      <span className="shape sq" aria-hidden="true" />
      <svg className="shape star" viewBox="0 0 100 100" aria-hidden="true">
        <path fill="currentColor" d="M50 0l12 21 23-6-6 23 21 12-21 12 6 23-23-6-12 21-12-21-23 6 6-23L0 50l21-12-6-23 23 6z" />
      </svg>
      <svg className="shape tri" viewBox="0 0 64 56" aria-hidden="true">
        <path fill="currentColor" d="M32 0l32 56H0z" />
      </svg>
      <span className="shape ring" aria-hidden="true" />
      {petal && <span className="shape petal" aria-hidden="true" />}
    </>
  );
}
export function NetworkDot() {
  return (
    <div className="dot" aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <circle cx="12" cy="18" r="5" />
        <circle cx="12" cy="46" r="5" />
        <circle cx="32" cy="32" r="6" />
        <circle cx="52" cy="16" r="5" />
        <circle cx="52" cy="48" r="5" />
        <path d="M17 20l10 9M17 44l10-9M38 30l9-11M38 34l9 11" />
      </svg>
    </div>
  );
}
const FLOWS: ReactNode[] = [
  <>
    <rect x="6" y="40" width="34" height="30" rx="8" />
    <rect x="58" y="10" width="34" height="30" rx="8" />
    <rect x="58" y="70" width="34" height="30" rx="8" />
    <rect x="110" y="40" width="34" height="30" rx="8" />
    <path d="M40 50l18-15M40 60l18 15M92 25l18 20M92 85l18-20" />
  </>,
  <>
    <path d="M30 55a45 45 0 1 1 13 32" />
    <path d="M28 92l15-5-3-15" />
    <path d="M75 30v26l16 10" />
  </>,
  <>
    <rect x="8" y="35" width="38" height="40" rx="8" />
    <path d="M46 55h22" />
    <circle cx="86" cy="55" r="18" />
    <path d="M79 55l5 5 9-10" />
    <path d="M104 55h14" />
    <rect x="118" y="38" width="26" height="34" rx="6" />
  </>,
  <>
    <rect x="10" y="38" width="36" height="34" rx="8" />
    <path d="M46 55h20M84 55h20" />
    <path d="M66 40l18 30M84 40 66 70" />
    <rect x="104" y="38" width="36" height="34" rx="8" />
  </>,
];
const PANEL = ["var(--lime)", "var(--coral)", "var(--sky)", "var(--pink)"];

export function NameCard({ name, title, typed }: { name: string; title: string; typed?: boolean }) {
  // typed: the runtime types the text in (empty until then); otherwise the text is there from the start
  const line = (text: string) => (typed ? <span className="typed" data-type={text} /> : <span className="typed">{text}</span>);
  return (
    <div className="name-card" aria-hidden="true">
      <span className="nc-tag">{L.hero.fullname[0]}</span>
      {line(name)}
      <span className="nc-tag">{L.hero.fullname[1]}</span>
      <span className="nc-tag">{L.hero.profession[0]}</span>
      {line(title)}
      <span className="nc-tag">{L.hero.profession[1]}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ works and automation cards */
export function WorkCard({ project, openKey }: { project: Project; openKey: CaseKey }) {
  const featured = project.kind === "featured";
  const lead = featured ? project.story?.problem : project.bullets[0];
  return (
    <article className="w-card">
      {featured && isFlagship(project) && <span className="sticker flag">{D_LABELS.flagship}</span>}
      <div className="img">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...cardArtOf(project)} sizes={CARD_SIZES} alt="" loading="lazy" width={238} height={220} />
        {!featured && <span className="cap">{CAPTION}</span>}
      </div>
      <div className="txt">
        <h3 title={project.title}>
          <button type="button" data-open={openKey} aria-haspopup="dialog">
            {project.shortTitle}
          </button>
        </h3>
        <p className="detail">{lead?.body}</p>
        <p className="foot">
          <Badge grade={lead?.grade} />
          <span>{project.status}</span>
        </p>
      </div>
    </article>
  );
}

export function ViewAllCard({ label }: { label: string }) {
  return (
    <article className="w-card end">
      <button type="button" data-open={ALL_KEY} aria-haspopup="dialog">
        <span className="arrow-dot" aria-hidden="true">
          <ArrowUpRight />
        </span>
        {label}
      </button>
    </article>
  );
}

export function AutoCard({ automation, index }: { automation: Automation; index: number }) {
  const first = automation.bullets[0];
  return (
    <article className="a-card">
      <div className="panel" style={{ background: PANEL[index % 4] }} aria-hidden="true">
        <span className="big">{"ABCD"[index]}</span>
        <svg viewBox="0 0 150 110" strokeWidth="4" {...svg}>
          {FLOWS[index % 4]}
        </svg>
      </div>
      <div className="txt">
        <p className="kicker">{autoTag(automation)}</p>
        <h3>{automation.title}</h3>
        {first && (
          <p className="detail">
            <Graded text={first.body} grade={first.grade} />
          </p>
        )}
        <button className="more" type="button" data-open={autoKey(index)} aria-haspopup="dialog" aria-label={`${L.automation.readStory}: ${automation.title}`}>
          {L.automation.readStory}
        </button>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ case-study dialog bodies */
// Each body's h2 carries data-case-title; the dialog points aria-labelledby at it once it is shown.
function BulletItem({ bullet }: { bullet: Bullet }) {
  const [lead, ...subs] = bullet.body.split("\n");
  if (!subs.length)
    return (
      <li>
        <Graded text={lead} grade={bullet.grade} />
      </li>
    );
  return (
    <li>
      {lead}
      <ul className="inner">
        {subs.map((s, k) => (
          <li key={k} className="sub">
            {k === subs.length - 1 ? <Graded text={s} grade={bullet.grade} /> : s}
          </li>
        ))}
      </ul>
    </li>
  );
}

function ApproachSteps({ lines }: { lines: StoryLine[] }) {
  const out: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) out.push(<ul key={`u${out.length}`}>{list}</ul>);
    list = [];
  };
  lines.forEach((l, i) => {
    const txt = <Graded text={l.body} grade={l.grade} />;
    if (l.role === "text") {
      flush();
      out.push(
        <p key={`p${i}`} style={{ marginBlock: "var(--space-2)" }}>
          {txt}
        </p>,
      );
    } else
      list.push(
        <li key={i} className={l.role === "sub" ? "sub" : ""}>
          {txt}
        </li>,
      );
  });
  flush();
  return <div>{out}</div>;
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="case-step">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

const StepLegend = () => <Legend className="legend case-step" />;

export function FeaturedBody({ project }: { project: Project }) {
  const story = project.story;
  if (!story) throw new Error(`/f: featured project ${project.slug} has no story`);
  const groups: { title: string | null; items: Bullet[] }[] = [];
  for (const b of project.bullets) {
    const last = groups[groups.length - 1];
    const g = b.group ?? null;
    if (last && last.title === g) last.items.push(b);
    else groups.push({ title: g, items: [b] });
  }
  const S = L.dialog.steps;
  return (
    <>
      <div className="meta">
        {isFlagship(project) && (
          <span className="sticker flag" style={{ fontSize: 12, padding: "5px 10px 6px", rotate: "-4deg", boxShadow: "4px 3px 0 var(--color-primary-500)" }}>
            {D_LABELS.flagship}
          </span>
        )}
        <span className="status">{project.status}</span>
      </div>
      <h2 data-case-title="">{project.title}</h2>
      <div className="meta">
        {project.stack.map((s) => (
          <span key={s} className="tag">
            {s}
          </span>
        ))}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="case-cover" {...coverOf(project)} sizes={DIALOG_SIZES} alt="" loading="lazy" width={720} height={480} />
      <Step title={S.impact}>
        <p>
          <Graded text={story.impact.body} grade={story.impact.grade} />
        </p>
      </Step>
      <Step title={S.problem}>
        <p>
          <Graded text={story.problem.body} grade={story.problem.grade} />
        </p>
      </Step>
      <Step title={S.approach}>
        <ApproachSteps lines={story.approach} />
      </Step>
      <DemoFigure project={project} />
      <Step title={S.result}>
        <div>
          {groups.map((g, i) => (
            <div key={i}>
              {g.title && <p className="group-title">{g.title}</p>}
              <ul>
                {g.items.map((b, k) => (
                  <BulletItem key={k} bullet={b} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Step>
      <StepLegend />
    </>
  );
}

export function CardBody({ project }: { project: Project }) {
  return (
    <>
      <div className="meta">
        <span className="status">{project.status}</span>
        {project.stack.map((s) => (
          <span key={s} className="tag">
            {s}
          </span>
        ))}
      </div>
      <h2 data-case-title="">{project.title}</h2>
      <Step title={L.dialog.steps.result}>
        <ul>
          {project.bullets.map((b, i) => (
            <li key={i}>
              <Graded text={b.body} grade={b.grade} />
            </li>
          ))}
        </ul>
        <DemoFigure project={project} />
      </Step>
      <StepLegend />
    </>
  );
}

export function AutoBody({ automation }: { automation: Automation }) {
  return (
    <>
      <div className="meta">
        <span className="tag">{autoTag(automation)}</span>
      </div>
      <h2 data-case-title="">{automation.title}</h2>
      <section className="case-step">
        <ul>
          {automation.bullets.map((b, i) => (
            <li key={i}>
              <Graded text={b.body} grade={b.grade} />
            </li>
          ))}
        </ul>
      </section>
      <StepLegend />
    </>
  );
}

export function AllBody({ featured, cards, title, smaller }: { featured: Project[]; cards: Project[]; title: string; smaller: string }) {
  const item = (p: Project, key: CaseKey) => (
    <li key={key}>
      <button type="button" data-open={key}>
        <span>{p.title}</span>
        <span className="s">{p.status}</span>
      </button>
    </li>
  );
  return (
    <>
      <h2 data-case-title="">{title}</h2>
      <ul className="all-list">{featured.map((p, i) => item(p, `featured:${i}`))}</ul>
      <h3 className="text-h6" style={{ marginTop: "var(--space-7)" }}>
        {smaller}
      </h3>
      <ul className="all-list">{cards.map((p, i) => item(p, `card:${i}`))}</ul>
    </>
  );
}
