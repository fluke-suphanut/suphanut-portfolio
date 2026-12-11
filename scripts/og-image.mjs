// Renders the link-preview image (Open Graph / Twitter card, lib/share.json) from F's own hero: the faint
// title in capitals, the black-and-white portrait cutout (public/d) and the black name card, on the cream
// background. Name and title come from the built page, so from the DB; nothing else is drawn.
// The PNG is written without metadata (sharp drops EXIF, ICC and text chunks unless asked to keep them).
// Usage: node scripts/og-image.mjs [page-url=http://localhost:8788/] [out=public/<share.image.file>]
//   Run it against the public preview (`npm run preview:public`) after `npm run build:public`, then rebuild.
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import sharp from "sharp";

const SHARE = JSON.parse(await readFile(new URL("../lib/share.json", import.meta.url), "utf8"));
const { width, height, maxBytes } = SHARE.image;
const [url = "http://localhost:8788/", out = `public/${SHARE.image.file}`] = process.argv.slice(2);

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  // reduced motion fills the typed name card at once; wait for it, the portrait and the fonts
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#landing .name-card [data-type]")].every((e) => e.textContent === e.dataset.type) &&
    document.querySelector("#landing .portrait img")?.complete);
  await page.evaluate(() => document.fonts.ready);

  const drawn = await page.evaluate(({ width, height }) => {
    const hero = document.querySelector("#landing .hero-box");
    const root = document.querySelector(".vf");
    if (!hero || !root) throw new Error("F hero not found");
    // A fixed frame on top of the page, inside .vf so the page's tokens, font and hero rules apply.
    const frame = document.createElement("section");
    frame.className = "hero";
    frame.id = "og-frame";
    frame.style.cssText = `position:fixed;inset:0 auto auto 0;width:${width}px;height:${height}px;z-index:2147483647;background:var(--bg);margin:0`;
    const box = document.createElement("div");
    box.className = "hero-box";
    box.style.cssText = `width:${width}px;height:${height}px;margin:0`;
    const take = (sel, css) => {
      const el = hero.querySelector(sel)?.cloneNode(true);
      if (!el) throw new Error(`F hero: ${sel} not found`);
      el.style.cssText = css;
      box.append(el);
    };
    take(".ghost", "top:28px");
    take(".portrait", "left:31%;width:430px");
    // a little larger than on the page, so the name stays readable in a small preview
    take(".name-card", "left:auto;right:56px;top:222px;scale:1.2;transform-origin:100% 50%");
    frame.append(box);
    root.append(frame);
    return {
      ghost: box.querySelector(".ghost").innerText.replace(/\s+/g, " ").trim(),
      card: box.querySelector(".name-card").innerText.replace(/\s+/g, " ").trim(),
    };
  }, { width, height });
  await page.waitForFunction(() => [...document.querySelectorAll("#og-frame img")].every((i) => i.complete && i.naturalWidth > 0));

  const shot = await page.screenshot({ clip: { x: 0, y: 0, width, height }, animations: "disabled" });
  // 256-colour palette: the portrait is grey, the rest flat colour, so it stays well under the size limit
  const png = await sharp(shot).png({ palette: true, colors: 256, dither: 0.6, compressionLevel: 9, effort: 10 }).toBuffer();
  const meta = await sharp(png).metadata();
  const problems = [
    meta.width !== width || meta.height !== height ? `size ${meta.width}x${meta.height}` : "",
    png.length > maxBytes ? `${png.length} bytes > ${maxBytes}` : "",
    meta.exif || meta.icc || meta.xmp || meta.iptc || meta.comments?.length ? "has metadata" : "",
  ].filter(Boolean);
  if (problems.length) throw new Error(`og image: ${problems.join(", ")}`);
  await writeFile(out, png);
  console.log(`${out}: ${width}x${height}, ${png.length} bytes; ghost "${drawn.ghost}", card "${drawn.card}"`);
} finally {
  await browser.close();
}
