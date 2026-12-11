# M3: the Science Atlas website (hosting config and a live load check)

Part of [PLAN-science-atlas-repo.md](../PLAN-science-atlas-repo.md), step M3. Owner's go-ahead and project id: 10 December 2026, **`science-atlas-32`**. The orchestrator has already created the Firebase project; its default hosting site is `science-atlas-32` (`https://science-atlas-32.web.app`). The orchestrator deploys after review; **you do not deploy**.

## Where you work

Worktree `/Users/davidcurie/Projects/science-atlas/.claude/worktrees/cd-m3-hosting`, branch `cd-m3-hosting` (from `main`, `node_modules` and level packages linked). Port 5233 if you need a dev server.

## Changes

1. **`firebase.json`** (repo root): hosting only.
   - `public`: `frontend/dist`.
   - SPA rewrite: every path to `/index.html` (the app has no router; `/`, `/explore` and `/science/explore` all show the explorer).
   - Headers:
     - `/explorer/levels/**`: `Cache-Control: public, max-age=31536000, immutable` (package folders are content-hashed, `<id>.<hash>`, and never change in place).
     - Vite's hashed assets (`/assets/**`): the same long immutable cache.
     - `index.html` (and `**/*.html`): `Cache-Control: no-cache`, so a deploy shows at once.
     - `levels/levels.json` or any other unhashed file the app fetches at run time: check what the app fetches from `public/` (for example `public/data/*`, `explorer/levels/levels.json` if served) and give unhashed files a short cache (`max-age=300` or `no-cache`). List what you found in the report.
   - `ignore`: the usual (`firebase.json`, `**/.*`, `**/node_modules/**`).
   - Check: a missing package file must give a 404, not `index.html`. The rewrite serves `index.html` for unknown paths, and the loader would then see HTML instead of a package. If you can, exclude `/explorer/**` from the rewrite (a rewrite only applies when no file matches, so check the actual behaviour described in the Firebase docs and say what you chose).
2. **`.firebaserc`** (repo root): `{"projects": {"default": "science-atlas-32"}}`.
3. **`.gitignore`**: `.firebase/` is already there; check.
4. **A live load check, `frontend/scripts/check-places-load.mjs`** (the plan's acceptance: every place loads). For each place in the registry (16 today; read the ids from the registry, don't hard-code them), open `<baseUrl>/?detail=low#<place>` in headless Chrome, wait until `window.__explorer.getState().placeId === <place>` and not transitioning (as `check-explorer-bounds.mjs` does), with a timeout of about 60 s per place, and record page errors (`Runtime.exceptionThrown`, console errors) and failed network requests (status >= 400). Print one line per place (PASS/FAIL, load time, errors), and exit 1 if any place fails.
   - Reuse what the other Chrome scripts do: their Chrome launch with software rendering, `explorer-url.mjs`, `holdHeavyLock()` from `heavy.mjs`, and the TMPDIR in the checks folder. One browser and one page for all places are fine if it's faster (navigate by hash); reload between places only if state leaks.
   - Usage in the header: `npx -y node@22 scripts/check-places-load.mjs <baseUrl> [--only=a,b]`.
   - No unit test needed beyond what is cheap (for example, the URL/ids helper if you split one out).
5. **`docs/WORKFLOW.md`, "Deploying":** replace "the command comes with M3" with the real steps: from the main checkout, `cd frontend && npm run heavy -- npm run build && cd .. && firebase deploy --only hosting`, then `npx -y node@22 frontend/scripts/check-places-load.mjs https://science-atlas-32.web.app` plus the existing manifest/asset 200 checks. Keep "deploys need the owner's go-ahead" as it is (the orchestrator will ask the owner whether the old standing rule now applies here). Add the site URL to "Where things live". **`docs/CHECKS.md`:** one short entry for `check-places-load.mjs`.
6. **`README.md`** (repo root): one line with the site URL.

Do not touch explorer source code. Never change a number in geometry; never update a snapshot fixture.

## Acceptance (only what this step can break)

1. `firebase.json` is valid JSON. Run `firebase hosting:channel:list --project science-atlas-32` or `firebase deploy --only hosting --dry-run` if the CLI supports it, to show it parses; **no real deploy, no preview channel**.
2. `check-places-load.mjs` passes against your own dev server on 5233 for all places (`npx vite --port 5233 --strictPort --host 127.0.0.1`), through the lock, wrapped in `gtimeout 1500`. Paste the per-place lines. If a place fails, say whether it fails on `main` too (a known issue) or is caused by the script.
3. `npx eslint scripts` (only your new script): no errors.

No full vitest, no build, no label checker (the orchestrator builds once, from the main checkout, before deploying).

## Rules

- Heavy jobs (any headless Chrome) go through the lock; Chrome scripts take it themselves (`holdHeavyLock`). Software rendering only. To wait for a job, start ONE background command that exits when it ends; no sleep loops.
- No `npm install`. `npx -y node@22` is fine. No `firebase deploy`, no `firebase hosting:channel:deploy`, no other Firebase project changes.
- Never use ports 5173, 5198, 5203 or 5231; stop your 5233 server at the end. Never touch `/Users/davidcurie/Projects/daves-world`. Nothing in `/tmp`.
- Never `git add -A` or `git add .`; stage named paths. Commit with `git -c core.hooksPath=/dev/null commit`, ending the message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and the `Claude-Session:` line from your brief.

## Report

Commits; each file with one line why; the headers and rewrite you chose (and the 404 behaviour for a missing package); the acceptance outputs; anything left over.

## State (10 December 2026)

Done. Merged into `main` (`36b69c3`, fast-forward) and deployed from the main checkout to https://science-atlas-32.web.app. Live checks: `/`, `/explore`, `/science/explore` and the main JS asset 200; every package's `manifest.json` and `data.bin` 200 with `public, max-age=31536000, immutable`; a missing package 404; `check-places-load.mjs` against the live site: all 16 places loaded (5 to 10 s each); a forced failure (`PL_TIMEOUT_MS=500`) exits 1.
