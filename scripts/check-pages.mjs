// Browser checks for the built site (run against `npx wrangler dev`):
//   AC1 sections and counts, AC4 motion + reduced motion, AC6 demo captions, AC9 no horizontal scroll.
//   D stories: 6 projects in order, each told in 4 steps. D shows no grade badges at all (owner request after
//   the 2026-11-26 fact check); A-C keep them. D downloads: CV and resume buttons in the hero and in Contact,
//   and both PDFs (lib/downloads.json) are served.
//   With --pack <content-pack.md> (AC2 on /d): every text on /d that comes from the content pack (summary,
//   hero metrics and footnote, skill groups, stories, small cards, n8n) matches it word for word, and nothing
//   extra is shown.
//   F (the public home since decision f2-public-root, 2026-12-11; /f in the local build): landing sections and
//   counts, the Playground view, CV and resume downloads, demo captions, reduced motion, and on the public page
//   no "Prototype" in the title or the description, no "Prototype F2" label in the visible text, and no grade
//   badges (F-grades, as D-grades). F-share: the link preview (Open Graph and Twitter card, lib/share.json) points
//   at absolute URLs on the site, and the image is served by this build as a 1200x630 PNG without metadata.
//   F-polish (2026-12-16): one h1, a canonical link, og:image versioned by its hash, Back to top only after the
//   first screen, slider values with units; on the public build also robots.txt, sitemap.xml and the `_headers`
//   (immutable hashed files, CSP, no framing). No page may report a CSP violation.
//   F-roundA (2026-12-16, content-pack Round A): short card titles never cut at 1440 and 390 and the full title in
//   each dialog (with --pack: the short title of the pack's "Short card titles" table), one alt text per demo
//   screen, a tag per automation story, Contact without the experience rows and with LinkedIn and Open source,
//   the way on at the end of the Playground, and a logo name that starts with "FLUKE".
//   F-followup (2026-12-17, decision portfolio-em-roundA-followups): both hero buttons inside a 1440x780 and a
//   1440x900 window with the tagline under the ghost word, Numbers values on one line at 900, 1024 and 1145px,
//   the downloads before Open source in the one-column Contact (1199 and 390), and the last footer line clear of
//   Back to top at 390.
// Usage: node scripts/check-pages.mjs [base=http://localhost:8787] [--pack <content-pack.md>] [--public]
//   --public: the public build (default base :8788); F is checked at `/`, and /a-/d and /f are not opened.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { parsePack, parseShortTitles } from "./content-pack.mjs";

const DOWNLOADS = JSON.parse(await readFile(new URL("../lib/downloads.json", import.meta.url), "utf8"));
const SHARE = JSON.parse(await readFile(new URL("../lib/share.json", import.meta.url), "utf8"));

