// Design system view of /f (#system), linked from the footer. Internal reference page: its table labels and Thai
// notes are documentation of f.css, not site copy, so they live here rather than in lib/copy.ts.
// Colours, type sizes, spacing and breakpoints are read from f.css at build time, so the page can never show
// a value the stylesheet does not use. The prototype measured the same values in the browser.
import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Fragment, type ReactNode } from "react";
import type { Content } from "@/lib/content";
import { AUTOMATION_LEAD, CAPTION, D_LABELS, DOWNLOADS, F_LABELS, GRADE_TEXT, sectionTitle } from "@/lib/copy";
import { EvidenceBadge } from "@/components/shared";
import Frames from "./frames";
import { AutoCard, Download, ErrorIcon, Info, Legend, NameCard, NetworkDot, WorkCard } from "./parts";

const CSS = readFileSync(path.join(process.cwd(), "app/f/f.css"), "utf8");
const TOKENS = new Map([...CSS.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const TYPE = new Map(
  [...CSS.matchAll(/\.vf \.(text-[a-z]+\d) \{ font-size: (\d+)px; font-weight: (\d+);/g)].map((m) => [m[1], `${m[2]}px / ${m[3]}`]),
);

function token(name: string): string {
  const v = TOKENS.get(name);
  if (!v) throw new Error(`/f design system: --${name} is not defined in f.css`);
  return v.toUpperCase();
}
function hexLum(h: string) {
  const c = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a: string, b: string) {
  const [x, y] = [hexLum(a), hexLum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
const INK = "#0E0E0E";
const WHITE = "#FFFFFF";

function Swatch({ name }: { name: string }) {
  const hex = token(name);
  const ri = ratio(INK, hex);
  const rw = ratio(WHITE, hex);
  const fg = ri >= rw ? INK : WHITE;
  return (
    <div className="sw">
      <span className="sw-color" style={{ background: hex, color: fg }}>
        Aa
      </span>
      <b>{name}</b>
      <span>{hex}</span>
      <span>
        {fg === INK ? "ink" : "white"} on it {Math.max(ri, rw).toFixed(2)}:1
      </span>
    </div>
  );
}

const STEPS9 = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const STEPS3 = [300, 500, 700];
const scale = (n: string, s: number[]) => s.map((x) => `color-${n}-${x}`);
const COLOR_GROUPS: [string, string[]][] = [
  ["Primary", scale("primary", STEPS9)],
  ["Secondary", scale("secondary", STEPS9)],
  ["Accent 01", scale("accent-01", STEPS9)],
  ["Accent 02", scale("accent-02", STEPS9)],
  ["Accent 03", scale("accent-03", STEPS9)],
  ["Neutral", scale("neutral", STEPS9)],
  ["Grey", scale("grey", STEPS9)],
];
const FEW_GROUPS: [string, string[]][] = [
  ["Warning / Success / Danger", [...scale("warning", STEPS3), ...scale("success", STEPS3), ...scale("danger", STEPS3)]],
  [
    "Page tokens",
    ["bg", "bg-light", "ink", "card", "card-light", "btn-dark", "lime", "coral", "sky", "sage", "pink", "sun", "text-muted-ref", "text-muted", "color-black", "color-white"],
  ],
];

function Table({ head, children, widths }: { head: string[]; children: ReactNode; widths?: (string | undefined)[] }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} style={widths?.[i] ? { width: widths[i] } : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Btn({ cls, label, icon, dis }: { cls: string; label: string; icon?: "with" | "only"; dis?: boolean }) {
  return (
    <button
      type="button"
      className={`btn ${cls}${icon === "only" ? " btn-icon" : ""}`}
      tabIndex={-1}
      disabled={dis}
      aria-label={icon === "only" ? label : undefined}
    >
      {icon && <Download />}
      {icon === "only" ? null : label}
    </button>
  );
}

export default function System({ content }: { content: Content }) {
  const { profile: P, featured: F, cards, automations, skillGroups, heroMetrics } = content;
  const muted = token("text-muted");
  const ref = token("text-muted-ref");
  const accent = token("color-primary-800");
  const bg = token("bg");
  const card = token("card");
  const cv = DOWNLOADS[0].button;
  const typeGroups: [string, [string, string, string][]][] = [
    ["Header", [["H1", "text-h1", D_LABELS.about], ["H2", "text-h2", sectionTitle("projects")], ["H3", "text-h3", P.title], ["H4", "text-h4", F[2].title], ["H5", "text-h5", sectionTitle("automation")], ["H6", "text-h6", automations[1].title], ["H7", "text-h7", skillGroups[0].title]]],
    ["Sub Header", [["SH1", "text-sh1", P.nickname ?? P.name], ["SH2", "text-sh2", D_LABELS.numbers], ["SH3", "text-sh3", P.title], ["SH4", "text-sh4", F[0].title], ["SH5", "text-sh5", D_LABELS.basedIn], ["SH6", "text-sh6", F[5].title], ["SH7", "text-sh7", P.location]]],
    ["Paragraph", [["P1", "text-p1", P.tagline], ["P2", "text-p2", F[3].story?.impact.body ?? ""], ["P3", "text-p3", AUTOMATION_LEAD], ["P4", "text-p4", D_LABELS.numbersNote], ["P5", "text-p5", heroMetrics[1].label], ["P6", "text-p6", CAPTION], ["P7", "text-p7", P.education]]],
    ["Button", [["B1", "text-b1", cv], ["B2", "text-b2", F_LABELS.automation.readStory], ["B3", "text-b3", F_LABELS.contact.copyEmail], ["B4", "text-b4", F_LABELS.works.eyebrow], ["B5", "text-b5", F_LABELS.designSystem]]],
    ["Form", [["F1", "text-f1", F_LABELS.contact.education], ["F2", "text-f2", P.education], ["F3", "text-f3", F_LABELS.contact.email], ["F4", "text-f4", P.email], ["F5", "text-f5", GRADE_TEXT.counted.short], ["F6", "text-f6", GRADE_TEXT.estimated.long]]],
  ];
  const kinds: [string, string, string][] = [
    ["Primary", "btn-primary", cv],
    ["Secondary", "btn-secondary", F_LABELS.automation.readStory],
    ["Link", "btn-link", F_LABELS.works.eyebrow],
    ["Ghost", "btn-ghost", F_LABELS.contact.copyEmail],
  ];
  const fields: [string, string, { value: string; readOnly?: boolean; invalid?: boolean }, ReactNode][] = [
    ["Default", "", { value: P.email }, <><Info /><span>{F_LABELS.contact.email}</span></>],
    ["Focus", "is-focus", { value: P.location }, <><Info /><span>Location</span></>],
    ["Read-only", "", { value: P.education, readOnly: true }, <><Info /><span>{F_LABELS.contact.education}</span></>],
    ["Error", "", { value: "meeyindee.s@", invalid: true }, <><ErrorIcon /><span>Enter a full email address.</span></>],
  ];
  const caption = { marginBottom: 8 };

  return (
    <div className="col">
      <div className="ds-intro">
        <p className="eyebrow">{F_LABELS.name}</p>
        <h1 className="text-h1">{F_LABELS.designSystem}</h1>
        <p lang="th">
          ชุด token ที่หน้า landing ใช้ ค่าสี ขนาด และระยะตามเว็บอ้างอิง ส่วนชื่อ class ตัวอย่าง และเนื้อหาเป็นของเรา จุดที่ปรับเพื่อให้ผ่าน contrast AA ระบุไว้ใต้ตารางสี
        </p>
        <Legend style={{ marginTop: "var(--space-4)" }} />
      </div>

      <section className="ds-sec" id="ds-color" aria-labelledby="ds-color-h">
        <h2 id="ds-color-h">Color</h2>
        {COLOR_GROUPS.map(([t, toks]) => (
          <Fragment key={t}>
            <h3>{t}</h3>
            <div className="swatches">{toks.map((n) => <Swatch key={n} name={n} />)}</div>
          </Fragment>
        ))}
        {FEW_GROUPS.map(([t, toks]) => (
          <Fragment key={t}>
            <h3>{t}</h3>
            <div className="swatches few">{toks.map((n) => <Swatch key={n} name={n} />)}</div>
          </Fragment>
        ))}
        <h3>Contrast deviation</h3>
        <Table head={["Token", "Value", "on --bg", "on --card", "Use"]}>
          <tr>
            <td><code>--text-muted-ref</code></td>
            <td>{ref}</td>
            <td>{ratio(ref, bg).toFixed(2)}:1</td>
            <td>{ratio(ref, card).toFixed(2)}:1</td>
            <td lang="th">ค่าเดิมของเว็บอ้างอิง ใช้กับตัว ≥ 24px หรือของตกแต่งเท่านั้น</td>
          </tr>
          <tr>
            <td><code>--text-muted</code></td>
            <td>{muted}</td>
            <td>{ratio(muted, bg).toFixed(2)}:1</td>
            <td>{ratio(muted, card).toFixed(2)}:1</td>
            <td lang="th">ข้อความเล็กทั้งหมด (เฉดเดียวกัน เข้มขึ้น)</td>
          </tr>
          <tr>
            <td><code>--text-accent</code></td>
            <td>{accent}</td>
            <td>{ratio(accent, bg).toFixed(2)}:1</td>
            <td>{ratio(accent, card).toFixed(2)}:1</td>
            <td lang="th">
              ตัวอักษรสีส้มบนพื้นครีม (#FC6500 ใช้เป็นสีพื้น/ตกแต่ง และตัวอักษรบนพื้นดำ {ratio("#FC6500", INK).toFixed(2)}:1)
            </td>
          </tr>
        </Table>
      </section>

      <section className="ds-sec" id="ds-type" aria-labelledby="ds-type-h">
        <h2 id="ds-type-h">Typography</h2>
        {typeGroups.map(([t, rows]) => (
          <Fragment key={t}>
            <h3>{t}</h3>
            <Table head={["Text type", "Classname"]} widths={["40%"]}>
              {rows.map(([n, c, ex]) => (
                <tr key={c}>
                  <td>
                    <span className={`${c} sample`}>{ex}</span>
                  </td>
                  <td>
                    <code>.{c}</code> <span className="text-f4 muted">{n}</span> <span className="text-f4 muted">{TYPE.get(c)}</span>
                  </td>
                </tr>
              ))}
            </Table>
          </Fragment>
        ))}
      </section>

      <section className="ds-sec" id="ds-space" aria-labelledby="ds-space-h">
        <h2 id="ds-space-h">Spacing</h2>
        <Table head={["Variable name", "Value", "Visual"]} widths={[undefined, undefined, "50%"]}>
          {Array.from({ length: 14 }, (_, i) => {
            const px = token(`space-${i + 1}`).toLowerCase();
            return (
              <tr key={i}>
                <td><code>--space-{i + 1}</code></td>
                <td>{px}</td>
                <td><div className="space-bar" style={{ width: px }} /></td>
              </tr>
            );
          })}
        </Table>
      </section>

      <section className="ds-sec" id="ds-bp" aria-labelledby="ds-bp-h">
        <h2 id="ds-bp-h">Breakpoints</h2>
        <Table head={["Device", "Range", "Variable", "Media query"]}>
          <tr><td>Mobile</td><td>375–679px</td><td><code>--bp-mobile</code> {token("bp-mobile").toLowerCase()}</td><td><code>@media (max-width: 679px)</code></td></tr>
          <tr><td>Tablet</td><td>680–1199px</td><td><code>--bp-tablet</code> {token("bp-tablet").toLowerCase()}</td><td><code>@media (max-width: 1199px)</code></td></tr>
          <tr><td>Desktop</td><td>≥ 1200px</td><td><code>--bp-desktop</code> {token("bp-desktop").toLowerCase()}</td><td>default</td></tr>
        </Table>
        <h3>Preview</h3>
        <Frames />
      </section>

      <section className="ds-sec" id="ds-buttons" aria-labelledby="ds-buttons-h">
        <h2 id="ds-buttons-h">Buttons</h2>
        <Table head={["Type", "Default", "Hover", "Disabled", "Class"]}>
          {kinds.map(([n, c, l]) => [
            <tr key={`${c}-t`}><td>{n}</td><td><Btn cls={c} label={l} /></td><td><Btn cls={`${c} is-hover`} label={l} /></td><td><Btn cls={c} label={l} dis /></td><td><code>.btn.{c}</code></td></tr>,
            <tr key={`${c}-w`}><td>{n} with icon</td><td><Btn cls={c} label={l} icon="with" /></td><td><Btn cls={`${c} is-hover`} label={l} icon="with" /></td><td><Btn cls={c} label={l} icon="with" dis /></td><td><code>.btn.{c}</code> + svg</td></tr>,
            <tr key={`${c}-o`}><td>{n} icon</td><td><Btn cls={c} label={l} icon="only" /></td><td><Btn cls={`${c} is-hover`} label={l} icon="only" /></td><td><Btn cls={c} label={l} icon="only" dis /></td><td><code>.btn.{c}.btn-icon</code> 44×44</td></tr>,
          ])}
        </Table>
        <h3>Pill (contact)</h3>
        <div style={{ maxWidth: 524, display: "grid", gap: "var(--space-3)" }}>
          <button className="btn btn-pill" type="button">{cv}</button>
          <button className="btn btn-pill" type="button" disabled style={{ background: "#DADADA", color: "#979797" }}>{cv}</button>
        </div>
      </section>

      <section className="ds-sec" id="ds-inputs" aria-labelledby="ds-inputs-h">
        <h2 id="ds-inputs-h">Inputs</h2>
        <div className="inputs">
          {fields.map(([n, c, f, msg], i) => (
            <div key={n} className={`field${f.invalid ? " error" : ""}`}>
              <label htmlFor={`ds-in-${i}`}>{n}</label>
              <input
                id={`ds-in-${i}`}
                className={c || undefined}
                type="text"
                defaultValue={f.value}
                readOnly={f.readOnly}
                aria-invalid={f.invalid || undefined}
                aria-describedby={`ds-in-${i}-m`}
              />
              <span className="msg" id={`ds-in-${i}-m`}>{msg}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="ds-sec" id="ds-badges" aria-labelledby="ds-badges-h">
        <h2 id="ds-badges-h">Badges</h2>
        <div className="legend" style={{ fontSize: 14 }}>
          <span><EvidenceBadge grade="counted" /> <code>data-grade=&quot;counted&quot;</code> ✅ {GRADE_TEXT.counted.long}</span>
          <span><EvidenceBadge grade="estimated" /> <code>data-grade=&quot;estimated&quot;</code> ⚠️ {GRADE_TEXT.estimated.long}</span>
        </div>
      </section>

      <section className="ds-sec" id="ds-comp" aria-labelledby="ds-comp-h">
        <h2 id="ds-comp-h">Components</h2>
        <div className="comp-row">
          <div><p className="text-f3 muted" style={caption}>.w-card (featured)</p><WorkCard project={F[0]} openKey="featured:0" preview /></div>
          <div><p className="text-f3 muted" style={caption}>.w-card (small project)</p><WorkCard project={cards[0]} openKey="card:0" preview /></div>
          <div><p className="text-f3 muted" style={caption}>.a-card</p><AutoCard automation={automations[0]} index={0} preview /></div>
          <div style={{ display: "grid", gap: 40 }}>
            <div><p className="text-f3 muted" style={{ marginBottom: 16 }}>.name-card</p><NameCard name={P.name} title={P.title} /></div>
            <div><p className="text-f3 muted">.sticker</p><span className="sticker">{(P.nickname ?? P.name).toUpperCase()}</span></div>
            <div><p className="text-f3 muted" style={caption}>.dot</p><NetworkDot /></div>
          </div>
        </div>
      </section>
    </div>
  );
}
