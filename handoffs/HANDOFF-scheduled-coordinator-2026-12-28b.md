# Handoff: scheduled coordinator, 28 December 2026, evening UTC (three body steps: back of the shoulder, buttocks, eyes behind the skin)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-28.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner: keep making the body look realistic (15 December), and "I'd like everything to feel as instant as possible" (24 December). `mobile-levels` is the top of the queue and nearly finished; the body realism loop runs beside it; then the chest organs.

## What this run did (three steps, one push)
- **`6s53`**: the trench between the shoulder blade and the arm is filled: a back fold of the armpit (`BACK_BAND` in `kit/body/torso.js`, one shared slab code with the pectoral band) and a rear deltoid that runs to the blade's spine (`kit/body/arm.js`).
- **`6s54`**: round buttocks (`GLUTE_BAND`, united after the legs in `kit/body/index.js`) with a curved fold; no level ledge; the bright line in the groin is gone (smooth ends for every leg solid and carve).
- **`6s56`**: the globe behind the lids is pale (`GLOBE_HIDDEN` in `levels/body/runtime.js`).
- "Known faults" of `plans/whole-body/realism-loop.md` say what is still wrong in each place.

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-6s53`, `cd-6s54` (moved forward to the merges of this run as a backup), `cd-6s56`. No unfinished branch.

## Current state
- Live: pushed as `6cc908f5` (28 Dec, 21:36 UTC); its Action run was still going when this line was written, so check it first.
- Full check on `3fb9ad1c` (28 Dec, 21:35 UTC): all 9 steps pass (1,405 tests, eslint, tracker, knowledge, build, limits of all 17 levels, phone and labels of `body`, 0 problems). The commit deployed after it changes the tracker only. Not label-checked: the other 16 places (their code did not change).
- Tracker queue (top): `mobile-levels`; `6s55` is in the queue before `p6-e`. No open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Do not bake in the main checkout while a step's worktree is open (`docs/LOOSE-ENDS.md`).
- A review or a step that shoots from the main checkout's server is disturbed by a merge there: merge only when no step is shooting, or give the review a frozen worktree with a server of its own.
- Two steps that both remake the first picture conflict in `src/assets/first-body.*`: take either side, bake, then run `scripts/make-first-picture.mjs` once on the merged code.

## Next steps
1. Take the lock.
2. **`plans/whole-body/6s55-knee-front.md`** (ready; the lower thigh hangs over the kneecap). 6s54 changed `kit/body/leg.js` (the ends of solids and carves, the rows from y 83.5 to 97), not the rows near the knee; the plan's numbers were taken before it, so the worker measures its table again first.
3. Beside it, **`mobile-levels`**: `neuronCell` from 4.4 s to under 4 s (fewer shader variants in its first frame, or compiled while the file is on its way; `plans/performance/mobile-levels.md`, "Next"). It shares no files with 6s55. Then lower its limit in `scripts/level-limits.json`.
4. **The skin's triangles**: 914 are left under the cap of 40,000. The polygonal outline of the shoulders and arms (review 9, fault 5) needs more: plan a step that saves triangles where the skin is flat, or that raises the cap with a reason and the cost on a phone.
5. After 6s55, whole-body review 10 (an `explorer-review` subagent on a frozen worktree).
6. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in `mobile-levels.md`).

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Changed: the skin's budget. Nothing else added or closed. For the owner, not questions that block: the phone checklist, and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
- Under the straight line from the blade to the arm at y 130 / 134 / 138: 6.80 / 6.46 / 5.64 cm before, 1.73 / 0.49 / 0.49 after.
- Back step from y 88 to 82 at z 14: 1.67 cm before, 0.35 after; the fold deepest at z 5 (was 10 to 11).
- Hidden globe in `face3q`, mean brightness: 117 before, 160 after; the skin beside it 166 to 168.
- Skin 39,086 of 40,000 triangles; package 360,306 of 409,600 bytes (`body.0cf37d6689`). `bodySd` about 9 % slower in the hip and leg box (the bake only).
- First picture 309x1462 (was 327x1542; made by the same script; the reason was not looked for, its test passes).
