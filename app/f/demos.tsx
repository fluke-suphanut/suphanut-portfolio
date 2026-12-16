"use client";
// The four Playground demos on /f. They run on the SAMPLE DATA in playground-logic.ts, never on real records.
// Each demo sits in its own error boundary: if one throws, only its play area and caption disappear (no new copy),
// the error is logged under the demo's own name, and the rest of the page keeps working.
import { Component, useId, useState, type ErrorInfo, type ReactNode } from "react";
import { CAPTION, F_LABELS } from "@/lib/copy";
import {
  ANSWER,
  READ_LINES,
  SAMPLE_DOCS,
  SEARCH_DEFAULT,
  SEARCH_EXAMPLES,
  SLO_DEFAULTS,
  SLO_RANGE,
  TIERS,
  QUEUE_AGES,
  citeLabel,
  isBacked,
  markIn,
  nextUp,
  normalize,
  search,
  slo,
  type DemoId,
  type Policy,
  type SloStatus,
} from "./playground-logic";

const P = F_LABELS.playground;

// App error log for the demos. The site is a static export with no log endpoint, so this is the browser console,
// tagged so the demo is named even after minification.
export function logDemoError(demo: DemoId, error: unknown, info?: ErrorInfo) {
  console.error(`[f/playground:${demo}]`, error, info?.componentStack ?? "");
}

