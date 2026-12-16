// Tests for scripts/public-output.mjs. Run: npm run test:scripts
// Each case builds a small fake out-public/ in the system temp folder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { csp, inlineScriptHashes, pruneUnreferenced, writeHeaders } from "./public-output.mjs";

async function site(files) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "public-output-"));
  for (const [rel, body] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
    await writeFile(path.join(dir, rel), body);
  }
  return dir;
}
const list = async (dir) => (await readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => path.relative(dir, path.join(e.parentPath, e.name))).sort();
const sha = (s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;

test("pruneUnreferenced keeps the images a page, payload or stylesheet names and deletes the rest", async () => {
  const dir = await site({
    "index.html": '<img src="/d/f-cover-a-720.webp" srcset="/d/f-cover-a-720.webp 720w, /d/f-cover-a-1440.webp 1440w">',
    "index.txt": '"src":"/d/f-screen-b-720.webp"',
    "_next/static/x.css": "a{background:url(/d/bg-400.webp)}",
    "d/f-cover-a-720.webp": "x",
    "d/f-cover-a-1440.webp": "x",
    "d/f-screen-b-720.webp": "x",
    "d/bg-400.webp": "x",
    "d/cover-old-720.webp": "x",
    "demo/old-screen-720.webp": "x",
    "og-image.png": "x",
  });
  try {
    const gone = await pruneUnreferenced(dir);
    assert.deepEqual(gone.sort(), ["d/cover-old-720.webp", "demo/old-screen-720.webp"]);
    const left = await list(dir);
    assert.ok(left.includes("og-image.png"), "files outside d/ and demo/ are never touched");
    assert.ok(!left.some((f) => f.startsWith("demo")), "an emptied folder is removed");
    assert.equal(left.filter((f) => f.startsWith("d/")).length, 4);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("inlineScriptHashes hashes inline scripts only, byte for byte", () => {
  const html = '<script src="/_next/a.js" async=""></script><script>self.__next_f.push([1,"a"])</script><script id="_R_">x()</script><script></script>';
  assert.deepEqual(inlineScriptHashes(html), [sha('self.__next_f.push([1,"a"])'), sha("x()")]);
});

test("inlineScriptHashes: data-src is not src, and a quoted > does not end the tag", () => {
  const html = '<script data-src="/x.js">a()</script><script data-note="a>b">b()</script><script async src="/c.js"></script>';
  assert.deepEqual(inlineScriptHashes(html), [sha("a()"), sha("b()")]);
});

test("pruneUnreferenced fails the build when a built file names an image that is not there", async () => {
  const dir = await site({ "index.html": '<img src="/d/here-720.webp">', "sitemap.xml": "<image>/d/gone-720.webp</image>", "d/here-720.webp": "x" });
  try {
    await assert.rejects(pruneUnreferenced(dir), /\/d\/gone-720\.webp/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the CSP allows only this build's inline scripts and forbids framing", () => {
  const p = csp([sha("b"), sha("a"), sha("a")]);
  assert.match(p, /script-src 'self' 'sha256-[^']+' 'sha256-[^']+';/);
  assert.equal(p.match(/'sha256-/g).length, 2, "duplicates are listed once");
  assert.doesNotMatch(p, /script-src[^;]*'unsafe-inline'/);
  assert.match(p, /frame-ancestors 'none'/);
  assert.match(p, /object-src 'none'/);
});

test("writeHeaders: immutable cache for hashed files, CSP for every page, a too-long line fails", async () => {
  const dir = await site({ "index.html": "<script>a()</script>", "404.html": "<script>b()</script><script>a()</script>" });
  try {
    assert.equal(await writeHeaders(dir), 2);
    const text = await readFile(path.join(dir, "_headers"), "utf8");
    assert.match(text, /^\/_next\/static\/\*\n {2}Cache-Control: public, max-age=31536000, immutable\n/);
    assert.match(text, /\n\/\*\n {2}Content-Security-Policy: [^\n]*\n {2}X-Frame-Options: DENY\n {2}Permissions-Policy: [^\n]*camera=\(\)/);
    for (const s of ["a()", "b()"]) assert.ok(text.includes(sha(s)), s);

    const many = Array.from({ length: 40 }, (_, i) => `<script>s${i}()</script>`).join("");
    await writeFile(path.join(dir, "index.html"), many);
    await assert.rejects(writeHeaders(dir), /at most 2000/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
