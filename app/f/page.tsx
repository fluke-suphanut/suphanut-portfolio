// F · Playground (prototype F2, Shared/portfolio-site/prototype-f2-playground-2026-12-11): a landing page in the
// reference site's tone and a Playground of four demos on sample data (#playground). One route, two views switched
// by the URL hash, as in the prototype.
// Content comes from the DB through getContent(); UI text from lib/copy.ts (F_LABELS and the shared labels).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getContent, isPublicBuild, type Project } from "@/lib/content";
import { AUTOMATION_LEAD, D_LABELS, DOWNLOADS, F_LABELS, OPEN_SOURCE, sectionTitle } from "@/lib/copy";
import SHARE from "@/lib/share.json";
import { CitationDemo, DemoStage, QueueDemo, SearchDemo, SloDemo } from "./demos";
import { lexend } from "./fonts";
import {
  AllBody,
  ArrowDown,
  AutoBody,
  AutoCard,
  Badge,
  CardBody,
  Chevron,
  FeaturedBody,
  Graded,
  IMG,
  Legend,
  NameCard,
  NetworkDot,
  Shapes,
  SHOW_GRADES,
  ViewAllCard,
  WorkCard,
  type CaseKey,
} from "./parts";
import { realLines, REAL_STARTS, type DemoId } from "./playground-logic";
import Shell from "./shell";
import "./f.css";

