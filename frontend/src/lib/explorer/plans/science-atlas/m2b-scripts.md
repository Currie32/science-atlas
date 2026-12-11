# M2b-1: scripts and hooks point at the Science Atlas repo

Part of [PLAN-science-atlas-repo.md](../PLAN-science-atlas-repo.md), step M2, after [M2a](m2a-standalone-shell.md) (done: the app runs, builds, tests and lints here). M2b is split in two steps that touch different files and run in parallel: **M2b-1** (this file: scripts and hooks) and **M2b-2** ([m2b-docs.md](m2b-docs.md): the docs). Do not edit docs (`*.md` under `src/lib/explorer/`) or the tracker files; M2b-2 does.

## Decided (owner, 10 December 2026)

- **Layout.** The main checkout (`/Users/davidcurie/Projects/science-atlas`, branch `main`) **is the integration checkout**: steps merge into `main` there, `node_modules` lives there (`frontend/node_modules`, already installed; the only place `npm install` may ever run, and only with the owner's OK), and the baked level packages there (`frontend/public/explorer/levels/`) are the ones step worktrees link. There is no `integ` worktree and no `science-integration` branch in this repo.
- **Step worktrees:** `.claude/worktrees/cd-<step>`, branch `cd-<step>`, made from `main`.
- **Checks folder:** `<main checkout>/.claude/worktrees/checks` (git-ignored): `heavy.lock`, `chrome-tmp/`, `shots/`, `tracker/`, handoffs.
- **URL path:** the explorer is at the site root `/`. Deep links are `/#<place>`. (`/explore` and `/science/explore` keep working, since the app has no router.)
- **Ports:** 5231 is the main checkout's dev server (integration, and for the owner to look at). Step worktrees use odd ports 5233 to 5249. Never 5173, 5198 or 5203 (daves-world).

## Where you work

- Worktree `/Users/davidcurie/Projects/science-atlas/.claude/worktrees/cd-m2b-scripts`, branch `cd-m2b-scripts` (made for you from `m2a-shell`, which `main` will fast-forward to, with `frontend/node_modules` and every level package folder linked from the main checkout). Port **5233** if you need a dev server.
- From inside a worktree, `heavy.mjs` already finds the checks folder. Still set `TMPDIR=/Users/davidcurie/Projects/science-atlas/.claude/worktrees/checks/chrome-tmp` for Chrome runs.

## Changes

1. **One helper for the checks folder.** New `frontend/scripts/checks-dir.mjs` exporting `checksDir()`: `HEAVY_CHECKS_DIR` if set, else `<main checkout>/.claude/worktrees/checks`, where the main checkout is the parent of `git rev-parse --path-format=absolute --git-common-dir` (the same trick `tracker-sync.mjs` and `new-step.sh` already use), so it gives the same folder from the main checkout and from every worktree. If git fails (no repo), fall back to today's `resolve(HERE, '..', '..', '..', 'checks')`. Small unit test (`scripts/checks-dir.test.js`).
   - Use it in `heavy.mjs` (the lock; keep `HEAVY_CHECKS_DIR` working and keep `heavy.test.js` passing), `check-explorer.mjs` (Chrome tmp: `<checksDir>/chrome-tmp`, not `dirname(TOP)/checks`), `baseline.mjs` (the store `<checksDir>/shots/baseline`, `BASELINE_DIR` still overrides) and `tracker-sync.mjs` (its output folder `<checksDir>/tracker`; same place as now). Grep `scripts/` for any other `'..', '..', '..', 'checks'` or `worktrees` path and route it through the helper too.
   - Result: from the main checkout, `npm run heavy -- echo ok` and `npm run check:explorer` take the lock in the checks folder with no `HEAVY_CHECKS_DIR` set.
2. **`explorer-url.mjs`:** build `${base}/?detail=low#brain` (path `/`), not `/science/explore`. Update its header comment and any test that expects the old path (a deliberate change, not a snapshot fixture). Grep `scripts/` for other hard-coded `/science/explore` and change them the same way.
3. **`export-graph.mjs`:** `format: 'science-atlas-knowledge-graph'`. Regenerate with `npm run knowledge` and commit the changed `public/data/*` (revert the timestamp-only diff in `src/knowledge/models/hodgkin-huxley.results.json`). Grep `src/` and `scripts/` for readers of the old format string first; there should be none.
4. **`baseline.mjs`:** the merge-base is taken against `main`, not `science-integration`; the header's example server is `http://127.0.0.1:5231`. Keep `baseline.test.js` passing.
5. **`scripts/new-step.sh`** (repo root): branch `cd-<step>` from `main`; link `frontend/node_modules` to the main checkout's (`<root>/frontend/node_modules`, a relative link like `../../../../frontend/node_modules` works from `.claude/worktrees/cd-<step>/frontend`; check it resolves); link each level package folder from `<root>/frontend/public/explorer/levels/` and copy its `.input-hashes.json`; drop the `.env.local` link (the explorer reads no env), or make it conditional on the file existing. Update its comments and printed message (port range 5233 to 5249).
6. **`scripts/hooks/session-start.mjs`:** removable worktrees are clean ones whose HEAD is already in `main`; the main checkout is never removable; the "one coordinating session" warning is about the main checkout (another Claude session whose cwd is the main checkout but not inside `.claude/worktrees/`), not `integ`; drop `science-integration`, `master` and `running`; the ports line lists this repo's 5231 and 5233 to 5249 as ours and 5173/5203 as daves-world's (not ours). Keep its output short.
7. **`scripts/hooks/guard-bash.mjs`:** add 5203 to the protected ports (and its message: daves-world's servers); the `npm install` message says installs need the owner's OK and run only in the main checkout's `frontend/` with `npm --prefix`. Keep it blocking exactly what it blocks now, plus 5203. Update `guard-bash.test.js`.
8. **`.claude/agents/explorer-step.md`:** "integ" becomes the main checkout (server on 5231 for the control shot); branches from `main`; nothing else.

Do not touch explorer engine, kit, levels, places or knowledge source code. Never change a number in geometry; never update a snapshot fixture.

## Acceptance

1. Unit tests for the changed scripts pass (`npx vitest run scripts`).
2. `npx eslint src scripts`: no errors.
3. **Full check from the worktree:** `npm run check:explorer` with no `HEAVY_CHECKS_DIR` set passes all its steps (bake, vitest, eslint, tracker, knowledge, build). Report the step table and the vitest counts (M2a's run is the reference: compare and explain any difference).
4. **Label checker on two places:** with your dev server on 5233, `npm run check:explorer -- --browser http://127.0.0.1:5233 --only=brain,synapse --skip=bake,vitest,eslint,tracker,knowledge,build` (or the equivalent in `docs/CHECKS.md`), wrapped in `gtimeout 2400`. Known failures are in `scripts/label-known.json`; report anything new.
5. **`new-step.sh` dry run:** from the worktree, `scripts/new-step.sh m2b-probe 5235`; check the new worktree's `frontend/node_modules` and level links resolve (`ls -L`), and `cd .claude/worktrees/cd-m2b-probe/frontend && npm run heavy -- echo ok` prints the lock path in the checks folder. Then remove it: `git worktree remove .claude/worktrees/cd-m2b-probe` and `git branch -D cd-m2b-probe`.
6. **Session hook:** run `node scripts/hooks/session-start.mjs` from the main checkout and from your worktree (read its header for how it is called; feed it what it expects on stdin if any); paste the output.

## Rules

- Heavy jobs (bake, build, full vitest, any headless Chrome) one at a time through the lock (`npm run heavy -- <command>`; `check:explorer` and the Chrome scripts take it themselves). Software rendering only; `gtimeout` on Chrome runs. To wait for a job, start ONE background command that exits when it ends; no sleep loops.
- **No `npm install` of any kind.** `npx -y node@22` for the Chrome scripts is fine.
- Never use ports 5173, 5198, 5203 or 5231; never stop a server you did not start; stop yours at the end. Never touch `/Users/davidcurie/Projects/daves-world`.
- Nothing in `/tmp`. Never `git add -A` or `git add .`; stage named paths. Commit after each working part with `git -c core.hooksPath=/dev/null commit`, ending the message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and the `Claude-Session:` line from your brief.
- Don't merge, push, deploy or create a Firebase project.

## Report

Commits (hash, subject); each file changed with one line why; each acceptance check with the command and key output; anything left over (scripts you found that still assume daves-world and did not fix, with why).

## State (10 December 2026)

Done and merged into `main` (M2b-1 `16d98bd`, `5e7b4b3`; M2b-2 `934076d`). Owner's decision: a leaner acceptance instead of checks 3 and 4 and the repo plan's "check:explorer in full, label checker on two places". M2b changed only scripts, hooks and docs, and M2a had just run the full vitest and build on the same app code. So after the merge: `check:explorer --skip=vitest,build` from the main checkout with no `HEAVY_CHECKS_DIR`, plus one bounds run on `brain` against 5231 (the new `/` URL). The label checker waits for the first real step (M5).
