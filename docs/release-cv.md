# Release the CV and resume PDFs

`npm run release:cv` puts the CV and resume PDFs on the live site only when each file is byte-identical to the file QA approved. QA records each approval in an approval file. The script reads that file and compares sha256 hashes 4 times: in the source folder, in `public/`, in `out-public/`, and on the live site after the deploy.

## Approval file

QA writes one JSON file. Pass its path with `--approved <file>` or the `PORTFOLIO_APPROVED` environment variable. Keep the file outside this repository.

```json
{
  "schema": 1,
  "files": {
    "Suphanut-Meeyindee-CV.pdf": {
      "sha256": "<64 lowercase hex characters>",
      "approved_by": "qa-engineer",
      "approved_on": "2026-11-27",
      "gate": "qa/cv-update-2026-11-27.md#round-6"
    },
    "Suphanut-Meeyindee-Resume.pdf": {
      "sha256": "<64 lowercase hex characters>",
      "approved_by": "qa-engineer",
      "approved_on": "2026-11-27",
      "gate": "qa/cv-update-2026-11-27.md#round-6"
    }
  }
}
```

| Field | Required | Rule |
|---|---|---|
| `schema` | yes | `1` |
| `files.<name>` | yes, for every file in [`lib/downloads.json`](../lib/downloads.json) | The key is the file name on the site. The script ignores other keys. |
| `sha256` | yes | The hash of the exact file QA passed, in lowercase hex |
| `approved_by` | yes | The role that approved the file |
| `approved_on` | yes | `YYYY-MM-DD` |
| `gate` | no | Where the QA result is written. The script does not read it. |

When QA approves a new file, QA replaces its entry. A file that is not approved has no entry, so the release stops.

## Release on the live site

Do not let `release:cv` deploy to the live site. Before it deploys, the script builds the whole site again (step 4 in [Run it](#run-it)), and every build has a new Next.js build ID, so the page and its Content Security Policy would differ from the build that QA checked (see [Deploy the build that QA checked](../README.md#deploy-the-build-that-qa-checked)). Use the script to check the PDFs, then put the PDFs into the folder that is live now and deploy that folder. The new deployment differs from the live one only in the two PDFs.

You need:

- The live folder: the `out-public/` folder of the current production deployment, which QA checked.
- The PDF folder with the files QA approved, and the approval file.

1. Check the PDFs in a separate worktree at the commit on `main`, not in the worktree that holds the live folder, because the script writes `out-public/` again. The database must have every migration (`npm run db:migrate`).

	```bash
	npm run release:cv -- <pdf-folder> --approved <approval-file> --no-deploy
	```

	The script exits with `0` and prints `ok` for every PDF in the source folder, in `public/`, and in `out-public/`. Do not deploy the `out-public/` that this run wrote.
2. Copy the live folder and put the approved PDFs into the copy:

	```bash
	cp -R <live-folder> <deploy-folder>
	cp <pdf-folder>/Suphanut-Meeyindee-CV.pdf <pdf-folder>/Suphanut-Meeyindee-Resume.pdf <deploy-folder>/
	```

3. Check that only the PDFs differ:

	```bash
	diff -rq <live-folder> <deploy-folder>
	shasum -a 256 <deploy-folder>/*.pdf
	```

	`diff` lists only the two PDF files. Each sha256 is the value in the approval file. When the page count of a PDF changed, its button label in [`lib/downloads.json`](../lib/downloads.json) is wrong: stop, because the label is part of the page and needs a new build and a new QA check.
4. Deploy `<deploy-folder>` as in step 4 of [Deploy the build that QA checked](../README.md#deploy-the-build-that-qa-checked), with the commit of `main` as `--commit-hash`.
5. Check the live site:

	```bash
	npm run release:cv -- --verify-live --approved <approval-file>
	curl -s https://suphanut.pages.dev/ | shasum -a 256
	```

	`--verify-live` exits with `0`. The sha256 of the home page is the same as before the release, because only the PDFs changed. When a check fails, roll back to the deployment before this one ([Roll back to an earlier deployment](../README.md#roll-back-to-an-earlier-deployment)) and report it.
6. Write down the new deployment ID and the rollback target. `<deploy-folder>` is now the live folder. Keep it for the next release.

## Run it

The full run below also deploys. Without `--project`, it deploys to `suphanut`, the live site. Give a test Pages project with `--project` and its address with `--base`. For the live site, use [Release on the live site](#release-on-the-live-site).

```bash
export DATABASE_URL="postgres://localhost:5432/portfolio"
export CLOUDFLARE_API_TOKEN=...            # from your secret store, never from a file in the repo
npm run release:cv -- <folder-with-the-pdfs> --approved <approval-file> \
	--project <test-project> --base https://<test-project>.pages.dev
npm run check:pages -- https://<test-project>.pages.dev --public
```

To check a release without a deploy, use `--no-deploy` instead of `--project` and `--base`.

The release runs these steps and stops at the first failure:

1. It checks the settings and the approval file. A problem here exits with code 2, before the script reads any PDF.
2. It hashes the PDFs in the source folder. If any PDF does not match, the script exits with code 1 and copies nothing.
3. It copies the PDFs into `public/` and checks the copies.
4. It runs `npm run build:public` and checks the PDFs in `out-public/`.
5. It deploys `out-public/` to Cloudflare Pages.
6. It checks that the live home page links each PDF. Then it downloads each PDF from the live site and compares the hashes. It retries up to 5 times, 3 seconds apart, while the new deployment propagates.

Other modes:

- `--no-deploy` stops after step 4. Use it to check a release without publishing it.
- `--verify-live` runs step 6 only. Use it to confirm what the live site serves now. It needs no folder, database, or token.
- `--base <url>` checks another address, such as a preview deployment. `--project <name>` deploys to another Pages project.

Exit codes: `0` means every check passed, `1` means a hash or a live check failed, and `2` means an argument, a setting, or the approval file is wrong.

## Tests

```bash
npm run test:scripts
```

The tests run the real script against temporary files and a local HTTP server. They never touch the live site, the database, or Cloudflare.
