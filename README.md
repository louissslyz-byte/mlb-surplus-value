# MLB Surplus Value · V7 Public Snapshot

[Open the V7 production site](https://mlb-surplus-value-web.vercel.app/) · [简体中文](https://mlb-surplus-value-web.vercel.app/?lang=zh)

Static export of `M18_P21_LOCKOUT_SNAPSHOT_20261202_V7`. The data and valuation dates are December 2, 2026 ET. This release contains 11,658 player profiles and 1,291 published primary valuations. Values describe the dated snapshot.

Use **EN / 中文** in the header to change the interface language. The choice is saved on the device, and `?lang=en` or `?lang=zh` sets the language for a link. Player and team names, positions, dollar amounts, and individual source notes keep their original forms.

## Preview

```sh
python3 -B scripts/preview.py --port 8791
```

Open [the local preview](http://127.0.0.1:8791/). The preview script serves files and mirrors the Vercel page rewrites. Vercel serves only `public/` and runs no Python, API, or build step.

## Publish to GitHub and Vercel

From this folder, with Git, GitHub CLI, and Node.js with npm installed, set your Git author if necessary. Authenticate before pushing or deploying.

```sh
gh auth login -h github.com && gh auth setup-git && npx --yes vercel login
git add . && git commit -m "Publish V7 static snapshot" && gh repo create mlb-surplus-value --public --source=. --remote=origin --push
npx --yes vercel --prod --yes
```

Verify a production deployment with `python3 -B tests/http_smoke.py https://YOUR-SITE.vercel.app`. The smoke test requests the home page, deep links, fixed player records, and all five CSVs. [Vercel build settings](https://vercel.com/docs/builds/configure-a-build) · [GitHub CLI](https://cli.github.com/manual/gh_repo_create)

## Data and checks

- `public/data/` contains the rank-ordered search index, 100 detail shards, and the 30 team and farm records. The browser performs filtering, comparison, and all integer-cent trade calculations.
- `public/downloads/` contains original V7 CSV bytes, including two compatible URLs for contract coverage.
- `src/` contains the presentation modules, the `i18n.js` dictionary, CSS, the static data adapter, and the client-side trade engine. `scripts/export_snapshot.py` regenerates the deployable files from the original project with its pinned Python and a sealed V7. The static site and the checked-in parity tests run independently of the original project.

```sh
V7_PROJECT=../mlb-trade-value-model-baseball-trade
"$V7_PROJECT/work/release_py31214/bin/python" -B scripts/export_snapshot.py "$V7_PROJECT" --fixtures tests/v7-parity.json
node tests/parity.mjs
STATIC_SCREENSHOTS="$PWD/.review/browser" node tests/browser.cjs
STATIC_SCREENSHOTS="$PWD/.review/bilingual" node tests/bilingual.cjs
```

Run the browser commands while the local server is up. It uses Chrome and Playwright. Set `M18_PLAYWRIGHT` to a Playwright installation path if the local Codex runtime is unavailable. Local evidence and screenshots are stored under `.review/` and excluded from Git and Vercel uploads.

Hero photograph by [Joe Glorioso / All-Pro Reels](https://commons.wikimedia.org/wiki/File:Dodgers_at_Nationals_(53677188045).jpg), cropped, under [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Team marks are sourced from the [MLB static asset service](https://www.mlbstatic.com/team-logos/144.svg).
