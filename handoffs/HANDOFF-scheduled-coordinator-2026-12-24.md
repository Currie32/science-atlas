# Handoff: scheduled coordinator, 24 December 2026, morning run (review 8, 6s49, 6s50, 6s51)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-23b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means), grounded in real data at every level, with the skin see-through, before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The coordinator decides realism from the data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at 24 Dec 08:03 UTC (`14164ad`). Each step was merged after one round; the coordinator looked at the before/after grids of each and at the merged body (default view, front, three quarters, chest).

1. **Whole-body review 8** (`realism-loop.md`, "Review log"): eight ranked faults; review 7 is in the archive.
2. **6s49, the chest runs into the arm** (`plans/whole-body/6s49-chest-to-arm.md`, "Result"): the groove between chest and arm (up to 5.2 cm deep) is gone, the armpit has a front fold, the nipples are 11.8 cm from the midline (`beer-2001`).
3. **6s50, the skin's own colours** (`plans/whole-body/6s50-skin-colours.md`, "Result"): areolae and nails at measured sizes (`beer-2001`, `li-2025`), redder joints, pinker palms, paler inner arms. The coordinator softened the elbow and knee tint, and rewrote the test of the areola's place so that it measures the nipple's bump itself (limit 0.15 cm, was 0.3).
4. **6s51, knuckles and nails** (`plans/whole-body/6s51-knuckles-nails.md`, "Result"): separate knuckles with valleys, no ledge, nail plates at measured size.

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees.
- Branches kept on origin: `cd-6s49` (`f6557f2`), `cd-6s50` (`3cd61c1`), `cd-6s51` (`1e8ff49`), plus the older ones.
- Shots (git-ignored, lost if the machine is reclaimed) under `.claude/worktrees/checks/shots/`: `r9/` (review 8, all views, both looks), `6s49/`, `6s50/`, `6s51/`, `merged24/`.
- Measuring scripts (git-ignored) under `.claude/worktrees/checks/research/r9/`: `front.mjs` (the front surface by height and side distance), `hand.mjs` (the back of the hand), `nip2.mjs`.
- Log of the full check: `.claude/worktrees/checks/logs/check-24dec.log`.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body` ran on the code of `723ef2c` on 24 Dec, finished by 10:22 UTC: all 7 steps passed. Labels of other places were not run: their packages did not change.

| Check | Result |
|---|---|
| vitest | 61 files, 1096 tests passed |
| eslint | 0 problems |
| build | BodyExplorer chunk gzip 595.22 kB (was 593.60) |
| labels, body | 2 views, 0 problems |
| bake, tracker, knowledge | pass |

- `main` was pushed once with code, at `5428ceb` (p6-s49, p6-s50 and p6-s51 live). Deploy: Action run 51564845853 green (build, deploy, live check of every place), checked by the coordinator.
- Tracker queue (top): `ctx-1` to `ctx-4`, `first-load`, `mobile-levels` (added after the run, on the owner's word), then the older items with `p6-real`, `p6-e`, `remove-disease`. No open questions.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push and one deploy per run, and at most three steps a run.
- One step at a time in `kit/body.js` (one skin mesh); a step in the skin's shader or the brain can run beside it.
- `TMPDIR` for the shoot scripts must be the absolute path of `.claude/worktrees/checks/chrome-tmp`, with no `..` in it.
- The Stop hook asks to push `main` while merges are still unchecked: do not, the full check comes first.
- After a merge of two branches that both add a source, look for a repeated key in `sources.json`: git merges it without a conflict.

## Next steps
1. Take the lock. Check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **First, use less context** (owner, 24 Dec, in the chat: "Do them before the two speed items"; `docs/DECISIONS.md`). The plans are ready in `frontend/src/lib/explorer/plans/context/`: `ctx-1` (split the body's code), `ctx-2` (short guides) and `ctx-3` (quieter tools) share almost no files and can run side by side as one run's three steps; both `ctx-2` and `ctx-3` touch `docs/CHECKS.md` or its neighbours, so merge one at a time. The coordinator writes `ctx-4` (the review helper) itself.
3. **Then speed** (owner, the same chat): "just add it to the plan at the top"; `docs/DECISIONS.md`). Start with `frontend/src/lib/explorer/plans/performance/first-load.md`, step 1 (`perf-1`: a committed measuring script and the cause of the 14 s block), then its next steps, then `plans/performance/mobile-levels.md`. Write the small step plan first, as usual.
4. After those (or beside them, when no file is shared): No new review is needed: turn the next faults of review 8 into step plans (`realism-loop.md`, "Review log", 4 to 8). In order:
   - **4, the glow at the brain** washes its folds out from the default distance. It is the marker of the child place, not the brain's material: find where the engine draws it before planning, because other levels use it too. No skin mesh, so it can run beside a body step.
   - **5, the legs** are near-straight columns from the front. The circumferences are the survey's: the step is about where the width sits (thigh, knee, calf, ankle), measured first.
   - **6, the eyes** in the see-through look (dark balls behind the lids, an even tube round the opening).
   - Then 8 (the level fold under the buttocks, the navel, the elbow's point) and the toenails, which sit too far back on the toes.
5. Read the skin's budget before any step that adds detail (below).
6. After about three more steps, review 9. It should open the belly, calf, thigh, forearm, upper arm and neck grids, which review 8 made without opening.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run:
- Added: repeated keys in `sources.json`; the skin shader's frame time, not measured on a phone; references fetched side by side; blank shots after two retakes; the start hook's wrong "newest handoff".
- Updated: the triangle and package budget; the time limit of `kit/body.test.js` (60 s for the whole file); the fingers' facets; the solid look's dark face patches (the cause is the light).
- Closed: the line about `HIDEBRAIN`'s glow in `realism-loop.md` (it is no longer there).
- **For the owner, not urgent:** the `Co-Authored-By` wording in `.claude/agents/explorer-step.md` (`docs/LOOSE-ENDS.md`, Process).

## Measurements / reference numbers
- Front surface x at y 136: z 12 -10.4, z 15 -8.7, z 18 -7.3, z 21 -6.6. Under the line from chest to arm at y 134 to 138: 0.45 to 0.69 cm (limit 1.2).
- Tape: chest 105.19 (survey 105.9), waist 95.19. Side outline depth at the nipples 26.98 (limit 27.0).
- Knuckles over the valleys beside them 0.27 to 0.43 cm. Nails, length by width: index 1.22 by 1.00, middle 1.18 by 1.03, ring 1.16 by 0.96.
- Skin 39,388 triangles (cap 40,000). Package `body.2d38f9cc58`: 399,805 of 409,600 bytes. Skin shader: 154 vec4 uniforms (phones guarantee 224).
