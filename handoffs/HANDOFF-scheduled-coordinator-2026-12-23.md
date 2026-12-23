# Handoff: scheduled coordinator, 23 December 2026, morning run (6s43, 6s44, 6s45)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-22b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means), grounded in real data at every level, with the skin see-through, before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The coordinator decides realism from the data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at about 23 Dec 08:03 UTC (`81be94f`).

1. **Found the survey's chest circumference without the survey's site** (still refused by the network settings): `hsiao-2023`, Table 7, quotes the same 4082 men: chest 105.9 cm, waist 94.1. Ours were 96.4 and 97.5.
2. **6s43, the chest** (`plans/whole-body/6s43-chest.md`, "Result"): chest 104.8 cm, waist 95.2, real armpits, the pear shape gone. Sent back once (a step round the upper arms).
3. **6s44, the brain's real sulci** (`plans/whole-body/6s44-sulci.md`, "Result"): the main sulci along the courses the coordinator measured from the Destrieux atlas, winding gyri between them, the black wires gone.
4. **6s45, the outer eye corners** (`plans/whole-body/6s45-eye-corners.md`, "Result"): set back round the globe from a sourced depth (`jayaratne-2014`), closed cleanly, one ridge down the nose.
5. The coordinator looked at the before/after montages of all three steps and at the merged body (default view, front, head from two sides).

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees.
- Branches kept on origin: `cd-6s43` (`5d02458`), `cd-6s44` (`11d5f83`), `cd-6s45` (`b022394`), plus the older ones.
- Shots (git-ignored, lost if the machine is reclaimed) under `.claude/worktrees/checks/shots/`: `6s43/`, `6s44/`, `6s45/`, `merged/`.
- Measuring scripts (git-ignored) under `.claude/worktrees/checks/research/`: `chest.mjs` (a tape round the trunk), `armstep.mjs` (the arm's outline), `fsavg/` (the sulci). The sulci's table is in the 6s44 plan.
- Log of the full check: `.claude/worktrees/checks/logs/check-23dec.log`.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body,brain,hippocampus` ran on the code of `2173b7e` on 23 Dec, finished by 12:07 UTC: all 9 steps passed.

| Check | Result |
|---|---|
| vitest | 61 files, 1078 tests passed |
| eslint | 0 problems |
| build | BodyExplorer chunk gzip 592.02 kB (was 586.23) |
| labels, body and brain | 2 views each, 0 problems |
| labels, hippocampus | 20 views, 0 problems |
| bake, tracker, knowledge | pass |

- `main` was pushed once with code, at `39c9eb8` (p6-s43, p6-s44 and p6-s45 live). Deploy: Action run 51328325842, deployed; its live check of every place was still running at 12:10 UTC (check it).
- Tracker queue (top): `p6-real`, `p6-e`, `remove-disease`. No open questions.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push and one deploy per run, and at most three steps a run.
- One body-shape step at a time (one skin mesh); a brain step can run beside it. If both touch the body package, expect conflicts in `levels.json` and `sources.json`: join the sources, take either `levels.json` and bake.
- After merging two skin steps, run `scan-skin.mjs --write-baseline` on the merged skin before the full check.
- The Stop hook asks to push `main` while merges are still unchecked: do not, the full check comes first (`docs/LOOSE-ENDS.md`, Infra).

## Next steps
1. Take the lock. Check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **The brain inside the body** (`realism-loop.md`, "The brain"): it has the main sulci only and is much smoother than the brain level's, so its look changes on zooming in, against the rule that a child level shows the same object. Give the low detail the secondary folds, within the package limit (391,938 of 409,600 bytes).
3. **The inner eye corner** ("Eyes and face colour"): jagged, with a small spike and a grey patch of globe, no caruncle. It is what a person sees first when close to the face.
4. **The pectoral in profile** ("Torso"): a pointed cone (`sideclose`).
5. **Whole-body review 8** is due after these. Open the region grids that review 7 made but did not open (hands, feet, legs, back).

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run:
- Closed: the chest breadth against the waist (6s43); the brain snapshot test's out-of-date header (6s44); the package and triangle budget entry replaced by today's figures.
- Added: the survey's breadth definitions still unread, and the built chest and waist near the edge of their tests; the sulci's measuring scripts not committed; the brain level builds in 1.1 to 1.3 s (was 0.7 to 0.9); slow body tests need a longer limit when another worker runs.
- **For the owner, not urgent:** the `Co-Authored-By` wording in `.claude/agents/explorer-step.md` (`docs/LOOSE-ENDS.md`, Process). The domain `tools.openlab.psu.edu` is still not in the environment's allowed domains; nothing waits for it now.

## Measurements / reference numbers
- Trunk (a tape round the trunk alone): y 129.11 (nipples) 104.8 cm, 125 99.8, 122 96.1, 118 94.4, 114 92.5, 105.65 (navel) 95.2. Half widths 16.76, 16.38, 16.20, 15.86, 15.41, 16.21. The armpit's top is at y 129.2.
- Face: the outer eye corner 1.42 cm behind the sellion (source about 1.6); the nose, lips and angles as after 6s41.
- Skin 39,078 triangles (cap 40,000). Packages: `body.43290a742a` (data 376,006 and manifest 15,932 bytes); `hippocampus.77f65721b0` unchanged.
- Brain, high detail: 123,270 triangles a hemisphere; low 13,908.
