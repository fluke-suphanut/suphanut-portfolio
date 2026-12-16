// Post-build steps of scripts/build-public.mjs on out-public/:
//   - pruneUnreferenced: public/d and public/demo still hold the art of designs A-D, which the public page does
//     not show. A file there that no built text file (HTML, RSC payload, JS, CSS, XML, SVG, manifest) names is
//     deleted, so only what F shows is deployed. A name in those files that points at a missing file under d/ or
//     demo/ fails the build, so a reference the prune could not see never ships as a broken image.
//   - writeHeaders: Cloudflare Pages `_headers`. Hashed build files are cached for a year; every page gets a CSP
//     whose script-src lists the sha256 of each inline script of this build (Next's RSC payload and our two boot
//     scripts change with the content, so the hashes are computed here and not kept in a static file), and is
//     never framed. Cloudflare reads at most 2,000 characters per line, so a longer CSP fails the build.
import { createHash } from "node:crypto";
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const TEXT = /\.(html|txt|js|css|json|xml|svg|webmanifest|rsc)$/;

async function files(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter((e) => e.isFile()).map((e) => path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join("/"));
}

/** Deletes files under `folders` of `dir` that no text file of the build names as `/<path>`. Returns them. */
export async function pruneUnreferenced(dir, folders = ["d", "demo"]) {
  const all = await files(dir);
  const text = (await Promise.all(all.filter((f) => TEXT.test(f)).map((f) => readFile(path.join(dir, f), "utf8")))).join("\n");
  const inFolders = all.filter((f) => folders.some((d) => f.startsWith(`${d}/`)));
  const named = new Set(text.match(new RegExp(`/(?:${folders.join("|")})/[\\w./-]+?\\.(?:webp|png|jpe?g|gif|svg|avif)`, "g")) ?? []);
  const missing = [...named].filter((n) => !inFolders.includes(n.slice(1)));
  if (missing.length) throw new Error(`build names images that are not in the output: ${missing.join(", ")}`);
  const unused = inFolders.filter((f) => !text.includes(`/${f}`));
  await Promise.all(unused.map((f) => rm(path.join(dir, f))));
  for (const d of folders) {
    const left = await readdir(path.join(dir, d)).catch(() => null);
    if (left && !left.length) await rm(path.join(dir, d), { recursive: true });
  }
  return unused;
}

/** CSP source expressions ('sha256-…') for the inline scripts (no src attribute) of one HTML page. */
export function inlineScriptHashes(html) {
  // `src=` only as its own attribute (not data-src=); quoted attribute values may hold ">"
  const bodies = [...html.matchAll(/<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script>/gi)]
    .filter((m) => !/(?:^|\s)src\s*=/i.test(m[1]))
    .map((m) => m[2]);
  return bodies.filter((b) => b.length).map((b) => `'sha256-${createHash("sha256").update(b, "utf8").digest("base64")}'`);
}

export const PERMISSIONS_POLICY =
  "accelerometer=(), browsing-topics=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()";

export function csp(scriptHashes) {
  return [
    "default-src 'self'",
    `script-src 'self' ${[...new Set(scriptHashes)].sort().join(" ")}`,
    // style attributes (React's style={...}) need 'unsafe-inline'; styles cannot run code
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function headersFile(scriptHashes) {
  return [
    "/_next/static/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/*",
    `  Content-Security-Policy: ${csp(scriptHashes)}`,
    "  X-Frame-Options: DENY",
    `  Permissions-Policy: ${PERMISSIONS_POLICY}`,
    "",
  ].join("\n");
}

const MAX_LINE = 2000;

/** Writes <dir>/_headers for every HTML page of the build. Returns the number of distinct inline scripts. */
export async function writeHeaders(dir) {
  const pages = (await files(dir)).filter((f) => f.endsWith(".html"));
  const hashes = (await Promise.all(pages.map(async (f) => inlineScriptHashes(await readFile(path.join(dir, f), "utf8"))))).flat();
  const text = headersFile(hashes);
  const long = text.split("\n").find((l) => l.length > MAX_LINE);
  if (long) throw new Error(`_headers: a line is ${long.length} characters; Cloudflare reads at most ${MAX_LINE}`);
  await writeFile(path.join(dir, "_headers"), text);
  return new Set(hashes).size;
}
