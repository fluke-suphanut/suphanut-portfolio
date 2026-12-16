# suphanut-portfolio

> The source of [suphanut.pages.dev](https://suphanut.pages.dev), the one-page portfolio of AI engineer Suphanut Meeyindee, for anyone who wants to build, check, or deploy the site.

## Overview

The source of [suphanut.pages.dev](https://suphanut.pages.dev), the portfolio of Suphanut Meeyindee, an AI engineer. The site is one static page (design F): a landing page with a profile photo, project and n8n card rails, and case studies told as problem, approach, result, and impact, plus a Playground of four demos that run in the browser on sample data.

The text lives in PostgreSQL and is read once, at build time. The output is plain HTML, CSS, and images, so the live site has no server code, no database connection, and no secret.

## Objectives

- **Content in a database, not in JSX.** Each project line has a grade: `counted` (recounted from real data) or `estimated` (taken from a record made at the time). The build checks the row counts and the story structure, so a missing step fails the build instead of shipping a half-empty section.
- **Static export.** The content changes a few times a month. Reading the database at request time would add a credential on Cloudflare and a slower page for no gain. The full reasoning is in [ADR 0001](docs/adr/0001-static-export-on-cloudflare-workers-assets.md) (in Thai).
- **Checks that run against the built site.** Scripts load the real pages in Chrome and check sections, counts, reduced motion, horizontal scroll, images, and text that must never ship.

## Key Features

- One static page (design F) with nine project cards, each opening a case study, and a Playground of four demos on sample data (`/#playground`).
- **Download CV** and **Download resume** buttons. The PDFs are copied in at build time and are not in the repo.
- A build guard that fails the build when a section has the wrong row count or a project story has the wrong shape.
- A public build that keeps design F only and drops rows that are not approved for publication.
- A CV release command that ships only the PDFs whose sha256 QA approved.
- Browser checks, a leak check, and screenshots that run against the built pages.

The repo also keeps these routes from the design phase:

| Route | What it is | In the public build |
|---|---|---|
| `/f` | Design F, a landing page with a Playground of four demos on sample data (`/f#playground`). The design that was chosen. | Served at `/`. `/f` redirects to `/` with a 301. |
| `/a` | Design A, a dark hero with a WebGL particle network (react-three-fiber) | No (404) |
| `/b` | Design B, a scroll story along a pipeline (GSAP ScrollTrigger) | No (404) |
| `/c` | Design C, typographic, with big numbers and evidence badges | No (404) |
| `/d` | Design D, editorial. The public home until 2026-12-11. | No. `/d` redirects to `/` with a 301. |
| `/` | A chooser that links the five designs | No |

The other designs stay in the repo as prototypes. They use demo drawings with made-up data, captioned "Illustration · sample data".

## Architecture

```text
supabase/migrations + supabase/seed.sql
        -> PostgreSQL (content tables)
        -> lib/content.ts (the only module that reads the database; runs during `next build` only)
        -> next build with output: "export"
        -> out/          (all designs, local preview with Wrangler on port 8787)
        -> out-public/   (design F only, from scripts/build-public.mjs)
        -> Cloudflare Pages (static files only, no server code)
```

- `lib/content.ts` reads every table once per build, caches the result, and checks the row counts and the story structure before any page renders.
- `next.config.ts` sets `output: "export"`, so the build writes plain files.
- `wrangler.jsonc` and `wrangler.public.jsonc` are asset-only configs with no Worker script. They serve `out/` and `out-public/` for the local previews.

## System Workflow

1. Change rows in the database (or edit `supabase/seed.sql` and run `npm run db:seed`).
2. Run `npm run build`. `lib/content.ts` reads the database and the build guard checks the content.
3. Run `npm run preview` and the checks in [Testing & Evaluation](#testing--evaluation) against http://localhost:8787.
4. Copy the CV and resume PDFs in with `npm run media:import-cv`, then run `npm run build:public`.
5. Run `npm run preview:public` and the checks with `--public` against http://localhost:8788.
6. After QA passes, deploy the `out-public/` folder that QA checked, not a new build, then run `npm run check:routes -- https://suphanut.pages.dev --public`. See [Deploy the build that QA checked](#deploy-the-build-that-qa-checked).

To publish new PDFs, swap them into the `out-public/` folder that is live and deploy that folder. See [Release the CV and resume PDFs](docs/release-cv.md).

## Tech Stack

- Next.js 16 (App Router, `output: "export"`), React 19, TypeScript
- PostgreSQL 15 or later, read with `pg` during `next build` only (`lib/content.ts`)
- Cloudflare Pages for the public site, and Wrangler for the local preview
- Playwright Core with your installed Google Chrome, for the browser checks and screenshots
- `sharp`, for converting images to WebP

## Quick Start

You need Node.js 22, npm, PostgreSQL 15 or later with `psql`, and Google Chrome (only for the checks).

1. Install the packages:

	```bash
	npm ci
	```

2. Set the connection string in your shell. Do not write the value into a file in the repo. [`.env.example`](.env.example) lists the variable names.

	```bash
	export DATABASE_URL="postgres://localhost:5432/portfolio"
	```

3. Create the database, then load the schema and the content. The seed empties the tables first, so you can run it again.

	```bash
	createdb portfolio
	npm run db:migrate
	npm run db:seed
	```

4. Start the dev server with hot reload at http://localhost:3000:

	```bash
	npm run dev
	```

To serve the build the way Cloudflare does, build it and start Wrangler. No Cloudflare account is needed.

```bash
npm run build       # reads the database, writes out/
npm run preview     # http://localhost:8787
```

## Configuration

Set these in your shell or secret store. Never write the values into a file in the repo. Git ignores every `.env*` file except `.env.example`.

| Variable | Used by | What it does |
|---|---|---|
| `DATABASE_URL` | `npm run build`, `npm run build:public`, `npm run release:cv`, `npm run db:migrate`, `npm run db:seed` | PostgreSQL connection string. The build fails without it. |
| `PORTFOLIO_PUBLIC` | `lib/content.ts` | `1` makes a public build: it drops rows not approved for publication, lets search engines index the page, sets the page title and description, and hides the grade badges and their legend. `npm run build:public` sets it for you. |
| `CLOUDFLARE_API_TOKEN` | `npm run release:cv`, `wrangler pages deploy` | Cloudflare credential for the deploy. |
| `CLOUDFLARE_ACCOUNT_ID` | the rollback API call in [Roll back to an earlier deployment](#roll-back-to-an-earlier-deployment) | The Cloudflare account ID. Only the API way of a rollback needs it. |
| `PORTFOLIO_APPROVED` | `npm run release:cv` | Default path of the QA approval file, used when `--approved` is not given. |

Other files:

- [`lib/downloads.json`](lib/downloads.json): the file names of the CV and resume PDFs, and the labels of their download buttons in Contact, such as "Download CV (2 pages)". When a PDF gets a different page count, change its label.
- `scripts/leak-rules.local.json`: the private word list for `check:leaks`. Git ignores it. Start from [`scripts/leak-rules.example.json`](scripts/leak-rules.example.json). Pass another path with `--rules <file>`.
- [`wrangler.jsonc`](wrangler.jsonc) and [`wrangler.public.jsonc`](wrangler.public.jsonc): the local preview configs for `out/` and `out-public/`.

## Usage

### Edit the content

Change rows in the database, then build again. [docs/content-model.md](docs/content-model.md) describes the tables and the rules for each row.

### Build the public site

The public build contains design F only.

The page has **Download CV** and **Download resume** buttons. The PDFs are not in this repo, because they carry a phone number: git ignores `public/*.pdf`. Copy them in before the public build, which fails without them. The file names are in [`lib/downloads.json`](lib/downloads.json).

```bash
npm run media:import-cv -- <folder-with-the-pdfs>   # copies Suphanut-Meeyindee-CV.pdf and Suphanut-Meeyindee-Resume.pdf into public/
npm run build:public      # writes out-public/
npm run preview:public    # http://localhost:8788
```

`npm run build:public` ([`scripts/build-public.mjs`](scripts/build-public.mjs)) works on a copy of the sources in `.public-build/`. On that copy, it does these steps:

1. It removes `/a`, `/b`, `/c`, `/d`, and the chooser, and serves design F at `/`.
2. It writes `_redirects`, so `/d` and `/f` answer with a 301 to `/`.
3. It builds with `PORTFOLIO_PUBLIC=1`. That setting drops rows that are not approved for publication, allows search engines to index the page, sets the page title and description, and hides the grade badges and their legend (the footnote under the numbers stays).
4. It moves the result to `out-public/`.
5. It deletes the images under `out-public/d/` and `out-public/demo/` that no built text file names (HTML, JavaScript, CSS, JSON, RSC payload, XML, SVG, or web manifest). Only the images that design F shows are deployed ([`scripts/public-output.mjs`](scripts/public-output.mjs)). When a text file names an image under `/d/` or `/demo/` that is not in the output, the build fails, so a broken image never ships.
6. It writes `out-public/_headers`, which Cloudflare Pages reads:
	- `/_next/static/*` (files with a hash in the name): `Cache-Control: public, max-age=31536000, immutable`.
	- Every path gets these three headers:
		- `Content-Security-Policy`, in this form:

			```text
			default-src 'self'; script-src 'self' 'sha256-…' …; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
			```

			Scripts load only from the site and from the inline scripts of this build, listed by their sha256. Styles load from the site, and inline `style` attributes are allowed, because React writes some styles as attributes. Styles cannot run code. Images load from the site and from `data:` URLs. Fonts and connections are allowed only to the site. `frame-ancestors 'none'` stops other sites from framing the page.
		- `X-Frame-Options: DENY`, which also stops framing, for older browsers.
		- `Permissions-Policy: accelerometer=(), browsing-topics=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()`. It turns off the motion sensors, the camera, the microphone, location, payment, and USB, and keeps the page out of the browser's Topics API for ad interests (`browsing-topics`).

	The script hashes change with every build, so the file is made at build time and is not in `public/`. The build fails when a line of the file is longer than 2,000 characters, the limit that Cloudflare reads.

The script never changes `out/` or your source tree. The local build in `out/` has no `_headers`, so `npm run preview` serves it without these headers. `npm run preview:public` serves `out-public/` with them, so you can look at the headers before a deploy:

```bash
npm run preview:public                   # in one terminal
curl -sI http://localhost:8788/          # in another: Content-Security-Policy, X-Frame-Options, Permissions-Policy
```

Both builds also write `robots.txt` and `sitemap.xml` ([`app/robots.ts`](app/robots.ts), [`app/sitemap.ts`](app/sitemap.ts)), and the design F page has a canonical link. In the public build, `robots.txt` allows every path and names the sitemap, and `sitemap.xml` lists the home page. The home page address has no `/` at the end (`https://suphanut.pages.dev`) in the sitemap, in the canonical link, and in `og:url`, because Next.js writes the canonical link of `/` that way. In the local build, `robots.txt` disallows every path and the sitemap is empty. The addresses come from `site` in [`lib/share.json`](lib/share.json).

### Update the link-preview image

When someone shares the site link, Facebook, LINE and X show `public/og-image.png` (1200×630). The page metadata points to it at the site address in [`lib/share.json`](lib/share.json). The image is drawn from the hero of design F: the title in large faint capitals, the black-and-white portrait, and the name card. The page links the image as `/og-image.png?v=<the first 8 hex characters of its sha256>`, so a redrawn image gets a new address and the apps fetch it again. So after you change the name, the title or the portrait, draw it again and rebuild:

```bash
npm run build:public && npm run preview:public       # in one terminal
node scripts/og-image.mjs http://localhost:8788/     # in another; writes public/og-image.png without metadata
npm run build:public
```

### Release new CV and resume PDFs

To publish new PDFs, use `npm run release:cv` to check the files, then swap the PDFs into the `out-public/` folder that is live and deploy that folder. `release:cv` checks that each file has the sha256 that QA approved, and checks the live site after the deploy. See [docs/release-cv.md](docs/release-cv.md).

## Project Structure

The main folders and files:

```
app/                 routes: page.tsx (chooser), a/, b/, c/, d/, f/; robots.ts, sitemap.ts; global CSS, layout, site icon
components/          shared parts (badges, demo figure, metric tile) and the motion runtime
lib/content.ts       the only module that reads the database, and the build guard
lib/copy.ts          interface text that is not stored in the database
supabase/migrations  schema in core PostgreSQL; `npm run db:migrate` applies every file in name order
supabase/rollback    reverse scripts, one per migration that can be undone; never applied by db:migrate
supabase/seed.sql    the site content
public/d/            images of design F (f-cover-*, f-card-*, f-screen-*, the profile photo) and of design D
public/demo/         demo drawings with made-up data, used by designs A to C
                     (the public build deploys only the files in these two folders that design F shows)
scripts/             public build, CV release, checks, screenshots, image import
docs/                architecture decision record, content model
```

## Testing & Evaluation

Start the matching preview server before you run a check that takes a URL.

| Command | What it checks |
|---|---|
| `npm run lint` | ESLint |
| `npm run build` | TypeScript, and the content guard: the row count of every section and the shape of every project story |
| `npm run check:routes -- [<base>] [--public]` | Local: `/`, `/a`, `/b`, `/c`, `/d`, and `/f` answer 200, and an unknown path answers 404. With `--public`: `/` answers 200, `/a` `/b` `/c` answer 404, `/d` and `/f` redirect to `/`, and the page has a title, a description, and no `noindex`. |
| `npm run check:pages -- [<base>] [--public] [--pack <content-pack.md>]` | Sections and counts, project stories, lazy images, no grade badges on design D, the CV and resume download buttons and their PDFs, reduced motion, image captions, and no horizontal scroll at 375 px and 1440 px. Design F is checked at `/f`, or at `/` with `--public`: its sections and counts, the Playground view, the downloads, on the public page no "Prototype" in the title or the description, no "Prototype F2" label in the text, and no grade badges, also in the case-study dialogs, and the link preview: Open Graph and `twitter:card summary_large_image` tags with absolute URLs, and the image served as a 1200×630 PNG without metadata. Design F also gets these checks: one `h1` on the page, the canonical link, `og:image` with `?v=` equal to the first 8 hex characters of the served image's sha256, `aria-valuetext` with a unit on both Playground sliders, no accessible name with a space before ":", no Content Security Policy violation on the page or in its dialogs, and **Back to top** hidden at the top of each view and shown after one screen of scrolling. With `--public`, it also checks `robots.txt`, `sitemap.xml`, and the headers from `_headers`: the CSP with script hashes, `X-Frame-Options`, `Permissions-Policy`, and the one-year cache of `/_next/static/` files. The Round A checks (`F-roundA`): each of the nine cards shows a short title of at most 26 characters, no title is cut at 1440 px or 390 px, and each dialog shows the full title; the seven demo screens have seven different alt texts that end with "Sample data."; the four automation stories each have a different tag, the same on the card and in the dialog, and none is "n8n"; Numbers has no "12/12"; Contact has no experience rows, one LinkedIn link, four open-source repository links, and the download labels from `lib/downloads.json`; the end of the Playground links Home, Contact, and the CV, and its Contact link opens the landing page at Contact; and the logo's accessible name starts with its visible text. With `--pack` (local build only), every line on design D must match the content pack word for word. |
| `npm run check:leaks -- <n8n-inventory.md> [out] [--images <README.md>]` | Text that must never ship: home-directory paths, private IP addresses, Thai mobile numbers, evidence codes, n8n workflow IDs, and the words in your private rules file. With `--images`, every image must be a demo drawing, an image named in the generated-images README, the site icon, or the link-preview image: a 1200×630 PNG without metadata whose structure is valid, with the signature, `IHDR` first, a correct CRC on every chunk, the `IDAT` chunks in one run, and nothing after `IEND` ([`scripts/png.mjs`](scripts/png.mjs)). |
| `npm run screenshots -- <base> <out-dir> [/a,/b,/c,/d]` | Takes full-page PNGs at 1440 px and 375 px. |
| `npm run test:scripts` | Unit tests of the release script, against temporary files and a local server, and of the `/f` Playground demo logic |

Apart from the release script and `/f` demo tests, there are no unit tests. The checks run against the built pages instead. The repo has no CI configuration; you run the checks by hand.

Some checks read files that are not in this repo, because those files hold private details:

- `check:leaks` reads its word list (company domains, internal repository names, and similar words) from `scripts/leak-rules.local.json`, which git ignores. Copy [`scripts/leak-rules.example.json`](scripts/leak-rules.example.json) to that name and put in your own words. Without the file, the check refuses to run. The check also needs a Markdown table with the n8n workflow IDs in its first column.
- `check:pages --pack` needs the content pack, the private source document of every line on the site.
- `check:pages` expects the CV and resume PDFs in the build (see [Build the public site](#build-the-public-site)).

## Deployment

To deploy, set `CLOUDFLARE_API_TOKEN` in your shell or secret store, never in a file. Run the deploy from outside the repo folder, so Wrangler does not read `wrangler.jsonc` (a Workers config). Deploy only the `out-public/` folder that QA checked, with the steps in [Deploy the build that QA checked](#deploy-the-build-that-qa-checked). When only the PDFs change, follow [docs/release-cv.md](docs/release-cv.md).

The site is a Cloudflare Pages project named `suphanut`. [ADR 0002](docs/adr/0002-public-site-on-cloudflare-pages.md) records why.

### Deploy the build that QA checked

Deploy the `out-public/` folder that QA checked. Do not build again before the deploy (decision `portfolio-em-deploy-qa-artifact`).

Next.js makes a new random build ID for every build. The build ID is in the inline scripts of the page, and `_headers` lists the sha256 of each inline script. So two builds of the same commit and the same content give a different `index.html` and a different Content Security Policy. A new build is a build that QA did not check.

1. Keep the folder that QA checked, for example in the worktree where it was built. Do not run a build or `release:cv` in that worktree, because both write `out-public/` again.
2. Just before the deploy, compare the sha256 of `out-public/index.html` and `out-public/_headers` with the values in the QA report:

	```bash
	shasum -a 256 <checked-folder>/index.html <checked-folder>/_headers
	```

	When a value is different, stop.
3. Check that the code on `main` is the code QA checked. Only the README and `docs/` may differ, because they are not in the build:

	```bash
	git diff --name-only <checked-commit> origin/main
	```

	When another file is in the list, stop. The folder does not show that change.
4. Deploy the folder from outside the repo folder. Give the commit that QA checked:

	```bash
	(cd "${TMPDIR:-/tmp}" && npx --prefix <path-to-repo> wrangler pages deploy <checked-folder> \
		--project-name suphanut --branch main --commit-dirty=true --commit-hash <checked-commit>)
	```

5. Check the live site. The sha256 of the home page is the value from step 2, and the `Content-Security-Policy` header is the same as the line in `_headers`:

	```bash
	curl -s https://suphanut.pages.dev/ | shasum -a 256
	curl -sI https://suphanut.pages.dev/ | grep -i content-security-policy
	npm run check:routes -- https://suphanut.pages.dev --public
	```

6. Write down the new deployment ID and the one before it, which is the rollback target (`wrangler pages deployment list`, as in [Roll back to an earlier deployment](#roll-back-to-an-earlier-deployment)). Keep the folder: the next PDF release starts from it.

### Roll back to an earlier deployment

Use this when the live site is broken after a deploy: `check:routes` fails against https://suphanut.pages.dev, or a page, image, or PDF is wrong. A rollback makes an earlier production deployment live again. It does not build anything.

> **Needs the owner's approval.** A rollback changes the live site. Ask before you run it.

> **Not run yet.** No one has tested these steps on this project. The steps follow the Cloudflare docs: [Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/) and the [rollback API](https://developers.cloudflare.com/api/resources/pages/subresources/projects/subresources/deployments/methods/rollback/).

Before you start, know what comes back. The whole site goes back to the target deployment, including the CV and resume PDFs and the link-preview image. The `main` branch on GitHub does not change, so after a rollback the live site and `main` differ until you deploy a fix.

1. Find the target. Run this from outside the repo folder, with `CLOUDFLARE_API_TOKEN` set:

	```bash
	(cd "${TMPDIR:-/tmp}" && npx --prefix <path-to-repo> wrangler pages deployment list \
		--project-name suphanut --environment production)
	```
	<!-- unverified: needs CLOUDFLARE_API_TOKEN; only `--help` was run -->

	Pick the last production deployment that worked, usually the one before the current one. The first 8 characters of a deployment ID are also its preview address, so you can look at the target first: `https://<first-8-characters>.suphanut.pages.dev`. Only production deployments that built and that Cloudflare has not deleted can be targets.

2. Roll back. Use one of the two ways:
	- In the Cloudflare dashboard: go to **Workers & Pages**, select the `suphanut` project, and go to **Deployments**. In **All deployments**, open the three-dot actions menu of the target, select **Rollback to this deployment**, and confirm.
	- With the API: you need the full deployment ID (a UUID) from step 1, and a token with the **Pages Write** permission.

		```bash
		curl -X POST \
			"https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/suphanut/deployments/<deployment-uuid>/rollback" \
			-H "Authorization: Bearer $CLOUDFLARE_API_TOKEN"
		```
		<!-- unverified: changes production; not run -->

		The response has `"success": true`.

3. Check the live site:

	```bash
	npm run check:routes -- https://suphanut.pages.dev --public
	npm run release:cv -- --verify-live --approved <approved.json>
	```

	`check:routes` passes. `release:cv --verify-live` compares the live PDFs with the approved sha256 values. After a rollback it fails when the target deployment has older PDFs. Report that result with the rollback.

4. Fix forward. Fix the problem on a branch, get it reviewed, and deploy again as in [Deployment](#deployment). To undo the rollback without a fix, roll back to the newer deployment: Cloudflare allows targets newer than the current one.

Write down the target ID, the time, and the output of step 3, and pass them on with the report of the problem.

## Monitoring & Observability

The live site is static files and has no logging, metrics, or health endpoint. After a deploy, `npm run check:routes -- https://suphanut.pages.dev --public` checks the live routes. `npm run release:cv` downloads each PDF from the live site and compares its sha256 with the approved value, with up to 5 tries.

## Security

- The live site has no server code, no database connection, and no secret.
- `lib/content.ts` imports `server-only`, so the database code cannot end up in a browser bundle.
- `DATABASE_URL` and `CLOUDFLARE_API_TOKEN` come from the environment only. Git ignores every `.env*` file except `.env.example`.
- Git ignores `public/*.pdf`, because the CV and resume carry a phone number.
- `npm run check:leaks` scans the build for home-directory paths, private IP addresses, Thai mobile numbers, evidence codes, n8n workflow IDs, and your private word list.
- `next.config.ts` turns off production browser source maps and the `X-Powered-By` header.
- The prototype build tells search engines not to index the pages, in each page and in `robots.txt`. Only the public build allows indexing.
- The public build sends a Content Security Policy with the hashes of its inline scripts, forbids framing, and turns off browser features the site does not use (see [Build the public site](#build-the-public-site)). Before a deploy, look at the headers with `npm run preview:public` and `curl -sI http://localhost:8788/`. The preview of `out/` with `npm run preview` has no headers. After a deploy, check them again on the live site.
- The public build deploys only the images that the page shows, so older drawings in `public/d/` and `public/demo/` are not on the live site.

## Troubleshooting

| Message or symptom | Fix |
|---|---|
| `DATABASE_URL is not set: the build reads content from PostgreSQL.` | Export `DATABASE_URL` in your shell (see [Quick Start](#quick-start)). |
| `profile table is empty: run supabase/seed.sql` | Run `npm run db:migrate`, then `npm run db:seed`. |
| `missing in public/: ... Run npm run media:import-cv -- <cv-dir> first` | Copy the PDFs in with `npm run media:import-cv -- <folder-with-the-pdfs>`. |
| `no rules file at ...` from `check:leaks` | Copy `scripts/leak-rules.example.json` to `scripts/leak-rules.local.json` and fill it in. |
| `next.config.ts changed shape; update build-public.mjs` | `build-public.mjs` edits a copy of `next.config.ts`. Update the script to match your change. |
| A build error that names a project slug and a story step | Fix that row in the database so the story has the shape in [docs/content-model.md](docs/content-model.md). |
| `/f: image stem "…" is not [a-z0-9-]+` | A `slug` or `demo_prefix` in the database has a character other than lowercase letters, digits, and hyphens. Fix the row (see [docs/content-model.md](docs/content-model.md)). |
| `_headers: a line is … characters; Cloudflare reads at most 2000` | The Content Security Policy grew past 2,000 characters, usually because the page has more inline scripts. Reduce the inline scripts, or change `scripts/public-output.mjs`. |
| `build names images that are not in the output: /d/…` | The page or one of its text files names an image that is not in `public/d/` or `public/demo/`. Add the image (see [docs/content-model.md](docs/content-model.md)) or remove the name, then build again. |
| The sha256 of `out-public/index.html` is different from the QA report after a new build | This is expected: Next.js makes a new build ID for every build. Deploy the folder that QA checked, as in [Deploy the build that QA checked](#deploy-the-build-that-qa-checked). |
| Wrangler deploys with the wrong config | Run the deploy from outside the repo folder, as in [Deployment](#deployment). |

## Known Limitations

- The content is in English only.
- A content change needs a new build and a new deploy. The live site never reads the database.
- The machine that builds the site needs network access to the database.
- `check:pages --pack` and the full leak check depend on private files. You cannot run them unchanged in a fresh clone.

## Contributing

This is a personal project. Open an issue to report a bug or suggest a change.

## Documentation

- Live site: https://suphanut.pages.dev
- [ADR 0001: static export](docs/adr/0001-static-export-on-cloudflare-workers-assets.md) (in Thai)
- [ADR 0002: the public site on Cloudflare Pages](docs/adr/0002-public-site-on-cloudflare-pages.md) (in Thai)
- [Content model](docs/content-model.md): the tables and the rules for each row
- [Release the CV and resume PDFs](docs/release-cv.md)

## License & Ownership

The code is under the [MIT License](LICENSE).

The MIT License does not cover the content. The text in `supabase/seed.sql` and `lib/copy.ts`, the profile photo and illustrations in `public/d/`, the demo drawings in `public/demo/`, and the site icon are © 2026 Suphanut Meeyindee, all rights reserved. Replace them with your own before you publish a site built from this code.

Maintained by fluke-suphanut.