export class DemoBoundary extends Component<{ demo: DemoId; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown, info: ErrorInfo) {
    logDemoError(this.props.demo, error, info);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Play area + caption of one demo. */
export function DemoStage({ demo, children }: { demo: DemoId; children: ReactNode }) {
  return (
    <DemoBoundary demo={demo}>
      <div className="pg-stage">{children}</div>
      <p className="pg-cap">{CAPTION}</p>
    </DemoBoundary>
  );
}

const Marked = ({ text, q }: { text: string; q: string }) => {
  const m = markIn(text, q);
  if (!m) return <>{text}</>;
  return (
    <>
      {m.before}
      <mark>{m.match}</mark>
      {m.after}
    </>
  );
};

export function SearchDemo() {
  const id = useId();
  const [query, setQuery] = useState<string>(SEARCH_DEFAULT);
  const q = normalize(query);
  const hits = search(query);
  const emptyStyle = { display: "block", background: "none", padding: 0 };
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {P.search.label}
      </label>
      <input
        className="pg-input"
        id={id}
        type="search"
        autoComplete="off"
        placeholder={P.search.placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="pg-chips" aria-label={P.search.examples}>
        {SEARCH_EXAMPLES.map((s) => (
          <button key={s} className="pg-chip" type="button" aria-pressed={s.toLowerCase() === q} onClick={() => setQuery(s)}>
            {s}
          </button>
        ))}
      </div>
      <ol className="pg-results" aria-live="polite">
        {!q ? (
          <li className="pg-empty" style={emptyStyle}>
            {P.search.empty(SAMPLE_DOCS.length)}
          </li>
        ) : hits.length ? (
          hits.map(({ doc, tier }) => (
            <li key={doc.code}>
              <span className="tier" data-t={tier}>
                {tier} · {TIERS[tier - 1]}
              </span>
              <span className="doc">
                <b>
                  <Marked text={doc.code} q={tier === 4 ? "" : q} />
                </b>{" "}
                · <Marked text={doc.name} q={q} />
                <span>
                  <Marked text={doc.type} q={q} /> · “<Marked text={doc.page} q={q} />”
                </span>
              </span>
            </li>
          ))
        ) : (
          <li className="pg-empty" style={emptyStyle}>
            {P.search.none}
          </li>
        )}
      </ol>
    </>
  );
}

export function CitationDemo() {
  const [checked, setChecked] = useState(false);
  const [boxed, setBoxed] = useState<string | null>(null);
  // a click on a citation the model never read replaces the note until the next citation click, Run or Reset
  const [missing, setMissing] = useState<string | null>(null);
  const removed = ANSWER.filter(([, k]) => !isBacked(k)).length;
  const note = missing
    ? { cls: "bad", text: P.citation.notRead(citeLabel(missing)) }
    : checked
      ? { cls: "bad", text: P.citation.checked(ANSWER.length - removed, removed) }
      : { cls: "idle", text: P.citation.idle };
  const run = (isChecked: boolean) => {
    setChecked(isChecked);
    setMissing(null);
    if (!isChecked) setBoxed(null);
  };
  return (
    <>
      <p className="pg-cap">{P.citation.question}</p>
      <p className="pg-answer">
        {ANSWER.map(([sentence, key], i) => {
          const state = checked ? (isBacked(key) ? "ok" : "bad") : null;
          return (
            <span key={key}>
              <span className={`sent${state === "bad" ? " removed" : ""}`}>{sentence}</span>{" "}
              <button
                className="cite"
                type="button"
                data-state={state ?? undefined}
                aria-label={P.citation.cite(citeLabel(key), state)}
                onClick={() => {
                  setBoxed(key);
                  setMissing(isBacked(key) ? null : key);
                }}
              >
                {citeLabel(key)}
              </button>
              {i < ANSWER.length - 1 ? ", " : "."}
            </span>
          );
        })}
      </p>
      <div className="pg-row">
        <button className="btn btn-primary btn-lg" type="button" onClick={() => run(true)}>
          {P.citation.run}
        </button>
        <button className="btn btn-ghost btn-lg" type="button" onClick={() => run(false)}>
          {P.citation.reset}
        </button>
      </div>
      <p className={`pg-note ${note.cls}`} aria-live="polite">
        {note.text}
      </p>
      <div className="pg-pages" aria-label={P.citation.pagesRead}>
        <p className="pg-cap" style={{ background: "none", padding: 0 }}>
          {P.citation.pagesRead}
        </p>
        {Object.entries(READ_LINES).map(([key, text]) => (
          <p key={key} className={boxed === key ? "boxed" : undefined}>
            <span className="pg">{citeLabel(key)}</span>
            {text}
          </p>
        ))}
      </div>
    </>
  );
}

export function SloDemo() {
  const ids = { wait: useId(), rate: useId(), now: useId() };
  const [waiting, setWaiting] = useState<number>(SLO_DEFAULTS.waiting);
  const [rate, setRate] = useState<number>(SLO_DEFAULTS.rate);
  const [now, setNow] = useState<number>(SLO_DEFAULTS.now);
  // the screen-reader line speaks only when the status changes, never on load
  const [live, setLive] = useState({ status: slo(SLO_DEFAULTS.waiting, SLO_DEFAULTS.rate, SLO_DEFAULTS.now).status as SloStatus, text: "" });
  const v = slo(waiting, rate, now);
  const message =
    v.status === "empty" ? P.slo.empty : v.status === "ok" ? P.slo.ok(v.need, v.done ?? "") : P.slo.alarm(v.need, v.done);
  if (v.status !== live.status) setLive({ status: v.status, text: message });
  const ok = v.status !== "bad";
  return (
    <>
      <div className="pg-field">
        <label htmlFor={ids.wait}>
          {P.slo.waiting} <output htmlFor={ids.wait}>{waiting.toLocaleString("en-US")}</output>
        </label>
        <input
          type="range"
          id={ids.wait}
          {...SLO_RANGE.waiting}
          value={waiting}
          aria-valuetext={P.slo.waitingValue(waiting.toLocaleString("en-US"))}
          onChange={(e) => setWaiting(+e.target.value)}
        />
      </div>
      <div className="pg-field">
        <label htmlFor={ids.rate}>
          {P.slo.rate}{" "}
          <output htmlFor={ids.rate}>
            {rate.toLocaleString("en-US")}
            {P.slo.perHour}
          </output>
        </label>
        <input
          type="range"
          id={ids.rate}
          {...SLO_RANGE.rate}
          value={rate}
          aria-valuetext={P.slo.rateValue(rate.toLocaleString("en-US"))}
          onChange={(e) => setRate(+e.target.value)}
        />
      </div>
      <div className="pg-field">
        <label htmlFor={ids.now}>{P.slo.now}</label>
        <select id={ids.now} value={now} onChange={(e) => setNow(+e.target.value)}>
          {SLO_RANGE.nowHours.map((h) => (
            <option key={h} value={h}>{`0${h}:00`}</option>
          ))}
        </select>
      </div>
      <div aria-hidden="true">
        <div className="pg-limit-row">
          <span style={{ left: `${v.limit}%`, transform: v.limit < 10 ? "translateX(-4px)" : "translateX(-50%)" }}>{P.slo.deadline}</span>
        </div>
        <div className="pg-bar">
          <i style={{ width: `${v.fill}%`, background: ok ? "var(--ink)" : "var(--color-danger-700)" }} />
          <span className="limit" style={{ left: `${v.limit}%` }} />
        </div>
        <div className="pg-axis">
          <span>{v.axisStart}</span>
          <span>{v.axisEnd ?? ""}</span>
        </div>
      </div>
      <p className={`pg-note ${ok ? "ok" : "bad"}`}>{message}</p>
      <p className="sr-only" aria-live="polite">
        {live.text}
      </p>
    </>
  );
}

export function QueueDemo() {
  const [policy, setPolicy] = useState<Policy>("recent");
  const rank = nextUp(policy);
  return (
    <>
      <div className="pg-seg" role="group" aria-label={P.queue.policy}>
        {(["fifo", "recent"] as const).map((p) => (
          <button key={p} type="button" aria-pressed={policy === p} onClick={() => setPolicy(p)}>
            {P.queue[p]}
          </button>
        ))}
      </div>
      <ol className="pg-queue" aria-label={P.queue.list}>
        {QUEUE_AGES.map((age, i) => {
          const r = rank.get(i);
          return (
            <li key={i} className={`pg-call${age >= 48 ? " old" : ""}${r ? " next" : ""}`}>
              {r && (
                <>
                  <span className="ord" aria-hidden="true">
                    {r}
                  </span>
                  <span className="sr-only">{P.queue.scored(r)}</span>
                </>
              )}
              <b>{P.queue.age(age)}</b>
              {P.queue.old}
            </li>
          );
        })}
      </ol>
      <p className="pg-note idle" aria-live="polite">
        {policy === "fifo" ? P.queue.fifoNote : P.queue.recentNote}
      </p>
    </>
  );
}
