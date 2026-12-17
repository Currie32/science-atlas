# Handoff: scheduled coordinator, 17 December 2026 (feet, hands, hip band)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-15d.md` (read it, and `15b`/`15c` for the setup and older loose ends). This file adds what changed since then. It is for the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read the whole file before starting.

## Goal
Keep making `#body` look like a real adult man before the chest organs (standing plan `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`). The skin stays see-through (owner, 15 Dec).

## What happened since 15d
- **The run that took the lock at 2026-12-15 18:52 UTC never released it** and wrote no handoff (its machine was most likely reclaimed). It planned 6s13 and 6s14 (`30d07aa`, `747c4df`), and its 6s13 worker left two commits on `cd-6s13`. **No other run committed anything for about 47 hours** (15 Dec 19:12 to 17 Dec 18:01 UTC). Either the scheduled task did not fire or its runs stopped before taking the lock. Not traced: the owner may want to check the routine's run history.
- This run (lock taken 17 Dec 18:01 UTC) did three steps. For each: a worker built it, the coordinator reviewed its shots and sent it back for one round, then merged it, ran the full `check:explorer` (all 6 steps pass), pushed, checked the Action run and moved the tracker.
  1. **6s13 the feet**: merge `f05d139`, body `44b7d7b508`. The shin runs into a domed instep in one sweep. The old ankle line was a 44-degree corner where the lowest leg rows, a straight pipe, met the foot's ramp. The top of the foot is a dome. The heel is narrow above and round behind. The Achilles is one spline cord (its old polyline joints printed lines across the heel). New tests: ankle front and instep turn under 30 degrees per cm, the dome has no crease, the heel shape, the back of the heel has no crease. Action run green.
  2. **6s14 the hands**: merge `fc846c1`, body `8c78b4ecae`. The fingers lie close and taper, curving through the joints. The back of the hand is a plate. The thumb lies along the index with a soft web. The thumb's dark speck was the thin nail plate at a grazing angle. New tests: the fingers taper, the thumb reaches about the index PIP. Action run green.
  3. **6s15 the band across the hips** (plan written this run, `plans/whole-body/6s15-hip-band.md`): merge `d6df996`, body `a4625b5472`. The cause was the leg's flat top at 93 cm, which stood 0.4 to 0.8 cm out of the trunk, plus a curvature knot at the leg's row 89. The leg now ends in a smooth dome inside the trunk (rows to 103 cm, `LEG_Y_TOP` 103). New test: no band (fails on the old code). The Action run for `0a7d54f` was started; see "Current state".
- **Test timeouts** (`20cc92d`): two tests in `kit/body.test.js` failed `check:explorer` by timeout only: "the field of the head and the nape has no step" (about 5.3 s even alone) and "is deterministic, and scales with the stature" (under load). Each now has a 60 s timeout. The final full check passed with no reruns: 57 files, 976 tests.
- `realism-loop.md` "Known faults" has new entries for the feet, the hands, and the hips and buttocks (after 6s13, 6s14 and 6s15), each saying what still looks wrong.

## Where things are
- `main` is the integration branch and deploys. No worktrees are left. Branches `cd-6s13`, `cd-6s14` and `cd-6s15` are kept on origin.
- Shots (git-ignored; gone when the machine is reclaimed): `.claude/worktrees/checks/shots/6s13/` (`befores-*`, `afters-*`, `afters2-*`), `6s14/` (same prefixes), `6s15/before/` and `6s15/after/` (`beforesolid-*`, `aftersolid-*`). Full check logs: `.claude/worktrees/checks/logs/`.
- New shoot views in `frontend/scripts/shoot-body.mjs`: `instep` (6s13), `thumbtip` (6s14), `buttockclose`, `buttockrake`, `hipsclose` (6s15).
- No open questions in `tracker.json`.

## Current state
- Live (Action runs green, checked this session): 6s13 (run for `209b5ae`) and 6s14 (run for `092d5b0`). 6s15 (`0a7d54f`): its run was being watched when this handoff was written. The next run checks it first (`gh api repos/Currie32/science-atlas/actions/runs?per_page=3`).
- Body package `body.a4625b5472`: data 289 KB (cap 400 KB), skin 30,208 triangles (cap 34,000).
- Final `check:explorer` on `20cc92d`: all 6 steps pass. vitest 57 files, 976 tests; eslint 0; build pass (BodyExplorer chunk gzip 571.78 kB).

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in the same push as this handoff.

## Rules
As in CLAUDE.md and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5). The ones that matter most here:
- Never push unchecked work to `main`: a push deploys.
- One body step at a time (one skin mesh).
- Review the shots yourself and send a step back while it looks wrong.
- Owner decisions go into `tracker.json` `questions`; never guess them.

## Next steps
1. Take the lock. Check the Action run for `0a7d54f` (6s15) is green; if it failed, read its log and fix that first.
2. Queue now: `p6-real` (the realism loop), then `p6-e` (chest organs), then `remove-disease`. No body step is planned. Do a **whole-body review 3** (as review 2: every view of `shoot-body.mjs`, see-through, from `main`), log it at the top of the realism loop's Review log, and turn the worst faults into steps 6s16 and on. Candidates already known:
   - the sides of the hip a little boxy from behind, the buttocks soft in form (after 6s15);
   - mesh facets on the back of the hand and a flat thenar ball (after 6s14); the facets come from the skin simplifier (error 0.043 cm), not the field: a skin step (`levels/body/skin.js`) with care for the triangle cap;
   - faint facets on the heel's back (after 6s13, probably the 0.25 cm grid), toe bases a little pegged;
   - from review 2: the deltoid front a proud knob, the rectus pads stacked in profile, the thigh gap a narrow slit; the 0.1 to 0.18 cm field step under the chin (6s10's scan).
3. Each step: plan (`plans/whole-body/6s16-*.md`, the form of `6s15-hip-band.md`, with "Numbers checked"), a worker in its own worktree, the coordinator's own review of the shots, merge, `check:explorer`, push, Action run, tracker, faults into `realism-loop.md`.

## Loose ends
- **The 47-hour gap** in scheduled runs (above): not traced.
- **Running heavy work in parallel slows the vitest run**: with a worker scanning in its worktree, the full check's body tests timed out. The two slow tests now have 60 s timeouts. If others time out under load, give them the same, never a skip.
- **Baseline compare**: no baseline store exists on the cloud machine, so workers use the plan's own before/after shots (CHECKS.md section 8). Before shots are taken in the worktree before its first bake, while main's package is still linked.
- Older loose ends of 15d still stand: the Chrome-as-root/`TMPDIR` note, stopping vite by its own PID, the field step under the chin, the flipped-triangle specks (not recounted), head 1.27 cm wider than ANSUR, CSF 2 mm a model figure.

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read handoffs/HANDOFF-scheduled-coordinator-2026-12-17.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run (6s15) is green. Then do whole-body review 3 from main, log it in the realism loop, plan the worst fault as 6s16 (the same form as plans/whole-body/6s15-hip-band.md) and run it with an explorer-step worker in its own worktree. Review its shots yourself and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end. If anything in the handoff no longer matches the repo, trust the repo and say what differs.
```
