# Step h3: the tracker as a page on the site

Part of `../PLAN-hosted.md`. One subagent turn, under an hour. A new page at https://science-atlas-32.web.app/tracker/ (the explorer itself does not change).

## Why
Cloud sessions cannot publish or read claude.ai Artifacts, so the tracker page (today published by hand to claude.ai, with the owner's order, ideas, notes and answers kept in that page's store) cannot be updated from a hosted session. The owner chose (13 Dec): the tracker becomes a page on the site, rebuilt from `tracker.json` on every build, so every push to `main` updates it. The coordinator updates `tracker.json` as plans change; the owner gives order, notes and answers in the session chat, and the coordinator records them in the repo.

## What to build
1. **`scripts/tracker-sync.mjs`**: keep the checks as they are; add `--out=<dir>` (default: today's checks-folder publish folder, so nothing local breaks). It writes the same files there (`index.html`, `tracker.json` with `live` and `docs`, the plan and doc Markdown files).
2. **The build writes it into the site**: `npm run build` ends with the tracker in `dist/tracker/` (a `postbuild` script `tracker-sync --out=dist/tracker`, or a small Vite plugin; pick the simpler and say why). The sync's "tracker is behind" check must not fail a build (a build on a step branch may legitimately be behind): run only the writing part there, keep the checks in `check:explorer` and `tracker:sync`.
3. **`tracker/index.html`**: drop the claude.ai store (`window.claude`, the `ideas`, `notes`, `answers` and `meta/order` reads and writes, the editing UI for them). The queue shows in `tracker.json`'s order (that is the owner's order). Questions for the owner show as text with their options and "answer in the session chat". Add `<meta name="robots" content="noindex">`. Everything else (now, queue with children, done, live places, docs viewer) as today. The page keeps working when opened from the publish folder locally.
4. **`firebase.json`**: make sure `/tracker/` and its files are served as files, not rewritten to the app's `index.html` (today's rewrites exclude only `explorer`, `assets`, `data`; Firebase serves an existing file before a rewrite, but check `/tracker/` with and without the trailing slash, and add `tracker` to the exclusions if needed).
5. **Record the owner's store** before it goes away: today's `meta/order` (read 13 Dec by the main session) is `v1, levels-by-button, kit, p6, p1, cards, detail-fix, glia, heart, vessels, lungs, kidney, gut, liver, muscle-bone, skin, p4, p5a, p5b, p5c, v1-pass, speed, mito-real, nucleo-real, npc, spec, ask, journeys, detail-v2, whole-body-seamless, disease`; ideas and notes are empty; the one answer (`bounds-rule-wording`) is already in DECISIONS.md. Make `tracker.json`'s `queue` follow that order (ids not in it keep their place after the listed ones; finished ids are skipped).

## Files it may touch
Edit: `frontend/scripts/tracker-sync.mjs`, `frontend/scripts/tracker-lib.mjs` (+ its test, if the writing part moves there), `frontend/src/lib/explorer/tracker/index.html`, `frontend/package.json` (scripts only), `firebase.json` (only if needed), `frontend/src/lib/explorer/tracker.json` (queue order only). Not the docs (step h4).

## Acceptance
- `npm run tracker:sync` still passes and writes the checks-folder copy (local work unchanged).
- `npm run heavy -- npm run build`: `dist/tracker/index.html`, `dist/tracker/tracker.json` and the plan files exist; `npx vite preview --port 5249` (or `firebase emulators` if already installed; no installs) serves `/tracker/` and the page shows now / queue / done / live / docs with no console errors and no `window.claude` calls. A screenshot of it (headless Chrome, `gtimeout`), looked at by you.
- `npx vitest run scripts/tracker-lib.test.js` (if touched); eslint clean on changed scripts.
- Dropped: explorer vitest, label checker, explorer shots (the explorer does not change).

## Rules
The brief rules (the explorer-step agent type has them). Port 5249. No npm install; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy.
