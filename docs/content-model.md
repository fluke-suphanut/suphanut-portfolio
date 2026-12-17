# Content model

All site text lives in PostgreSQL. [`lib/content.ts`](../lib/content.ts) is the only module that reads it, and it reads only during `next build`. The schema is in [`supabase/migrations/`](../supabase/migrations/), and the content is in [`supabase/seed.sql`](../supabase/seed.sql).

## Build guard

The build fails when the content has the wrong shape:

- A section has the wrong number of rows: 6 projects, 3 cards, 4 n8n stories, 3 hero metrics, 3 timeline rows, 22 skills, or 4 skill groups. A public build may have fewer n8n stories, or none.
- A featured project does not have all four story steps: one graded Problem paragraph, an Approach with at least one list item, the Result bullets, and one graded Impact paragraph.
- A project groups some of its bullets into features but not all of them, or the bullets of one feature are not next to each other.

## Columns

| Column | Values | Meaning |
|---|---|---|
| `grade` | `counted`, `estimated` | `counted` (✅) is recounted or rerun from real data. `estimated` (⚠️) is taken from a record made at the time. A line with both marks gets `estimated`. Designs A to C show the grade as a badge. Design D shows no badges and has one footnote under the numbers instead (`D_LABELS.numbersNote` in [`lib/copy.ts`](../lib/copy.ts)). |
| `source` | `✅`, `⚠️`, or both | The marks of the line. The evidence behind each line stays in the private content pack. The site never selects this column. |
| `disclosure` | `cv`, `new_pending`, `new_approved` | `cv`: the line is already in the CV. `new_pending`: the line is not approved for publication yet. `new_approved`: the line is new and approved. The public build (`PORTFOLIO_PUBLIC=1`) drops `new_pending` rows and hides the n8n section when no story is left. |
| `project_bullets.group_title` | text or null | Bullets with the same title form one feature with its own heading. |
| `projects.short_title` | text, 1 to 26 characters, required | The title on the design F Works card, which shows two lines at most. The case-study dialog, the card's `title` attribute, View all, the Playground, and the CV keep the full `title`. Added by [`20261216000000_round_a.sql`](../supabase/migrations/20261216000000_round_a.sql), which fills existing rows with the first 26 characters of `title` until the seed sets the real value. A value longer than 26 characters fails the `projects_short_title_len` check. |
| `profile.linkedin_url` | `https://linkedin.com/in/<name>` or `https://<sub>.linkedin.com/in/<name>`, with an optional `/` at the end, or null | The LinkedIn icon in design F Contact. Use the same address as the CV header. Null hides the icon. `<name>` has letters, digits, `_`, and `-` only, and `<sub>` lowercase letters only. Added by the same migration. Other addresses fail the `profile_linkedin_url_https` check. [`supabase/rollback/20261216000000_round_a.down.sql`](../supabase/rollback/20261216000000_round_a.down.sql) drops both columns. |
| `projects.summary_grade` | grade or null | Set it when the summary line states a number, so the line gets a badge. |
| `projects.demo_prefix`, `demo_product` | text or null | The demo drawing set in `public/demo/` and the made-up product name shown with it (designs A to C). Design F uses `demo_prefix` as the name of the demo screen in the case-study dialog, `public/d/f-screen-<demo_prefix>-{720,1440}.webp`. A project without a `demo_prefix` has no demo screen in the dialog. Use lowercase letters, digits, and hyphens only: design F fails the build with `/f: image stem "…" is not [a-z0-9-]+` for any other character, in `demo_prefix` or in `slug`. |

## Project stories

`project_story` holds the Problem, Approach, and Impact steps (`step` is `problem`, `approach`, or `impact`).

- Problem and Impact are one `text` row each, with a grade.
- In Approach, `text` rows before the first `item` are the lead line. `text` rows after the items are a closing paragraph, shown as a note when graded. A `sub` row nests under the `item` above it.
- A bullet body with line breaks shows its first line as the lead and the other lines as a sub-list, with one badge after the last item.

## Other tables

- `skill_groups` and `skill_group_items` hold the four skill groups of design D. The flat `skills` table is for designs A to C.
- There is no phone number column, on purpose.

## Images

- `public/demo/*.webp` are demo drawings with made-up data, at 720 px and 1440 px wide, with metadata removed. Every one is shown with the caption "Illustration · sample data". `npm run media:import -- <media-dir>` makes them again from the source drawings. When the source files use other names, map them in `scripts/demo-media.local.json` (git ignores it): `{ "<site prefix>": "<source prefix>" }`.
- `public/d/` holds the images of design F (names that start with `f-`, see [Add or change a design F image](#add-or-change-a-design-f-image)) and of design D. Both designs use the profile photo with the background removed. `npm run media:import-d -- <assets-dir>` copies the fixed list of design D images. It fails when a file is not named in the generated-images README of that folder. It does not copy the design F images.
- The site icon (`app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`) is shared by every page. Next.js adds the `<link rel="icon">` and `apple-touch-icon` tags. Next.js rejects an ICO whose PNG frames have no alpha channel, so keep the frames in RGBA.

### Add or change a design F image

Design F looks up each project image by a fixed name in `public/d/` ([`app/f/parts.tsx`](../app/f/parts.tsx), function `art`). Every image has two files of the same drawing, 720 px and 1440 px wide. The browser picks one of them. When a file is missing, the build fails.

| Image | Where it shows | File names |
|---|---|---|
| Cover | the card and the top of the case-study dialog of a featured project (`kind = 'featured'`) | `f-cover-<slug>-720.webp`, `f-cover-<slug>-1440.webp` |
| Card drawing | the card of a smaller project (`kind = 'card'`) | `f-card-<slug>-720.webp`, `f-card-<slug>-1440.webp` |
| Demo screen | the case-study dialog of a project with a `demo_prefix` | `f-screen-<demo_prefix>-720.webp`, `f-screen-<demo_prefix>-1440.webp` |

`<slug>` is `projects.slug` and `<demo_prefix>` is `projects.demo_prefix` of the project.

To add or change an image:

1. Find the file names in the table, from the project's `kind`, `slug`, and `demo_prefix`.
2. Make the image as WebP at 720 px and at 1440 px wide, with the metadata removed. Show only made-up data.
3. List both files in the generated-images README, with their source and how you made them. `npm run check:leaks -- <n8n-inventory.md> out --images <README.md>` fails on an image file that the README does not name.
4. Copy both files into `public/d/`. `npm run media:import-d` does not copy design F images.
5. Run `npm run build`. When a file is missing, the build stops with `/f: missing public/d/<name>-<width>.webp`. Add the missing file and build again.
6. Run `npm run check:leaks` with `--images` as in step 3, and look at the card and the dialog in `npm run preview`.
7. Run `npm run build:public`, then the same check on the output that is deployed: `npm run check:leaks -- <n8n-inventory.md> out-public --images <README.md>`. The public build deploys only the images that the page names, so also check that the new files are in `out-public/d/`.

When you rename a `slug` or a `demo_prefix`, rename the image files to match in the same change.
