// Tests for parseShortTitles in scripts/content-pack.mjs. Run: npm run test:scripts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseShortTitles } from "./content-pack.mjs";

const pack = (table) => `# Pack\n\n### Short card titles (PM decision)\n\nIntro line.\n\n${table}\n\n## Next section\n| \`x\` | Not a row | Nope | 4 |\n`;
const TABLE = [
  "| Slug | Full title | Short card title | Chars |",
  "|---|---|---|---|",
  "| `alpha` | Alpha project: a long  sample title | Alpha project | 13 |",
  "| `beta` | Beta bot | Beta bot | 8 (unchanged) |",
].join("\n");

test("reads full title -> short title from the table only", () => {
  assert.deepEqual([...parseShortTitles(pack(TABLE))], [
    ["Alpha project: a long sample title", "Alpha project"],
    ["Beta bot", "Beta bot"],
  ]);
});

test("a pack without the table or without rows throws", () => {
  assert.throws(() => parseShortTitles("# Pack\n\nno table\n"), /no "Short card titles" table/);
  assert.throws(() => parseShortTitles(pack("| Slug | Full title | Short card title | Chars |\n|---|---|---|---|")), /has no rows/);
});
