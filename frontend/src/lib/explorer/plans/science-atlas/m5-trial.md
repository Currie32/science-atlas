# M5 trial: the first hosted step (label checker `--only` takes a list)

Part of `../PLAN-science-atlas-repo.md` (M5, hosted sessions). Run **hosted** (claude.ai/code), following `docs/CLOUD.md`. Small on purpose: the point is to prove the hosted set-up end to end (install, bake, dev server, headless Chrome, commit, push, report) on a real but tiny fix.

## Goal
`scripts/check-explorer-labels.mjs --only=a,b` today treats `a,b` as one place id, so it checks one empty view and passes. Make `--only` take a comma-separated list of place ids: check exactly those places (each still in its own fresh browser, as now), in the order given, adding any that the walk from `brain` does not reach (as the single-id form does today). A single id behaves exactly as before. An unknown id is an error (exit code non-zero, one line naming it), not a silent pass.

## Files it may touch
Edit: `frontend/scripts/check-explorer-labels.mjs` (argument parsing and the place filter only; update its usage comment). New: `reports/m5-trial.md`. Nothing else: `check-explorer.mjs` keeps calling one place per run.

## Acceptance
- Session start: `scripts/cloud-session-start.sh` ran (npm ci, bake, checks folder). Give each stage's time in the report (from its output, or rerun what is needed).
- Dev server on 5231 (`npm run dev -- --port 5231 --strictPort`, in the background).
- `gtimeout 2400 npx -y node@22 scripts/check-explorer-labels.mjs http://127.0.0.1:5231 --only=membrane,ampa --sizes=1440x900` (with `CHROME` set): two lines, one per place, each with its view count; 0 problems. Then `--only=membrane` alone: the same views for membrane as in the list run. Then `--only=membrane,nosuchplace`: exits non-zero naming `nosuchplace`.
- `npx eslint scripts/check-explorer-labels.mjs` clean.
- Dropped: vitest, build, shots (the change is the script's argument handling only).

## Report (`reports/m5-trial.md`)
The ADDING-A-LEVEL report format, plus a section **"Hosted environment"**: the timings of npm ci, the bake (and how many levels it baked), dev server start, each label run; the Chrome and Node versions; anything that failed or needed a workaround (network blocks, missing tools such as `gtimeout`, Chrome flags), and what `docs/CLOUD.md` should say differently. No home paths, names or emails.

## Rules
Branch `cd-m5-trial` from `main`. Commit with `git -c core.hooksPath=/dev/null commit`, staged by named paths only. Push the branch `cd-m5-trial`. Never merge, never push `main`, never deploy. No `npm install` (the start script's `npm ci` is the only install). Nothing in `/tmp`.
