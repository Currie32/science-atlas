# Step h7: tidy small tooling and docs loose ends

Planned by the scheduled coordinator, 21 December 2026 (evening run). A scripts-and-docs step (effort medium): it closes small entries in `docs/LOOSE-ENDS.md` that make step agents and coordinators trip. No level, kit or shape changes; nothing visible on the site.

## Goal (each item is small; do them in this order and commit after each)
1. **`compare-references.mjs --regions=` takes slugs.** The region names in `src/knowledge/references/body-photos.json` have spaces (`"head and face"`); the 6s35 plan's `head-and-face` was refused. Accept either form (a slug is the name with spaces as `-`, any case), and when a name matches no region, fail with a message that lists the valid names. Put the matching in `scripts/references-lib.mjs` (one exported function) and test it in `scripts/references-lib.test.js`. Update `docs/CHECKS.md` 8b's usage lines to show a slug.
2. **New `shoot-body.mjs` views must be grouped in `viewRegions`.** The full check's `references-lib.test.js` failed on 21 Dec because 6s35 added views without grouping them; `vitest related` on `shoot-body.mjs` does not pick that test (it reads the script as text). Add one line to `.claude/agents/explorer-step.md` ("Before you report a body step") and to `docs/CHECKS.md` ("Related tests"): a step that adds a view to `shoot-body.mjs` also groups it in `body-photos.json` `viewRegions` and runs `npx vitest run scripts/references-lib.test.js`.
3. **A clear message when nothing answers on the port.** `check-explorer-labels.mjs` (default port 5231) fails with "reading 'goTo'" and `shoot-steps.mjs shoot` with "reading 'timeline'" when no dev server runs. Before opening Chrome, each script fetches its URL once (Node 22's `fetch`, a 5 s timeout) and, if it does not answer, exits with `nothing answers on <url>: start the dev server (docs/WORKFLOW.md, Ports)`. Do the same in `shoot-body.mjs` if it has the same fault (check). Test by hand on a port where nothing runs (no Chrome is opened then, so no heavy lock is needed); say the exact message in the report.
4. **Docs lines** (one or two sentences each, plain words):
   - `docs/WORKFLOW.md` "Headless runs, in one place": a dev server started with `npx vite ... &` is stopped by vite's own PID (find it with `lsof -iTCP:<port> -sTCP:LISTEN`), not the `npx` wrapper's.
   - `docs/CLOUD.md`: the main dev server's background job is cut by the harness's 30-minute default; start it with a longer `timeout` (say the value, for example 7200000 ms) when a worker needs it.
   - `docs/ADDING-A-LEVEL.md`, where step plans' "Numbers checked" is described: a plan's test limit is measured with the test's own definition on the old code (6s16's limits could not fail the old code; 6s20's "about 0.3" was 0.186).
5. **`docs/LOOSE-ENDS.md`**: remove the entries this step closes (items 1 to 4 above: the `--regions=` entry, the `viewRegions` entry, the `check-explorer-labels` "goTo" entry, the `shoot-steps` "timeline" entry, the vite PID entry, the 30-minute entry, the "plan limits" process entry). Also check the entry "Workers should stop their Chrome before their worktree is removed": `.claude/agents/explorer-step.md` already says "Before reporting, kill your own leftover wait loops, dev server and Chrome"; if that covers it, remove the entry and say so. Change no other entry.

## Files it may touch
`frontend/scripts/compare-references.mjs`, `frontend/scripts/references-lib.mjs`, `frontend/scripts/references-lib.test.js`, `frontend/scripts/check-explorer-labels.mjs`, `frontend/scripts/shoot-steps.mjs`, `frontend/scripts/shoot-body.mjs` (the port check only), `.claude/agents/explorer-step.md` (one line), `frontend/src/lib/explorer/docs/CHECKS.md`, `docs/WORKFLOW.md`, `docs/CLOUD.md`, `docs/ADDING-A-LEVEL.md`, `docs/LOOSE-ENDS.md` (all under `frontend/src/lib/explorer/`). Not `tracker.json`, not any level, kit or plan, not `body-photos.json`.

## Acceptance
- `npx vitest run scripts/references-lib.test.js` passes with the new test; `npx eslint` on the changed scripts is clean.
- `compare-references.mjs grid ba <dir> <dir> --regions=head-and-face` and `--regions="head and face"` pick the same region (use any two existing shot folders under `.claude/worktrees/checks/shots/`, for example `6s35/before` and `6s35/after` if they exist; otherwise say which you used); `--regions=nosuch` fails with the list.
- The three port messages, quoted from a run against a free port (for example 5249 with nothing on it).
- Dropped: shots, bake, build, labels (no level or page change); the full check (the coordinator runs it after the merge).

## Numbers checked (21 December 2026, on `main` at `8905e7a`)
- `compare-references.mjs`: `--regions` parsed at lines 110 (`grid regions`) and 131 (`grid ba`); usage at 9 to 11 and 162.
- `references-lib.test.js`: the `viewRegions` test at line 31 reads `shoot-body.mjs` as text (line 13).
- `docs/CHECKS.md` 8b at line 135, usage lines 143 and 144.
- The loose ends quoted above are in `docs/LOOSE-ENDS.md` sections Infra, Body and data, and Process as of `8905e7a`.

## Rules
The brief rules (the explorer-step agent type has them). Effort: medium. Port 5235 (only if a dev server is needed; it is not for this step). No npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every item and push the branch (`git push -u origin cd-h7`). Don't merge into main, push main or deploy; do not move the tracker. About 45 minutes.