const argv = process.argv.slice(2);
const packAt = argv.indexOf("--pack");
const packPath = packAt >= 0 ? argv.splice(packAt, 2)[1] : undefined;
// --public: the public build (`npm run preview:public`, :8788) serves only design F, at `/`.
const pubAt = argv.indexOf("--public");
const isPublic = pubAt >= 0;
if (isPublic) argv.splice(pubAt, 1);
if (isPublic && packPath) {
  console.error("--pack compares design D, which the public build no longer has: run it against the local build (/d)");
  process.exit(2);
}
const base = argv[0] ?? (isPublic ? "http://localhost:8788" : "http://localhost:8787");
// with --pack, each Works card must show the short title that the content pack gives its full title
const shortTitles = packPath ? parseShortTitles(await readFile(packPath, "utf8")) : null;
const D = "/d";
const F = isPublic ? "/" : "/f";
const VARIANTS = isPublic ? [] : ["/a", "/b", "/c", "/d"];
const PAGES = isPublic ? [F] : ["/", ...VARIANTS, F];
// Where each page keeps its metric tiles and the summary paragraph. D moves both out of the hero
// (design/d-editorial.md section 6: metrics in "By the numbers", summary in "About").
const SCOPE = { [D]: { metrics: "#numbers", summary: "#about .summary" } };
const scopeOf = (route) => SCOPE[route] ?? { metrics: "#top", summary: "#top .summary" };
const results = [];
const check = (ac, route, name, ok, detail = "") => results.push({ ac, route, name, ok, detail });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function open(route, { width = 1440, height = 900, reduced = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    isMobile: width < 500,
    hasTouch: width < 500,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // a CSP that blocks one of the page's own scripts, fonts or images shows up here, not as a page error
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto(base + route, { waitUntil: "networkidle" });
  return { page, ctx, errors };
}

// Both PDFs of lib/downloads.json, fetched from the build: status, type, and the %PDF- magic bytes.
const servedPdfs = () =>
  Promise.all(DOWNLOADS.map(async ({ file: f }) => {
    const res = await fetch(new URL(`/${f}`, base));
    const head = Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString("latin1");
    return { f, status: res.status, type: res.headers.get("content-type"), pdf: head === "%PDF-" };
  }));

try {
  // ---- AC1: chooser + sections (public: no link to the prototypes or the chooser at all)
  {
    const { page, ctx } = await open("/");
    const links = await page.$$eval("a", (as) => as.map((a) => a.getAttribute("href")));
    if (isPublic) {
      const proto = links.filter((h) => /^\/[abcdf]?$/.test(h ?? ""));
      check("AC1", "/", "public: no links to /, /a, /b, /c, /d or /f", proto.length === 0, proto.join(" "));
    } else check("AC1", "/", `links to ${[...VARIANTS, F].join(" ")}`, [...VARIANTS, F].every((h) => links.includes(h)), links.join(" "));
    await ctx.close();
  }
  // ---- names: project titles name the work, not the real system or hardware (content-pack "Project names",
  // owner request 2026-11-26). Every heading and every project or card title on every page is checked; body
  // text may still name the tools.
  for (const route of PAGES) {
    const { page, ctx } = await open(route);
    const hits = await page.evaluate(() =>
      [...document.querySelectorAll("h1, h2, h3, h4, h5, h6, #projects article h3, #smaller-projects article h3, .feature-title")]
        .map((h) => h.textContent.trim())
        .filter((t) => /\b(ECM|DGX|B200|Surya)\b/i.test(t)),
    );
    const titles = await page.evaluate(() => document.querySelectorAll("#projects h3, #smaller-projects h3, #works .w-card h3").length);
    check("names", route, `no ECM, DGX, B200 or Surya in headings (${titles} project titles)`, hits.length === 0 && (route === "/" && !isPublic ? true : titles === 9), JSON.stringify(hits));
    await ctx.close();
  }

  for (const route of VARIANTS) {
    const { page, ctx, errors } = await open(route);
    const scope = scopeOf(route);
    const s = await page.evaluate((scope) => {
      const q = (sel) => document.querySelectorAll(sel).length;
      return {
        order: [...document.querySelectorAll("main > section[id]")].map((x) => x.id).join(" "),
        h1: document.querySelector("h1")?.textContent,
        heroMetrics: q(`${scope.metrics} [data-count-host]`),
        projects: q("#projects h3"),
        cards: q("#smaller-projects h3"),
        automation: q("#automation h3"),
        timeline: q("#experience li"),
        skills: document.querySelectorAll("#skills li").length || document.querySelectorAll("#skills .nowrap").length,
        contact: q("#contact dd"),
        mailto: q('#contact a[href^="mailto:"]'),
      };
    }, scope);
    // D shows the content pack's 4 skill groups (28 chips since Round A added MCP servers); A-C the flat list of 22
    const skills = route === D ? 28 : 22;
    // contact rows: email, GitHub, location; D adds the CV and resume downloads
    const contact = route === D ? 4 : 3;
    const ok =
      !!s.h1 && s.heroMetrics === 3 && s.projects === 6 && s.cards === 3 && s.automation === 4 &&
      s.timeline === 3 && s.skills === skills && s.contact === contact && s.mailto === 1;
    check("AC1", route, `hero, 3 metrics, 6 projects, 3 cards, 4 n8n, timeline, ${skills} skills, contact`, ok, JSON.stringify(s));
    if (route === D) {
      // owner's order (content-pack 2026-11-25): Projects -> n8n -> small cards -> Experience -> Contact
      const want = "top about numbers skills projects automation smaller-projects experience contact";
      check("AC1", route, "section order: numbers after About, then skills, projects, n8n, small cards", s.order === want, s.order);
    }

    // ---- flagship: the first project is ECM with 3 feature headings, each with graded bullets (none on D),
    // and it is visibly bigger than the second project card
    const flag = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("#projects h3")].map((h) => h.closest("article"));
      const first = cards[0];
      const feats = [...(first?.querySelectorAll(".feature") ?? [])].map((f) => ({
        title: f.querySelector("h4, h5")?.textContent?.trim(),
        bullets: f.querySelectorAll("li[data-disclosure]").length,
        badged: [...f.querySelectorAll("li[data-disclosure]")].filter((li) => li.querySelector(".badge[data-grade]")).length,
      }));
      const area = (el) => (el ? el.getBoundingClientRect().width * el.getBoundingClientRect().height : 0);
      const lead = first?.querySelector(".lead");
      return {
        lead: lead ? `${lead.querySelector(".lead-num")?.textContent} ${lead.querySelector(".badge")?.getAttribute("data-grade")}` : null,
        title: first?.querySelector("h3")?.textContent ?? "",
        feats,
        // D tells every project as a long story, so area says nothing there: the flagship instead sits in its
        // own frame with a larger title than the next story
        biggerThanNext: first?.classList.contains("story")
          ? first.classList.contains("flagship") && getComputedStyle(first).borderTopStyle === "solid" &&
            parseFloat(getComputedStyle(first.querySelector("h3")).fontSize) > parseFloat(getComputedStyle(cards[1].querySelector("h3")).fontSize)
          // A-C: the flagship class, a larger title and more area than the next card. (Until 2026-11-26 this
          // was "1.5x the next card's area"; that ratio was this script's own choice, not the spec's, and /a at
          // 1440 dropped to 1.46x when the evidence fix shortened ECM's Problem line and lengthened project 2.)
          : first.classList.contains("flagship") && area(first) > area(cards[1]) &&
            parseFloat(getComputedStyle(first.querySelector("h3")).fontSize) > parseFloat(getComputedStyle(cards[1].querySelector("h3")).fontSize),
        summaryBadge: !!first?.querySelector(".tile-summary .badge, .summary-line .badge, .card-summary .badge, p.muted .badge, .story-lead .badge"),
      };
    });
    check(
      "ECM",
      route,
      "flagship (ECM, titled Document archive AI) first, 3 features with headings and graded bullets, larger card",
      flag.title.startsWith("Document archive AI") && flag.feats.length === 3 &&
        flag.feats.every((f) => f.title && f.badged === (route === D ? 0 : f.bullets)) &&
        // bullets per feature as in content-pack.md (As of 2026-11-26): OCR 6, Search 6, Chat with data 6
        flag.feats.map((f) => f.bullets).join(",") === "6,6,6" &&
        flag.biggerThanNext && flag.summaryBadge === (route !== D) &&
        // C shows a big lead number cut from the first OCR bullet; it must be 67M+ with the counted grade (Round A)
        (route !== "/c" || flag.lead === "67M+ counted"),
      JSON.stringify(flag),
    );

    // ---- D stories: 6 projects, each with the 4 step headings in order, a Problem and an Impact paragraph,
    // Result bullets, a lazy cover with real width/height (CLS)
    if (route === D) {
      const st = await page.evaluate(() =>
        [...document.querySelectorAll("#projects article.story")].map((a) => ({
          slug: a.id.replace(/^project-/, ""),
          steps: [...a.querySelectorAll(":scope .step > h4")].map((h) => h.textContent).join(">"),
          problem: a.querySelector(".story-lead")?.textContent.trim().length ?? 0,
          impact: a.querySelector(".impact-box")?.textContent.trim().length ?? 0,
          approach: a.querySelectorAll(".step-approach li").length,
          result: a.querySelectorAll(".step-result li[data-disclosure]").length,

          imgs: [...a.querySelectorAll("img")].map((i) => `${i.loading}:${i.getAttribute("width")}x${i.getAttribute("height")}:${i.getAttribute("src").split("/").pop()}`),
        })),
      );
      const order = "ecm inference-finetuning-b200 call-quality-scoring document-extraction-pilot code-security-triage agentic-dw-chatbot";
      const okStories =
        st.map((x) => x.slug).join(" ") === order &&
        st.every((x) => x.steps === "Problem>Approach>Result>Impact" && x.problem > 0 && x.impact > 0 && x.approach > 0 && x.result > 0) &&
        st.every((x) => x.imgs.length > 0 && x.imgs.every((i) => /^lazy:\d+x\d+:(cover|spot)-[a-z-]+-\d+\.webp$/.test(i)));
      check("D-story", route, "6 stories in order, 4 steps each, Problem/Approach/Result/Impact filled, lazy sized images", okStories, JSON.stringify(st));

      // ---- D grades: no badge, no grade attribute, no legend and no grade words anywhere on the page; the
      // footnote under the numbers takes the legend's place
      const g = await page.evaluate(() => ({
        badges: document.querySelectorAll(".badge").length,
        dataGrade: document.querySelectorAll("[data-grade]").length,
        legend: document.querySelectorAll(".legend").length,
        words: (document.body.textContent.match(/✅|⚠️|\bestimated\b|counted from real data|read from docs/g) ?? []).length,
        footnote: document.querySelectorAll("#numbers .numbers-note").length,
      }));
      check("D-grades", route, `0 grade badges on the page (found ${g.badges}), footnote under the numbers`,
        g.badges === 0 && g.dataGrade === 0 && g.legend === 0 && g.words === 0 && g.footnote === 1, JSON.stringify(g));

      // ---- D downloads: the CV and resume buttons in the hero and in Contact download real PDFs under their names
      const dl = await page.evaluate(() =>
        [...document.querySelectorAll("a[download]")].map((a) => ({
          where: a.closest("#top") ? "hero" : a.closest("#contact") ? "contact" : "other",
          href: a.getAttribute("href"),
          download: a.getAttribute("download"),
        })),
      );
      const files = DOWNLOADS.map((d) => d.file);
      const served = await servedPdfs();
      const placed = ["hero", "contact"].every((w) =>
        files.every((f) => dl.some((d) => d.where === w && d.href === `/${f}` && d.download === f)));
      check("D-downloads", route, `CV and resume buttons in hero and contact (${dl.length} links), PDFs served`,
        placed && dl.length === 2 * files.length && served.every((s) => s.status === 200 && s.pdf && /pdf/.test(s.type ?? "")),
        JSON.stringify({ dl, served }));
    }

    // ---- AC2 (partial, A-C): numbers repeated in the hero summary carry the same badge as their metric tile
    if (route !== D) {
      const prose = await page.evaluate((scope) => {
        const p = document.querySelector(scope.summary);
        const tiles = new Map(
          [...document.querySelectorAll(`${scope.metrics} [data-count-host]`)].map((t) => [
            t.querySelector(".sr-only")?.textContent,
            t.querySelector(".badge")?.getAttribute("data-grade"),
          ]),
        );
        const tagged = [...(p?.querySelectorAll(".nowrap") ?? [])]
          .filter((n) => n.querySelector(".badge"))
          .map((n) => [n.firstChild?.textContent?.replace(/\u00a0/g, "").trim(), n.querySelector(".badge")?.getAttribute("data-grade")]);
        const repeated = [...tiles.keys()].filter((v) => v && new RegExp(`(^|\\s)${v.replace(/[.+]/g, "\\$&")}(?=[\\s.,]|$)`).test(p?.textContent ?? ""));
        return { repeated, tagged, ok: repeated.length > 0 && repeated.every((v) => tagged.some(([t, g]) => t === v && g === tiles.get(v))) };
      }, scope);
      check("AC2", route, `hero summary numbers carry badges (${prose.repeated.join(", ")})`, prose.ok, JSON.stringify(prose.tagged));
    }
    check("—", route, "no page errors", errors.length === 0, errors.join(" | "));

    // ---- AC6: every demo image sits in a figure whose caption is exact
    // (only storybook-public demo drawings need it; D uses generated covers and shows no demo image)
    const figs = await page.$$eval('img[src^="/demo/"]', (imgs) =>
      imgs.map((img) => img.closest("figure")?.querySelector(".demo-caption")?.textContent ?? null),
    );
    const wantDemo = route !== D;
    check(
      "AC6",
      route,
      wantDemo ? `all ${figs.length} demo images captioned` : "no demo images on this page (nothing to caption)",
      wantDemo ? figs.length > 0 && figs.every((c) => c === "Illustration · sample data") : figs.length === 0,
      "",
    );

    // ---- copy: the site speaks in first person; "owner" must not appear in visible text
    // (innerText = rendered text only: no class names, data-* attributes or hidden sr-only duplicates of it)
    const owner = await page.evaluate(() =>
      (document.body.innerText.match(/[^.\n]*\bowner\b[^.\n]*/gi) ?? []).map((t) => t.trim().slice(0, 90)),
    );
    check("copy", route, 'no "owner" in visible text', owner.length === 0, JSON.stringify(owner));

    // ---- D3: no testimonials or quotes attributed to anyone
    const quotes = await page.evaluate(() => ({
      blocks: document.querySelectorAll("main blockquote, main q, main cite, main figure figcaption cite").length,
      curly: (document.querySelector("main")?.textContent.match(/[“”«»]/g) ?? []).length,
    }));
    check("D3", route, "no quote blocks or quotation marks", quotes.blocks === 0 && quotes.curly === 0, JSON.stringify(quotes));

    // ---- AC4 (motion on): hero animation + a scroll-linked value that changes with scroll
    const hero = await page.evaluate(() => ({
      motionOk: document.documentElement.classList.contains("motion-ok"),
      cssAnims: document.getAnimations().length,
      canvas: !!document.querySelector(".hero-canvas canvas"),
      counted: [...document.querySelectorAll('#top [data-count]')].length,
    }));
    await page.waitForTimeout(2500);
    const canvasLater = await page.evaluate(() => !!document.querySelector(".hero-canvas canvas"));
    const heroOk = hero.motionOk && (hero.cssAnims > 0 || canvasLater || hero.counted > 0);
    check("AC4", route, "hero animation runs", heroOk, JSON.stringify({ ...hero, canvasLater }));

    const readP = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("[data-scrub], [data-gsap-scrub]")].map((el) => el.style.getPropertyValue("--p") || "-").join(","),
      );
    const before = await readP();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.45));
    await page.waitForTimeout(800);
    const mid = await readP();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(800);
    const end = await readP();
    check("AC4", route, "scroll-linked values change with scroll", before !== mid && mid !== end, `${before} | ${mid} | ${end}`);

    // ---- reduced motion switched on mid-visit stops motion
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(500);
    const stopped = await page.evaluate(() => ({
      motionOk: document.documentElement.classList.contains("motion-ok"),
      canvas: !!document.querySelector(".hero-canvas canvas"),
      running: document.getAnimations().filter((a) => a.playState === "running").length,
    }));
    check("AC4", route, "switching to reduce mid-visit stops motion", !stopped.motionOk && !stopped.canvas && stopped.running === 0, JSON.stringify(stopped));
    await ctx.close();
  }

  // ---- F: landing sections and counts (the same rows as D: 6 projects + 3 cards, 4 n8n, 3 metrics, 28 skills in
  // 4 groups, 3 timeline rows), downloads, demo captions, copy rules, and no "Prototype" on the public page
  {
    const { page, ctx, errors } = await open(F);
    const s = await page.evaluate(() => {
      const q = (sel) => document.querySelectorAll(sel).length;
      return {
        order: [...document.querySelectorAll("#landing > section[id]")].map((x) => x.id).join(" "),
        h1: document.querySelector("#landing h1")?.textContent.trim() ?? "",
        projects: q("#works .w-card h3"),
        viewAll: q("#works .w-card.end"),
        automation: q("#automation .a-card"),
        metrics: q("#numbers .metric"),
        skills: q("#about .chip-t"),
        groups: q("#about .skills > p"),
        timeline: q("#about .tl li"),
        mailto: q('#contact a[href^="mailto:"]'),
        playgroundHidden: document.getElementById("playground")?.hidden,
      };
    });
    const ok = !!s.h1 && s.projects === 9 && s.viewAll === 1 && s.automation === 4 && s.metrics === 3 &&
      s.skills === 28 && s.groups === 4 && s.timeline === 3 && s.mailto >= 1 && s.playgroundHidden === true;
    check("F", F, "landing: 9 project cards + View all, 4 n8n, 3 metrics, 28 skills in 4 groups, 3 timeline rows", ok, JSON.stringify(s));
    const order = "home about works automation numbers contact";
    check("F", F, "section order: home, about, works, automation, numbers, contact", s.order === order, s.order);

    const meta = await page.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content ?? "",
      robots: document.querySelector('meta[name="robots"]')?.content ?? "",
      // the page's own label ("Prototype F2"); a project whose status row says "prototype" is content, as on D
      label: (document.body.innerText.match(/[^\n]*\bprototype F\d*\b[^\n]*/gi) ?? []).map((t) => t.trim().slice(0, 90)),
    }));
    if (isPublic) {
      check("F", F, 'public: no "Prototype" in the title or the description, no "Prototype F2" label in the text; indexable',
        !/prototype/i.test(meta.title + meta.description) && meta.label.length === 0 && !/noindex/.test(meta.robots) && !!meta.title && !!meta.description,
        JSON.stringify(meta));
    }

    // ---- F-share: what Facebook, LINE and X read for the link preview. The URLs are absolute on the live site;
    // the image itself is fetched from this build (same path), since the live site may still serve the old build.
    const og = await page.evaluate(() => {
      const m = (k) => document.querySelector(`meta[property="${k}"], meta[name="${k}"]`)?.content ?? "";
      return {
        type: m("og:type"), url: m("og:url"), title: m("og:title"), description: m("og:description"),
        image: m("og:image"), width: m("og:image:width"), height: m("og:image:height"), alt: m("og:image:alt"),
        card: m("twitter:card"), twitterImage: m("twitter:image"),
      };
    });
    const onSite = (u) => URL.canParse(u) && new URL(u).origin === new URL(SHARE.site).origin;
    const want = SHARE.image;
    check("F-share", F, `og tags: type website, url ${new URL(F, SHARE.site).href}, title and description as the page, image absolute ${want.width}x${want.height} with alt`,
      og.type === "website" && URL.canParse(og.url) && new URL(og.url).href === new URL(F, SHARE.site).href &&
        og.title === meta.title && og.description === meta.description &&
        onSite(og.image) && new URL(og.image).pathname === `/${want.file}` &&
        og.width === String(want.width) && og.height === String(want.height) && !!og.alt,
      JSON.stringify(og));
    check("F-share", F, "twitter:card summary_large_image with the same image", og.card === "summary_large_image" && og.twitterImage === og.image,
      JSON.stringify({ card: og.card, image: og.twitterImage }));
    const ogRes = onSite(og.image) ? await fetch(new URL(new URL(og.image).pathname, base)) : null;
    const ogBytes = ogRes?.ok ? Buffer.from(await ogRes.arrayBuffer()) : Buffer.alloc(0);
    const im = ogBytes.length ? await sharp(ogBytes).metadata() : {};
    check("F-share", F, `image served: 200, PNG ${want.width}x${want.height}, <= ${want.maxBytes} bytes, no EXIF/ICC/XMP`,
      ogRes?.status === 200 && im.format === "png" && im.width === want.width && im.height === want.height &&
        ogBytes.length <= want.maxBytes && !im.exif && !im.icc && !im.xmp && !im.iptc && !im.comments?.length,
      JSON.stringify({ status: ogRes?.status, type: ogRes?.headers.get("content-type"), format: im.format, w: im.width, h: im.height, bytes: ogBytes.length }));

    // ---- F grades: like D-grades on the public page (no badge, grade attribute, legend or grade words anywhere,
    // including the hidden Playground view and every case-study dialog; the footnote under the numbers instead).
    // The local build keeps the badges for internal review.
    const grades = () =>
      page.evaluate(() => ({
        badges: document.querySelectorAll(".badge").length,
        dataGrade: document.querySelectorAll("[data-grade]").length,
        legend: document.querySelectorAll(".legend").length,
        words: (document.body.textContent.match(/✅|⚠️|\bestimated\b|counted from real data|read from docs/g) ?? []).length,
        footnote: document.querySelectorAll("#numbers .note").length,
      }));
    const g = await grades();
    const keys = await page.$$eval("[data-open]", (els) => [...new Set(els.map((e) => e.dataset.open))]);
    const inDialogs = [];
    for (const key of keys) {
      // the opener may sit outside the rail's visible part, and React may still be hydrating: click it from the
      // DOM until the dialog shows its body
      await page.waitForFunction((k) => {
        document.querySelector(`[data-open="${k}"]`)?.click();
        return !!document.querySelector("#case[open] .dlg-body > *");
      }, key, { polling: 250, timeout: 10000 });
      const d = await grades();
      const box = await page.evaluate(() => ({
        title: document.querySelector("#case [data-case-title]")?.textContent.trim() ?? "",
        alts: [...document.querySelectorAll("#case .case-fig img")].map((i) => i.alt),
        tag: document.querySelector("#case .meta .tag")?.textContent.trim() ?? "",
      }));
      inDialogs.push({ key, badges: d.badges, legend: d.legend, words: d.words, ...box });
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("#case[open]"));
    }
    const dialogsClean = inDialogs.every((d) => d.badges === 0 && d.legend === 0 && d.words === 0);

    // ---- F-roundA: each card's title attribute (the full title) is the title of the dialog it opens; the card shows
    // its short title; the 7 demo screens have 7 different alt texts; the 4 automation dialogs carry their own tag
    const cardsShown = await page.$$eval("#works .w-card h3[title]", (hs) =>
      hs.map((h) => ({ key: h.querySelector("button")?.dataset.open, full: h.getAttribute("title"), shown: h.textContent.trim() })));
    const titleOf = Object.fromEntries(inDialogs.map((d) => [d.key, d.title]));
    check("F-roundA", F, "9 cards show a short title (<= 26 chars); each dialog shows the card's full title",
      cardsShown.length === 9 && cardsShown.every((c) => c.shown.length <= 26 && c.full && titleOf[c.key] === c.full),
      JSON.stringify(cardsShown.filter((c) => c.shown.length > 26 || titleOf[c.key] !== c.full)));
    if (shortTitles) {
      const wrong = cardsShown.filter((c) => shortTitles.get(c.full?.replace(/\s+/g, " ")) !== c.shown.replace(/\s+/g, " "));
      check("F-roundA", F, `9 cards show the content pack's short title for their full title (${shortTitles.size} rows)`,
        cardsShown.length === 9 && wrong.length === 0, JSON.stringify(wrong));
    }
    const alts = inDialogs.flatMap((d) => d.alts);
    check("F-roundA", F, `demo screens: ${alts.length} images, all alt texts different and ending "Sample data."`,
      alts.length === 7 && new Set(alts).size === 7 && alts.every((a) => a.endsWith(" Sample data.")), JSON.stringify(alts.map((a) => a.slice(0, 40))));
    const tags = inDialogs.filter((d) => d.key.startsWith("auto:")).map((d) => d.tag);
    const cardTags = await page.$$eval("#automation .a-card .kicker", (ks) => ks.map((k) => k.textContent.trim()));
    check("F-roundA", F, "automation: 4 different tags, the same on card and dialog, none is n8n, no eyebrow",
      tags.length === 4 && new Set(tags).size === 4 && JSON.stringify(tags) === JSON.stringify(cardTags) && !tags.includes("n8n") &&
        (await page.$$eval("#automation .eyebrow", (e) => e.length)) === 0,
      JSON.stringify({ tags, cardTags }));
    const ra = await page.evaluate(() => ({
      numbers12: (document.getElementById("numbers")?.textContent.match(/12\/12/g) ?? []).length,
      rows: document.querySelectorAll("#contact .rows").length,
      linkedin: document.querySelectorAll('#contact .icons a[href*="linkedin.com/in/"][rel="noopener"]').length,
      oss: [...document.querySelectorAll("#contact .oss li a")].map((a) => a.getAttribute("href")),
      labels: [...document.querySelectorAll("#contact a[download]")].map((a) => a.textContent.trim()),
      pgEnd: [...document.querySelectorAll("#playground .pg-end a")].map((a) => a.getAttribute("href")),
      logo: (() => { const a = document.querySelector(".wordmark"); return { name: a?.getAttribute("aria-label") ?? "", text: a?.textContent.trim() ?? "" }; })(),
    }));
    check("F-roundA", F, "Numbers without 12/12; Contact: no experience rows, LinkedIn, 4 open-source repos, labelled downloads",
      ra.numbers12 === 0 && ra.rows === 0 && ra.linkedin === 1 && ra.oss.length === 4 &&
        ra.oss.every((h) => /^https:\/\/github\.com\/fluke-suphanut\/[a-z0-9-]+$/.test(h ?? "")) &&
        DOWNLOADS.every((d) => ra.labels.includes(d.label)),
      JSON.stringify({ ...ra, pgEnd: undefined, logo: undefined }));
    check("F-roundA", F, "end of the Playground links Home, Contact and the CV; the logo's name starts with its text",
      JSON.stringify(ra.pgEnd) === JSON.stringify(["#home", "#contact", `/${DOWNLOADS[0].file}`]) && !!ra.logo.text && ra.logo.name.startsWith(ra.logo.text),
      JSON.stringify({ pgEnd: ra.pgEnd, logo: ra.logo }));
    if (isPublic) {
      check("F-grades", F, `0 grade badges on the page and in ${keys.length} dialogs (found ${g.badges}), footnote under the numbers`,
        g.badges === 0 && g.dataGrade === 0 && g.legend === 0 && g.words === 0 && g.footnote === 1 && keys.length > 0 && dialogsClean,
        JSON.stringify({ ...g, dialogs: inDialogs.filter((d) => d.badges || d.legend || d.words) }));
    } else {
      check("F-grades", F, `local build keeps the badges (${g.badges}) and the legend (${g.legend})`, g.badges > 0 && g.legend > 0 && g.footnote === 1, JSON.stringify(g));
    }

    // CV in the hero and in About, CV and resume in Contact; every link downloads a served PDF under its own name
    const dl = await page.evaluate(() =>
      [...document.querySelectorAll("a[download]")].map((a) => ({
        where: a.closest("#home") ? "hero" : a.closest("#about") ? "about" : a.closest("#contact") ? "contact" : "other",
        href: a.getAttribute("href"),
        download: a.getAttribute("download"),
      })),
    );
    const files = DOWNLOADS.map((d) => d.file);
    const served = await servedPdfs();
    const placed =
      ["hero", "about"].every((w) => dl.some((d) => d.where === w && d.download === files[0])) &&
      files.every((f) => dl.some((d) => d.where === "contact" && d.download === f)) &&
      dl.every((d) => d.href === `/${d.download}` && files.includes(d.download));
    check("F-downloads", F, `CV in hero and About, CV and resume in Contact (${dl.length} links), PDFs served`,
      placed && served.every((x) => x.status === 200 && x.pdf && /pdf/.test(x.type ?? "")), JSON.stringify({ dl, served }));

    // the drawings of sample-data screens on the smaller project cards (public/d/f-card-*) carry the caption
    const caps = await page.$$eval('img[src^="/d/f-card-"]', (imgs) => imgs.map((img) => img.closest(".img")?.querySelector(".cap")?.textContent ?? null));
    check("AC6", F, `all ${caps.length} card illustrations captioned`, caps.length > 0 && caps.every((c) => c === "Illustration · sample data"), JSON.stringify(caps));

    const owner = await page.evaluate(() => (document.body.innerText.match(/[^.\n]*\bowner\b[^.\n]*/gi) ?? []).map((t) => t.trim().slice(0, 90)));
    check("copy", F, 'no "owner" in visible text', owner.length === 0, JSON.stringify(owner));
    // The Playground's search demo quotes lines of made-up sample documents (prototype F2 copy, approved
    // 2026-12-11); D3 is about quotes attributed to people, so those result lines are left out.
    const quotes = await page.evaluate(() => {
      const main = document.querySelector("main")?.cloneNode(true);
      main?.querySelectorAll("#playground .pg-results").forEach((el) => el.remove());
      return {
        blocks: main?.querySelectorAll("blockquote, q, cite, figure figcaption cite").length ?? 0,
        curly: (main?.textContent.match(/[“”«»]/g) ?? []).length,
      };
    });
    check("D3", F, "no quote blocks or quotation marks (search demo results aside)", quotes.blocks === 0 && quotes.curly === 0, JSON.stringify(quotes));
    const anims = await page.evaluate(() => document.getAnimations().length);
    check("AC4", F, "hero animation runs", anims > 0, `${anims} animations`);
    check("—", F, "no page errors", errors.length === 0, errors.join(" | "));

    // ---- F-polish: one h1 in the whole document (the Playground title is an h2), the canonical URL, og:image
    // carrying ?v=<first 8 hex of its sha256>, slider values spoken with units, button names without " :"
    const pol = await page.evaluate(() => ({
      h1: document.querySelectorAll("h1").length,
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? "",
      sliders: [...document.querySelectorAll('#playground input[type="range"]')].map((r) => r.getAttribute("aria-valuetext") ?? ""),
      names: [...document.querySelectorAll("button[aria-label], a[aria-label]")].map((b) => b.getAttribute("aria-label")).filter((n) => / :/.test(n)),
    }));
    check("F-polish", F, "one h1 on the page", pol.h1 === 1, JSON.stringify(pol.h1));
    check("F-polish", F, `canonical ${new URL(F, SHARE.site).href}`, pol.canonical === new URL(F, SHARE.site).href, pol.canonical);
    const v = onSite(og.image) ? new URL(og.image).searchParams.get("v") : null;
    const ogHash = createHash("sha256").update(ogBytes).digest("hex").slice(0, 8);
    check("F-polish", F, "og:image is versioned by the served image's hash", !!v && v === ogHash, JSON.stringify({ v, ogHash }));
    check("F-polish", F, "both sliders have aria-valuetext with a unit", pol.sliders.length === 2 && pol.sliders.every((t) => /\d calls/.test(t)), JSON.stringify(pol.sliders));
    check("F-polish", F, 'no accessible name with a space before ":"', pol.names.length === 0, JSON.stringify(pol.names));
    const csp = await page.evaluate(() => window.__cspViolations);
    check("F-polish", F, "no CSP violation on the page or in its dialogs", csp.length === 0, JSON.stringify(csp));
    await ctx.close();
  }
  // ---- F-polish: Back to top is absent at the top of each view and appears after one screen of scrolling
  for (const [hash, width] of [["", 1440], ["", 390], ["#playground", 1440]]) {
    const { page, ctx } = await open(F + hash, { width });
    const at = async () => page.evaluate(() => ({ y: Math.round(scrollY), fab: !!document.getElementById("fab") }));
    const top = await at();
    await page.evaluate(() => scrollTo(0, innerHeight * 1.5));
    await page.waitForFunction(() => !!document.getElementById("fab"), null, { timeout: 3000 }).catch(() => {});
    const down = await at();
    check("F-polish", F + hash, `Back to top hidden at the top, shown after one screen (${width})`, !top.fab && down.fab, JSON.stringify({ top, down }));
    await ctx.close();
  }
  // ---- F-roundA: no card title is cut (the 2-line clamp hides the rest) at 1440 or 390
  for (const width of [1440, 390]) {
    const { page, ctx } = await open(F, { width });
    const cut = await page.$$eval("#works .w-card h3 button", (bs) =>
      bs.filter((b) => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim()));
    const n = await page.$$eval("#works .w-card h3 button", (bs) => bs.length);
    check("F-roundA", F, `card titles cut: ${cut.length} of ${n} at ${width}`, n === 9 && cut.length === 0, JSON.stringify(cut));
    await ctx.close();
  }
  // ---- F-roundA: Contact from the end of the Playground opens the landing page at the Contact section
  {
    const { page, ctx } = await open(F + "#playground", { reduced: true });
    await page.click("#playground .pg-end a[href='#contact']");
    await page.waitForFunction(() => !document.getElementById("landing")?.hidden, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(600);
    const at = await page.evaluate(() => Math.round(document.getElementById("contact")?.getBoundingClientRect().top ?? -1));
    check("F-roundA", F + "#playground", `Contact link lands on #contact (top ${at} px)`, at >= 0 && at < 200, String(at));
    await ctx.close();
  }
  // ---- F-followup: the hero buttons fit a laptop window, and the tagline starts under the ghost word's line box
  for (const [width, height] of [[1440, 780], [1440, 900]]) {
    const { page, ctx } = await open(F, { width, height });
    const h = await page.evaluate(() => {
      const b = [...document.querySelectorAll(".hero-cta a")].map((a) => a.getBoundingClientRect());
      const ghost = [...document.querySelectorAll(".hero .ghost span")].pop()?.getBoundingClientRect();
      return { n: b.length, top: Math.round(Math.min(...b.map((r) => r.top))), bottom: Math.round(Math.max(...b.map((r) => r.bottom))),
        ghostEnd: Math.round(ghost?.bottom ?? -1), tagline: Math.round(document.querySelector(".hero .tagline")?.getBoundingClientRect().top ?? -1) };
    });
    check("F-followup", F, `hero buttons inside ${width}x${height} (bottom ${h.bottom}), tagline under the ghost word`,
      h.n === 2 && h.top >= 0 && h.bottom <= height && h.ghostEnd > 0 && h.tagline >= h.ghostEnd, JSON.stringify(h));
    await ctx.close();
  }
  // ---- F-followup: each Numbers value stays on one line where the three columns are narrowest
  for (const width of [900, 1024, 1145]) {
    const { page, ctx } = await open(F, { width });
    const v = await page.$$eval("#numbers .metric .v", (vs) => vs.map((e) => ({
      v: e.textContent.trim(), lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) })));
    check("F-followup", F, `Numbers: ${v.length} values on one line at ${width}`, v.length === 3 && v.every((x) => x.lines === 1), JSON.stringify(v));
    await ctx.close();
  }
  // ---- F-followup: in the one-column Contact the CV and resume buttons come before Open source
  for (const width of [1199, 390]) {
    const { page, ctx } = await open(F, { width });
    const y = await page.evaluate(() => ({
      actions: Math.round(document.querySelector("#contact .actions")?.getBoundingClientRect().top ?? -1),
      oss: Math.round(document.querySelector("#contact .oss")?.getBoundingClientRect().top ?? -1) }));
    check("F-followup", F, `Contact: downloads above Open source at ${width}`, y.actions >= 0 && y.oss > y.actions, JSON.stringify(y));
    await ctx.close();
  }
  // ---- F-followup: at the end of the page Back to top leaves the footer text readable (390)
  {
    const { page, ctx } = await open(F, { width: 390, height: 844 });
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await page.waitForFunction(() => !!document.getElementById("fab"), null, { timeout: 3000 }).catch(() => {});
    const hit = await page.evaluate(() => {
      const f = document.getElementById("fab")?.getBoundingClientRect();
      if (!f) return "no Back to top";
      const rg = document.createRange();
      rg.selectNodeContents(document.querySelector(".foot-note"));
      return [...rg.getClientRects()].some((b) => b.right > f.left && b.left < f.right && b.bottom > f.top && b.top < f.bottom) ? "covered" : "clear";
    });
    check("F-followup", F, `footer text clear of Back to top at 390 (${hit})`, hit === "clear", hit);
    await ctx.close();
  }
  // ---- F-polish (public build): robots.txt and sitemap.xml are the site's own; `_headers` is served
  if (isPublic) {
    const get = async (p) => {
      const r = await fetch(new URL(p, base));
      return { status: r.status, text: await r.text(), h: r.headers };
    };
    const robots = await get("/robots.txt");
    const sitemap = await get("/sitemap.xml");
    const home = await get("/");
    const chunk = home.text.match(/\/_next\/static\/[^"]+\.js/)?.[0];
    const asset = chunk ? await get(chunk) : null;
    const sitemapUrl = new URL("/sitemap.xml", SHARE.site).href;
    check("F-polish", "/", "robots.txt allows the site and names the sitemap",
      robots.status === 200 && /User-Agent: \*\nAllow: \//i.test(robots.text) && robots.text.includes(`Sitemap: ${sitemapUrl}`), JSON.stringify(robots.text));
    // the same URL as the canonical link and og:url (Next writes `/` as the bare origin)
    check("F-polish", "/", "sitemap.xml lists the home page", sitemap.status === 200 && sitemap.text.includes(`<loc>${SHARE.site}</loc>`), sitemap.text.slice(0, 200));
    const cspHeader = home.h.get("content-security-policy") ?? "";
    check("F-polish", "/", "headers: CSP with script hashes and frame-ancestors 'none', X-Frame-Options DENY, Permissions-Policy",
      /script-src 'self' 'sha256-/.test(cspHeader) && !/script-src[^;]*unsafe-inline/.test(cspHeader) && /frame-ancestors 'none'/.test(cspHeader) &&
        home.h.get("x-frame-options") === "DENY" && /camera=\(\)/.test(home.h.get("permissions-policy") ?? ""),
      JSON.stringify({ csp: cspHeader.slice(0, 120), xfo: home.h.get("x-frame-options"), pp: home.h.get("permissions-policy") }));
    check("F-polish", "/", "hashed /_next/static files: Cache-Control immutable for a year",
      /max-age=31536000/.test(asset?.h.get("cache-control") ?? "") && /immutable/.test(asset?.h.get("cache-control") ?? ""), JSON.stringify({ chunk, cc: asset?.h.get("cache-control") }));
  }
  // ---- F views: #playground opens the four demos at the top of the page; the retired #system opens the landing page
  for (const [hash, view] of [["#playground", "playground"], ["#system", "landing"]]) {
    const { page, ctx, errors } = await open(F + hash);
    const v = await page.evaluate(() => ({
      landing: !document.getElementById("landing")?.hidden,
      playground: !document.getElementById("playground")?.hidden,
      demos: document.querySelectorAll("#playground .pg-card").length,
      real: document.querySelectorAll("#playground .pg-real").length,
      system: !!document.getElementById("system"),
      y: scrollY,
    }));
    const ok = v[view] && !v[view === "landing" ? "playground" : "landing"] && !v.system && v.y === 0 &&
      v.demos === 4 && v.real === 4 && errors.length === 0;
    check("F", F + hash, `opens the ${view} view at the top (4 demos, each with its real result)`, ok, JSON.stringify({ ...v, errors }));
    await ctx.close();
  }

  // ---- AC2 on /d against the content pack (only with --pack)
  if (packPath) {
    const pack = parsePack(await readFile(packPath, "utf8"));
    const { page, ctx } = await open(D, { reduced: true });
    const dom = await page.evaluate(() => {
      // visible text only; all whitespace dropped so list markup and line breaks do not matter
      const txt = (el) => (el ? el.textContent.replace(/\s+/g, "") : null);
      return {
        summary: txt(document.querySelector("#about .summary")),
        footnote: txt(document.querySelector("#numbers .numbers-note")),
        metrics: [...document.querySelectorAll("#numbers [data-count-host]")].map((m) => [txt(m.querySelector(".sr-only")), txt(m.querySelector(".metric-label"))]),
        skills: [...document.querySelectorAll("#skills .skill-area")].map((g) => [txt(g.querySelector("h3")), [...g.querySelectorAll("li")].map(txt)]),
        projects: [...document.querySelectorAll("#projects article.story")].map((a) => ({
          title: txt(a.querySelector("h3")),
          status: txt(a.querySelector(".status"))?.replace(/^Flagship/, ""),
          problem: txt(a.querySelector(".story-lead")),
          // every Approach line (lead, item, sub-item, closing paragraph); an item's sub-list is compared as
          // separate lines, so it is cut off before reading the item's own text
          approach: [...a.querySelectorAll(".step-approach .approach > p, .step-approach .approach-list > li, .step-approach .approach-sub > li")].map((el) => {
            const c = el.cloneNode(true);
            c.querySelectorAll(".approach-sub").forEach((x) => x.remove());
            return txt(c);
          }),
          features: [...a.querySelectorAll(".feature-title")].map(txt),
          result: [...a.querySelectorAll(".step-result li[data-disclosure]")].map(txt),
          impact: txt(a.querySelector(".impact-box")),
        })),
        automationLead: txt(document.querySelector("#automation .auto-lead")),
        automations: [...document.querySelectorAll("#automation article.story-card")].map((a) => ({
          title: txt(a.querySelector("h3")),
          bullets: [...a.querySelectorAll("li[data-disclosure]")].map(txt),
        })),
        cards: [...document.querySelectorAll("#smaller-projects article.small-card")].map((a) => ({
          title: txt(a.querySelector("h3")),
          status: txt(a.querySelector(".status")),
          bullets: [...a.querySelectorAll("li[data-disclosure]")].map(txt),
        })),
      };
    });
    await ctx.close();
    // D shows text only, so the pack's grades (provenance) are left out of the comparison
    const text = (line) => line?.[0] ?? null;
    // card lines are list fragments in the pack; the site capitalises them and ends them with a full stop
    const frag = (t) => t?.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase()) ?? null;
    const diffs = [];
    const eq = (where, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push(`${where}: site ${JSON.stringify(a)} vs pack ${JSON.stringify(b)}`); };
    eq("summary", dom.summary, pack.summary);
    eq("footnote", dom.footnote, pack.footnote);
    eq("hero metrics", dom.metrics, pack.metrics.map(([v, l]) => [v, l]));
    eq("skills", dom.skills, pack.skills);
    eq("project count", dom.projects.length, pack.projects.length);
    pack.projects.forEach((pp, i) => {
      const dp = dom.projects[i] ?? {};
      const want = {
        title: pp.title, status: pp.status, problem: text(pp.problem), approach: pp.approach.map(text),
        features: pp.features, result: pp.result.map(text), impact: text(pp.impact),
      };
      for (const k of Object.keys(want)) eq(`${pp.title.slice(0, 12)} ${k}`, dp[k], want[k]);
    });
    eq("n8n intro", dom.automationLead, pack.automationLead);
    eq("n8n count", dom.automations.length, pack.automations.length);
    pack.automations.forEach((pa, i) => eq(`n8n ${pa.title.slice(0, 12)}`, dom.automations[i], { title: pa.title, bullets: pa.bullets.map(text) }));
    eq("card count", dom.cards.length, pack.cards.length);
    pack.cards.forEach((pc, i) => {
      const dc = dom.cards[i] ?? { bullets: [] };
      eq(`card ${pc.title.slice(0, 12)}`, { ...dc, bullets: dc.bullets.map(frag) }, { title: pc.title, status: pc.status, bullets: pc.bullets.map((b) => frag(text(b))) });
    });
    check("AC2", D, "summary, metrics, footnote, skills, stories, n8n and cards match content-pack word for word", diffs.length === 0, `${diffs.length} differences\n      ${diffs.slice(0, 6).join("\n      ")}`);
  }

  // ---- AC4 (reduced from the start): nothing moves, all content readable, final numbers in place
  for (const route of [...VARIANTS, F]) {
    const { page, ctx } = await open(route, { reduced: true });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const hidden = [...document.querySelectorAll("main *")].filter((el) => {
        const cs = getComputedStyle(el);
        return el.textContent.trim() && el.children.length === 0 && !el.closest(".sr-only") && (cs.opacity === "0" || cs.visibility === "hidden");
      }).length;
      const numbersFinal = [...document.querySelectorAll("[data-count]")].every((el) => el.textContent === el.nextElementSibling?.textContent || el.closest(".lead"));
      return {
        motionOk: document.documentElement.classList.contains("motion-ok"),
        canvas: !!document.querySelector("canvas"),
        animations: document.getAnimations().length,
        hiddenTextNodes: hidden,
        numbersFinal,
      };
    });
    const ok = !r.motionOk && !r.canvas && r.animations === 0 && r.hiddenTextNodes === 0 && r.numbersFinal;
    check("AC4", route, "reduced motion: no animation, all text visible", ok, JSON.stringify(r));
    await ctx.close();
  }

  // ---- D4 / AC a11y: the skip link, once focused, must be readable (text vs its own background >= 4.5:1).
  // Its colours come from --focus / --on-focus; a variant rule like `.vX a { color }` can silently override them.
  for (const route of [...VARIANTS, F]) {
    const { page, ctx } = await open(route, { reduced: true });
    await page.keyboard.press("Tab"); // the skip link is the first focusable element
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      const rgb = (c) => (c.match(/[\d.]+/g) ?? []).map(Number);
      const lum = ([r, g, b]) => {
        const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      // first non-transparent background at or above the link
      let n = el, bg = "rgba(0, 0, 0, 0)";
      while (n && (bg = getComputedStyle(n).backgroundColor) && (rgb(bg)[3] === 0 || bg === "transparent")) n = n.parentElement;
      const fg = getComputedStyle(el).color;
      const [l1, l2] = [lum(rgb(fg)), lum(rgb(bg))].sort((a, b) => b - a);
      const rect = el.getBoundingClientRect();
      return { isSkip: el.classList.contains("skip-link") || (el.classList.contains("skip") && !!el.closest(".vf")), fg, bg, ratio: +((l1 + 0.05) / (l2 + 0.05)).toFixed(2), onScreen: rect.top >= 0 && rect.bottom <= innerHeight };
    });
    check("D4", route, `focused skip link contrast ${r.ratio}:1 (>= 4.5)`, r.isSkip && r.onScreen && r.ratio >= 4.5, JSON.stringify(r));
    await ctx.close();
  }

  // ---- AC9: no horizontal scroll at 375 and 1440
  for (const width of [375, 1440]) {
    for (const route of PAGES) {
      const { page, ctx } = await open(route, { width });
      await page.waitForTimeout(500);
      const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      check("AC9", route, `no horizontal scroll at ${width}`, w[0] <= w[1], `${w[0]} / ${w[1]}`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}

for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.ac.padEnd(4)} ${r.route.padEnd(3)} ${r.name}${r.ok ? "" : `  ${r.detail}`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
