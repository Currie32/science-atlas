# Handoff: scheduled coordinator, 15 December 2026 (after the shoulders, crotch and lower back)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-15c.md` (read it and `15b` for the setup, rules and older loose ends). This file adds what changed since then. For the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read the whole file before starting.

## Goal
Keep making `#body` look like a real adult man before the chest organs (standing plan `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`). The skin stays see-through (owner, 15 Dec).

## What happened since 15c
- **The run that took the lock at 06:52 UTC never released it** and wrote no handoff (its machine was most likely reclaimed). From the git log it merged and deployed **6s7 face** (`06e3eec`) and **6s9 legs** (`40b0894`), both with green Action runs, and left **6s10** as two WIP commits on `cd-6s10`. Whether it ran the full `check:explorer` after those merges is unknown; this run's three full checks (below) cover them.
- This run (lock taken 12:53 UTC) did three steps, each reviewed from its shots by the coordinator, merged, full `check:explorer` after the merge (all 6 pass each time), pushed, Action run green, tracker moved:
  1. **6s10 shoulder line and shoulder blades**: merge `33ee067`, body `badde763e6`. The seam's real causes were a field step at the arm's flat cap (`armSd`) and the relief mask's slope stepping at every 0.25 cm cell (`makeMask` now interpolates node gradients); the relief gate now fades. Soft shoulder blades with a spine ridge, no rim. New tests: no field step over 0.05 cm across the shoulder line; soft blades. Check: vitest 967 tests.
  2. **6s11 the crotch at its surveyed height** (plan written this run): merge `8581e67`, body `9697109538`. One carve in `torsoPiece` `carves`; the legs part at 84.4 cm (ANSUR 84.59; was 78.75). New crotch test. Check: vitest 968.
  3. **Whole-body review 2** (87 views, `.claude/worktrees/checks/shots/review-1215b/`, git-ignored), logged at the top of the realism loop's Review log; worst fault turned into **6s12**.
  4. **6s12 the lower back**: merge `d2ba856`, body `db242b307f` (296 KB, 31,170 skin triangles, cap 34,000). The erectors are soft columns fullest in the loin, the spine furrow deepest there, the latissimus without a rim. New tests: no rim (slope turn under 30 degrees per cm), the columns taper. Check: vitest 57 files, 970 tests; eslint 0; build pass.
- `realism-loop.md` "Known faults" has new entries for the shoulders and back, the crotch and the lower back, with what still looks wrong.

## Where things are
- `main` is the integration branch and deploys. No worktrees are left. Branches `cd-6s10`, `cd-6s11`, `cd-6s12` are kept on origin.
- Shots (git-ignored, may be gone): `.claude/worktrees/checks/shots/6s10/`, `6s11/`, `6s12/` (before/after, solid and see-through), `review-1215b/`.
- No open questions in `tracker.json`.

## Running right now
Nothing. No subagent, dev server or Chrome. The lock file is set to `free` in the same push as this handoff.

## Next steps
1. Take the lock; check the last Action run is green.
2. Queue now: `p6-real` (the realism loop), then `p6-e` (chest organs). There is no queued body step: write the next ones from review 2's ranked faults (realism loop, Review log, "scheduled run 2"):
   - **6s13 feet** (fault 2): long flat wedges with a near-vertical heel; the toes a row of separate pegs on a flat plate from the front; a blocky heel from behind; a hard horizontal line where the leg meets the foot at the ankle top (`foottop`, `footfront`, `ankleouter`; likely near `FOOT_TOP` / the foot blend in `bodySd`). Probably the most visible remaining fault up close.
   - **Hands** (fault 3): splayed sausage fingers hooked like a claw; a dark speck on a fingertip.
   - A band across the buttocks and hips near y 95 (`backlow`, `hips`; seen by 6s12, also before it) may be the old "hip step": worth a field scan like 6s10's.
   - Smaller: the deltoid front a proud knob; the rectus pads stacked in profile; the thigh gap a narrow slit.
3. One body step at a time (one skin mesh); after each merge: `check:explorer`, push, Action run, tracker, faults into `realism-loop.md`.

## Loose ends
- **Shot paths from a worktree:** `shoot-body.mjs` resolves `<outDir>` against the working directory, so `../.claude/worktrees/checks/...` from a worktree's `frontend/` lands inside the worktree. Give workers absolute paths (6s12's worker did).
- **Chrome as root:** 6s12's worker reported that headless Chrome would not start as root without `--no-sandbox` and that a long `TMPDIR` broke Chrome's socket path; it used a wrapper and a short symlink (both removed). The coordinator's own `shoot-body.mjs` run from the main checkout worked with `TMPDIR=../.claude/worktrees/checks/chrome-tmp` and `CHROME=/usr/bin/google-chrome`. Not traced; if a worker hits it again, consider a fix in the shoot scripts (a step, with a plan).
- **Stopping a dev server started with `npx vite ... &`:** killing the saved PID kills only the `npx` wrapper; the vite node process kept port 5231 until killed by its own PID (`lsof -iTCP:5231 -sTCP:LISTEN`).
- 6s10's field scan found a 0.1 to 0.18 cm field step under the chin and jaw (y 153.5): for a face step.
- The flipped-triangle specks (6s8) are probably fixed by 6s10's arm-cap fix but were never counted.
- Older loose ends of 15c (head 1.27 cm wider than ANSUR, CSF 2 mm a model figure, the notch at the top back of the dome) still stand.

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read handoffs/HANDOFF-scheduled-coordinator-2026-12-15d.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run is green. Then plan 6s13 feet from review 2's faults (plans/whole-body/6s13-feet.md, the same form as 6s12-lower-back.md), queue it before p6-real, and run it with an explorer-step worker in its own worktree (scripts/new-step.sh 6s13 5243). Review its shots yourself from many directions and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end.
```