const L = F_LABELS;
const P = L.playground;

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getContent();
  // Public site (the home page since decision f2-public-root): name and title, the tagline as the description,
  // as design D had it.
  const [title, description, url] = isPublicBuild
    ? [`${profile.name} · ${profile.title}`, profile.tagline, "/"]
    : [`${profile.name} · ${profile.title} · ${L.name}`, L.description, "/f"];
  // Link previews (Open Graph, Twitter/X card): the image from scripts/og-image.mjs, at absolute URLs on the site.
  // ?v= is the image's own hash, so Facebook and LINE fetch a redrawn image instead of their cached copy.
  const { file, width, height } = SHARE.image;
  const version = createHash("sha256").update(readFileSync(path.join(process.cwd(), "public", file))).digest("hex").slice(0, 8);
  const image = { url: `/${file}?v=${version}`, width, height, alt: `${profile.name} · ${profile.title}` };
  return {
    metadataBase: new URL(SHARE.site),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

// Shows the view the URL asks for before React hydrates, so /f#playground never flashes the landing page.
const VIEW_BOOT = `(function(){try{if(location.hash==="#playground")["landing","playground"].forEach(function(id){var e=document.getElementById(id);if(e)e.hidden=id!=="playground"})}catch(e){}})();`;

// The project each demo belongs to; its title is the demo's kicker and opens its case study.
const DEMO_PROJECT: Record<DemoId, string> = {
  search: "ecm",
  citation: "ecm",
  slo: "call-quality-scoring",
  queue: "call-quality-scoring",
};

export default async function FPage() {
  const content = await getContent();
  const { profile, featured, cards, automations, heroMetrics, skillGroups, timeline } = content;
  if (!profile.nickname) throw new Error("/f: profile.nickname is empty; the wordmark needs it");
  const wordmark = profile.nickname.toUpperCase();

  // Every "What's real" line is a verbatim bullet. A missing one fails the build rather than ship a demo
  // without its real result; DemoCard would otherwise hide the box.
  const real = realLines(featured);
  const missing = (Object.keys(real) as DemoId[]).filter((k) => !real[k]);
  if (missing.length) {
    throw new Error(`/f: no bullet starts with ${missing.map((k) => `"${REAL_STARTS[k]}"`).join(", ")} (Playground "What's real")`);
  }
  const projectOf = (demo: DemoId) => {
    const i = featured.findIndex((p) => p.slug === DEMO_PROJECT[demo]);
    if (i < 0) throw new Error(`/f: demo ${demo} needs featured project ${DEMO_PROJECT[demo]}`);
    return { project: featured[i], key: `featured:${i}` as CaseKey };
  };

  const bodies: Record<string, ReactNode> = {
    all: <AllBody featured={featured} cards={cards} title={sectionTitle("projects")} smaller={sectionTitle("smaller-projects")} />,
  };
  featured.forEach((p, i) => (bodies[`featured:${i}`] = <FeaturedBody project={p} />));
  cards.forEach((p, i) => (bodies[`card:${i}`] = <CardBody project={p} />));
  automations.forEach((a, i) => (bodies[`auto:${i}`] = <AutoBody automation={a} />));

  const cv = DOWNLOADS[0];
  const mailto = `mailto:${profile.email}`;

  const landing = (
    <>
      <section className="hero" id="home" aria-labelledby="hero-h1">
        <h1 className="sr-only" id="hero-h1">
          {profile.name}, {profile.title}
        </h1>
        <div className="hero-box">
          <p className="ghost" aria-hidden="true">
            {profile.title.split(" ").map((w) => (
              <span key={w}>{w.toUpperCase()}</span>
            ))}
          </p>
          <NetworkDot />
          <div className="portrait">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${IMG}/profile-cutout-640.webp`}
              srcSet={`${IMG}/profile-cutout-640.webp 640w, ${IMG}/profile-cutout-1280.webp 1280w`}
              sizes="(max-width: 679px) 82vw, 450px"
              alt={L.hero.portrait(profile.name)}
              width={640}
              height={767}
            />
          </div>
          <span className="sticker" aria-hidden="true">
            {wordmark}
          </span>
          <NameCard name={profile.name} title={profile.title} typed />
          <div className="hero-copy">
            <p className="tagline">{profile.tagline}</p>
            <p className="based">{D_LABELS.basedIn}</p>
            <div className="hero-cta">
              <a className="btn btn-primary btn-lg" href="#works">
                {L.works.eyebrow}
              </a>
              <a className="btn btn-secondary btn-lg" href={cv.href} download={cv.file}>
                {cv.button}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="about on-dark" id="about" aria-labelledby="about-h">
        <div className="oval top" aria-hidden="true" />
        <div className="about-body">
          <div className="col">
            <h2 className="text-h1" id="about-h">
              {D_LABELS.about}
            </h2>
            <p className="summary">{profile.summary}</p>
            <div className="skills">
              {skillGroups.map((g) => (
                <p key={g.title}>
                  <b>{g.title}</b>
                  {g.items.map((s) => (
                    <span key={s} className="chip-t">
                      {s}
                    </span>
                  ))}
                </p>
              ))}
            </div>
            <div className="about-foot">
              <ul className="tl">
                {timeline.map((t) => (
                  <li key={`${t.role}-${t.org}`}>
                    <b>{t.role}</b> · {t.org} · {t.period}
                    {t.note ? ` · ${t.note}` : ""}
                  </li>
                ))}
              </ul>
              <a className="cv-link" href={cv.href} download={cv.file}>
                <span>{cv.button}</span> <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
        </div>
        <div className="oval bottom" aria-hidden="true" />
      </section>

      <section className="sec" id="works" aria-labelledby="works-h">
        <div className="col">
          <div className="sec-head">
            <p className="eyebrow">{L.works.eyebrow}</p>
            <h2 className="sec-title" id="works-h">
              {sectionTitle("projects")}
            </h2>
          </div>
          <div className="rail">
            <ul className="track" aria-label={sectionTitle("projects")}>
              {featured.map((p, i) => (
                <li key={p.slug}>
                  <WorkCard project={p} openKey={`featured:${i}`} />
                </li>
              ))}
              {cards.map((p, i) => (
                <li key={p.slug}>
                  <WorkCard project={p} openKey={`card:${i}`} />
                </li>
              ))}
              <li>
                <ViewAllCard label={L.works.viewAll} />
              </li>
            </ul>
          </div>
          <RailControls prev={L.works.prev} next={L.works.next} />
        </div>
      </section>

      <section className="sec light" id="automation" aria-labelledby="auto-h">
        <div className="col">
          <div className="sec-head center">
            <h2 className="sec-title" id="auto-h">
              {sectionTitle("automation")}
            </h2>
            <p className="lead">{AUTOMATION_LEAD}</p>
          </div>
          <div className="rail">
            <ul className="track" aria-label={sectionTitle("automation")}>
              {automations.map((a, i) => (
                <li key={a.slug}>
                  <AutoCard automation={a} index={i} />
                </li>
              ))}
            </ul>
          </div>
          <RailControls prev={L.automation.prev} next={L.automation.next} />
        </div>
      </section>

      <section className="numbers on-dark" id="numbers" aria-labelledby="num-h">
        <Shapes />
        <div className="col">
          <h2 id="num-h">
            <span>{D_LABELS.numbers}</span>{" "}
            <span className="ring-arrow" aria-hidden="true">
              <ArrowDown />
            </span>
          </h2>
          <div className="metrics">
            {heroMetrics.map((m) => (
              <div key={m.value} className="metric">
                <p className="v">{m.value}</p>
                <p className="l">{m.label}</p>
                <Badge grade={m.grade} />
              </div>
            ))}
          </div>
          <p className="note">{D_LABELS.numbersNote}</p>
          <Legend />
        </div>
      </section>

      <section className="contact" id="contact" aria-labelledby="contact-h">
        <div className="col contact-grid">
          <div>
            <h2 id="contact-h">{sectionTitle("contact")}</h2>
            <div className="lines">
              <p>{profile.location}</p>
              <p>
                <a href={mailto}>{profile.email}</a>
              </p>
            </div>
            <div className="icons">
              <a href={mailto} aria-label={L.contact.email}>
                <svg viewBox="0 0 52 52" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
                  <rect x="5" y="11" width="42" height="30" rx="5" />
                  <path d="M7 14l19 14 19-14" />
                </svg>
              </a>
              <a href={profile.githubUrl} aria-label={L.contact.github} rel="noopener">
                <svg viewBox="0 0 52 52" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="26" cy="26" r="21" />
                  <path d="M20 44v-6c0-2 .5-3.5 2-4.5-6-.6-10-3-10-9.5 0-2.2.8-4 2-5.4-.3-1.4-.3-3.5.5-5 2.2 0 4 1 5.5 2.2a17 17 0 0 1 12 0C33.5 14.6 35.3 13.6 37.5 13.6c.8 1.5.8 3.6.5 5 1.2 1.4 2 3.2 2 5.4 0 6.5-4 8.9-10 9.5 1.5 1 2 2.5 2 4.5v6" />
                </svg>
              </a>
              {profile.linkedinUrl && (
                <a href={profile.linkedinUrl} aria-label={L.contact.linkedin} rel="noopener">
                  <svg viewBox="0 0 52 52" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="5" y="5" width="42" height="42" rx="8" />
                    <path d="M16 23v14M16 16v.5M24 37V23M24 29c0-4 2.5-6 6-6s6 2 6 6v8" />
                  </svg>
                </a>
              )}
            </div>
          </div>
          {/* The downloads come before Open source in the reading order, so the one-column layout (<= 1199px)
              shows them first; from 1200px Open source sits under the left column (f.css .oss). */}
          <div>
            <div className="actions">
              {DOWNLOADS.map((d) => (
                <a key={d.file} className="btn btn-pill" href={d.href} download={d.file}>
                  {d.label}
                </a>
              ))}
              <button className="btn btn-ghost btn-lg" type="button" data-copy-email="">
                {L.contact.copyEmail}
              </button>
            </div>
          </div>
          <div className="oss">
            <h3>{L.contact.openSource}</h3>
            <ul>
              {OPEN_SOURCE.map((r) => (
                <li key={r.repo}>
                  <a href={`${profile.githubUrl}/${r.repo}`} rel="noopener">
                    {r.repo}
                  </a>
                  <span>{r.about}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <footer className="col foot-note">
        <p>
          {!isPublicBuild && `${L.name} · `}
          {profile.name}
          {SHOW_GRADES && " · "}
          <Legend as="span" style={{ display: "inline-flex" }} />
        </p>
      </footer>
    </>
  );

  const demo = (n: number, id: DemoId, title: string, how: string, stage: ReactNode) => {
    const { project, key } = projectOf(id);
    return (
      <DemoCard key={id} n={n} id={id} title={title} how={how} project={project} openKey={key} real={real[id]}>
        {stage}
      </DemoCard>
    );
  };
  const playground = (
    <>
      <section className="pg-hero on-dark" aria-labelledby="pg-h">
        <Shapes petal={false} />
        <div className="col">
          {/* h2: the page's one h1 is the landing hero's; the Playground is a view of the same page */}
          <h2 id="pg-h">
            {P.title}{" "}
            <span className="ring-arrow" aria-hidden="true">
              <ArrowDown />
            </span>
          </h2>
          <p className="lead">{P.lead}</p>
          <Legend />
        </div>
      </section>
      <div className="col pg-grid">
        {demo(1, "search", P.search.title, P.search.how, <SearchDemo />)}
        {demo(2, "citation", P.citation.title, P.citation.how, <CitationDemo />)}
        {demo(3, "slo", P.slo.title, P.slo.how, <SloDemo />)}
        {demo(4, "queue", P.queue.title, P.queue.how, <QueueDemo />)}
      </div>
      {/* the way on from the end of the Playground: labels the owner already approved, no new sentence */}
      <div className="col pg-end">
        <a className="btn btn-secondary btn-lg" href="#home">
          {L.nav.home}
        </a>
        <a className="btn btn-secondary btn-lg" href="#contact">
          {L.nav.contact}
        </a>
        <a className="btn btn-primary btn-lg" href={cv.href} download={cv.file}>
          {cv.button}
        </a>
      </div>
    </>
  );

  return (
    <div className={`vf ${lexend.variable}`}>
      <a className="skip" href="#main">
        {L.skip}
      </a>
      <Shell
        wordmark={wordmark}
        email={profile.email}
        landing={landing}
        playground={playground}
        bodies={bodies}
      />
      <script dangerouslySetInnerHTML={{ __html: VIEW_BOOT }} />
    </div>
  );
}

function RailControls({ prev, next }: { prev: string; next: string }) {
  return (
    <div className="rail-ctl">
      <div className="bar" aria-hidden="true">
        <i />
      </div>
      <button className="round" type="button" aria-label={prev}>
        <Chevron dir={-1} />
      </button>
      <button className="round" type="button" aria-label={next}>
        <Chevron dir={1} />
      </button>
    </div>
  );
}

function DemoCard({
  n,
  id,
  title,
  how,
  project,
  openKey,
  real,
  children,
}: {
  n: number;
  id: DemoId;
  title: string;
  how: string;
  project: Project;
  openKey: CaseKey;
  real: { body: string; grade: "counted" | "estimated" } | null;
  children: ReactNode;
}) {
  const h = `pg${n}-h`;
  return (
    <article className="pg-card" aria-labelledby={h}>
      <p className="kicker">
        <span className="num" aria-hidden="true">
          {n}
        </span>
        <button type="button" data-open={openKey} aria-haspopup="dialog">
          {project.title}
        </button>
      </p>
      <h2 id={h}>{title}</h2>
      <p className="how">{how}</p>
      <DemoStage demo={id}>{children}</DemoStage>
      {real && (
        <p className="pg-real">
          <span className="k">{P.real}</span>
          <span>
            <Graded text={real.body} grade={real.grade} />
          </span>
        </p>
      )}
    </article>
  );
}
