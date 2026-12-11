// Unit tests of the /f Playground demos (app/f/playground-logic.ts, loaded with Node's TypeScript type stripping).
// Expected values are the ones prototype F2 showed and QA recounted (2026-12-11), plus the next-day rule of
// decision f2-slo-next-day: past midnight the demo shows no clock time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { clock, markIn, nextUp, realLines, search, slo } from "../app/f/playground-logic.ts";

const tiers = (q) => search(q).map((h) => `${h.tier}:${h.doc.code}`);

test("search: each example lands in the tier the prototype showed", () => {
  assert.deepEqual(tiers("CN-2048-117"), ["1:CN-2048-117"]);
  assert.deepEqual(tiers("Somchai"), ["2:CN-2048-117", "2:CN-3310-004", "7:CN-1204-551"]);
  assert.deepEqual(tiers("Somcai"), ["5:CN-2048-117", "5:CN-3310-004"]);
  assert.deepEqual(tiers("power of attorney"), ["3:CN-3310-004", "7:CN-2048-117"]);
  assert.deepEqual(tiers("2048"), ["4:CN-2048-117", "4:CN-2048-902"]);
  assert.deepEqual(tiers("CN-33"), ["6:CN-3310-004"]);
  assert.deepEqual(tiers("zzz"), []);
  assert.deepEqual(tiers("   "), []);
  assert.deepEqual(tiers("SOMCHAI"), tiers("somchai"));
});

test("markIn: finds the match on the original text and treats regex characters as text", () => {
  assert.deepEqual(markIn("Somchai Jaidee", "somchai"), { before: "", match: "Somchai", after: " Jaidee" });
  assert.deepEqual(markIn("Signed power of attorney attached", "POWER OF"), { before: "Signed ", match: "power of", after: " attorney attached" });
  assert.equal(markIn("CN-2048-117", "(x)"), null);
  assert.equal(markIn("a.b", ".*"), null);
  assert.equal(markIn("anything", ""), null);
});

test("slo: on-track and same-day alarm keep the clock time", () => {
  assert.deepEqual(pick(slo(40000, 9000, 3)), { status: "ok", need: "4.4", done: "07:27" });
  assert.deepEqual(pick(slo(120000, 9000, 3)), { status: "bad", need: "13.3", done: "16:20" });
  assert.deepEqual(pick(slo(125000, 9000, 3)), { status: "bad", need: "13.9", done: "16:53" });
  assert.deepEqual(pick(slo(30000, 9000, 3)), { status: "ok", need: "3.3", done: "06:20" });
  assert.equal(slo(0, 9000, 3).status, "empty");
});

test("slo: work that ends on a later day shows no clock time (was 03:00 and 07:40)", () => {
  const a = slo(120000, 1000, 3);
  assert.deepEqual(pick(a), { status: "bad", need: "120.0", done: null });
  assert.equal(a.axisEnd, null);
  const b = slo(80000, 3000, 5);
  assert.deepEqual(pick(b), { status: "bad", need: "26.7", done: null });
  assert.equal(b.axisEnd, null);
});

test("clock: midnight is the cut-off", () => {
  assert.equal(clock(0), "00:00");
  assert.equal(clock(23.99), "23:59");
  assert.equal(clock(23.999), null); // rounds to 24:00
  assert.equal(clock(24), null);
});

test("queue: FIFO takes the four oldest, recent-first the four newest under 48 h", () => {
  const ages = [96, 80, 72, 60, 52, 47, 30, 20, 12, 6, 3, 1];
  const ranked = (p) => [...nextUp(p).entries()].sort((x, y) => x[1] - y[1]).map(([i]) => ages[i]);
  assert.deepEqual(ranked("fifo"), [96, 80, 72, 60]);
  assert.deepEqual(ranked("recent"), [1, 3, 6, 12]);
});

test("realLines: finds each quoted bullet, null when one is missing", () => {
  const b = (body) => ({ body });
  const found = realLines([
    { bullets: [b("One box searches x"), b("Citation check: y")] },
    { bullets: [b("Hourly SLO check: z"), b("Scoring queue changed w")] },
  ]);
  assert.deepEqual(Object.values(found).map((x) => x?.body.split(" ")[0]), ["One", "Citation", "Hourly", "Scoring"]);
  assert.equal(realLines([{ bullets: [b("One box searches x")] }]).queue, null);
});

function pick(v) {
  return { status: v.status, need: v.need, done: v.done };
}
