# Step h2: deploy by GitHub Action

Part of `../PLAN-hosted.md`. One subagent turn, under an hour. No change to the site itself.

## Why
Today the main session deploys from the owner's Mac with the owner's Firebase login (`firebase deploy --only hosting`). Hosted sessions have no Firebase login and Claude environment variables are not secret. So: a GitHub Action deploys whenever `main` changes, with the deploy key in a GitHub secret. "Deploy" becomes "push checked work to `main`".

## What to build
`.github/workflows/deploy.yml`:
- **Triggers:** `push` to `main`, ignoring changes that cannot change the site (`paths-ignore`: `**/*.md`, `reports/**`, `handoffs/**`, `.claude/**`; keep `frontend/src/lib/explorer/tracker.json` and the tracker page deploying, since step h3 serves the tracker from the site); and `workflow_dispatch` (a manual run).
- `concurrency: { group: deploy, cancel-in-progress: false }` so two pushes never deploy at once; `permissions: contents: read` (plus `checks: write` / `pull-requests: write` only if the deploy action needs them; say why).
- **Job** on `ubuntu-latest`: checkout; `actions/setup-node` with Node 22 and the npm cache keyed on `frontend/package-lock.json`; in `frontend/`: `npm ci`, `npm run build` (its `prebuild` bakes the level packages; check that, else run `npm run bake:levels` first).
- **Deploy** with `FirebaseExtended/action-hosting-deploy` (pin a release tag; look up its current README for the inputs): `firebaseServiceAccount: ${{ secrets.FIREBASE_SERVICE_ACCOUNT_SCIENCE_ATLAS_32 }}`, `projectId: science-atlas-32`, `channelId: live`, `repoToken: ${{ secrets.GITHUB_TOKEN }}`. The secret name is fixed here because the owner's checklist uses it.
- **Live check** after the deploy: `npx -y node@22 scripts/check-places-load.mjs https://science-atlas-32.web.app` with `CHROME` set to the runner's Chrome (`ubuntu-latest` has `google-chrome`; find its path), under `timeout 1800`. The script takes the heavy lock: make sure the lock folder resolves on the runner (`scripts/checks-dir.mjs`), creating it if needed. A failing live check fails the job (the site is already deployed; the red run is the alarm).
- A short comment block at the top: what it does, the secret it needs, how to run it by hand.

## Files it may touch
New: `.github/workflows/deploy.yml`. Edit (only if needed for the runner, and say why): `frontend/scripts/checks-dir.mjs`, `frontend/scripts/check-places-load.mjs`. Not the docs (step h4).

## Acceptance
- The workflow file is valid: `npx -y @action-validator/cli .github/workflows/deploy.yml` if it runs without an install into the repo, else `actionlint` via `npx` / a careful read against the GitHub Actions schema; say which.
- Locally, the exact build commands the job runs work from a clean `frontend/` state as far as can be checked without a reinstall (`npm run build` under `npm run heavy --`).
- `check-places-load.mjs` with `CHROME` set and the checks folder absent: it creates what it needs (test by pointing it at the live site once, under `gtimeout 1800`; all places PASS).
- The workflow cannot be run until the owner adds the secret: say exactly what the first manual run (`workflow_dispatch`) should show.
- Dropped: vitest, label checker, shots (no app code changes).

## Numbers checked (13 December 2026)
- `firebase.json` at the repo root (`hosting.public: frontend/dist`), `.firebaserc` default project `science-atlas-32`.
- Today's deploy: `cd frontend && npm run heavy -- npm run build && cd .. && firebase deploy --only hosting`, then `check-places-load.mjs https://science-atlas-32.web.app` (WORKFLOW.md "Deploying").
- `frontend/package.json` `engines.node` is `25.8.0` (the owner's Mac); the hosted trial ran on Node 22 fine. If `npm ci` refuses Node 22 because of `engines`, say so; don't change `engines` without saying why.

## Rules
The brief rules (the explorer-step agent type has them). Port 5247 (no dev server needed). No npm install; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy, and don't run the workflow.
