# Handoff: scheduled coordinator, 22 December 2026, evening run (review 7; 6s40, 6s41, 6s42)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-22.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means), grounded in real data at every level, with the skin see-through, before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The coordinator decides realism from the data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at about 22 Dec 20:03 UTC (`ab65806`).

1. **Whole-body review 7** (`realism-loop.md`, "Review log"). The whole body, the head and face and the brain level were judged closely. The region grids of the other regions were made but not opened.
2. **6s40, the real hippocampus** (`plans/whole-body/6s40-real-hippocampus.md`, "Result"), merged at `9bca57f`: the brain had a red tube about 2.6 times too long behind a square window. It now has the hippocampus level's own organ at true size, where the subcortical atlas has it, and the see-through part of the temporal lobe fades softly.
3. **6s42, a real brainstem** (`plans/whole-body/6s42-brainstem.md`, "Result"), merged at `3a0e4b1`: midbrain, pons and medulla lofted through the atlas's sizes.
4. **6s41, the upper jaw behind the nose** (`plans/whole-body/6s41-upper-jaw.md`, "Result"), sent back once (torn nostril rims), merged at `a6d5c5f`: the cheeks beside the nose set back to the measured distance, the blotches gone.
5. The coordinator looked at the before/after montages of all three steps, the `marcolin-2026` f11a and f11b compares, and the merged head in profile.

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees.
- Branches kept on origin: `cd-6s40` (`c75265c`), `cd-6s41` (`5e1ce67`), `cd-6s42` (`d226af6`), plus the older ones.
- Shots (git-ignored, lost if the machine is reclaimed) under `.claude/worktrees/checks/shots/`: `r8/` (review 7), `6s40/`, `6s41/`, `6s42/`.
- Measuring scripts (git-ignored): `.claude/worktrees/checks/research/`. Volumes: `https://templateflow.s3.amazonaws.com/tpl-MNI152NLin6Asym/<file>`, for example `tpl-MNI152NLin6Asym_res-01_atlas-HOSPA_desc-th25_dseg.nii.gz` (subcortical; labels in `tpl-MNI152NLin6Asym_atlas-HOSPA_dseg.tsv`).
- Log of the full check: `.claude/worktrees/checks/logs/check-22dec-b.log`.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body,brain,hippocampus` ran on `a6d5c5f` on 22 Dec, finished by 22:05 UTC: all 9 steps passed.

| Check | Result |
|---|---|
| vitest | 61 files, 1069 tests passed |
| eslint | 0 problems |
| build | BodyExplorer chunk gzip 586.23 kB (was 579.74: the brain now builds the organ in the browser) |
| labels, body and brain | 2 views each, 0 problems |
| labels, hippocampus | 20 views, 0 problems |
| bake, tracker, knowledge | pass |

- `main` was pushed once with code, at `864eb3d` (p6-s40, p6-s41 and p6-s42 live). Deploy: Action run 51182076756 green (build, deploy, live check of every place), checked by the coordinator.
- Tracker queue (top): `p6-real`, `p6-e`, `remove-disease`. The question `survey-host` is answered (yes) and still listed; the next push removes it.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push and one deploy per run, and at most three steps a run.
- One body-shape step at a time (one skin mesh); a brain step can run beside it.
- The Stop hook asks to push `main` while merges are still unchecked: do not, the full check comes first (`docs/LOOSE-ENDS.md`, Infra).

## Next steps
1. Take the lock. Check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **The chest** (the worst fault left; `realism-loop.md`, review 7, fault 2). It needs the survey's chest circumference (column `chestcircumference`) and the definitions of `chestbreadth` and `waistbreadth`. The owner said yes to reading the site (22 Dec, after this run; `docs/DECISIONS.md`), but it was still refused in that session: see if the domain is in the environment now: `curl -sI https://tools.openlab.psu.edu/publicData/ANSURII-TR15-007.pdf | head -3`. If it answers, read the figures, write `plans/whole-body/6s43-chest.md` and build it: the breadth test (`kit/body.test.js`, "chest breadth and depth ...") must be read by the survey's definition, and the 6s16 flank tests redone. If it is still refused, say so to the owner once and go on with step 3; do not ask the question again. Remove the question `survey-host` from `tracker.json` in this run's push (it is answered).
3. **The eyes too near the front of the face in profile** (review 7, fault 3): find a sourced depth first (the cornea or the outer eye corner behind the nasion, adult men), then one face step. It can also take the two ridges down the bridge and the columns from the wings to the lip.
4. **The brain's folds**: smooth noise, not real gyri, and the two sulcus lines look like dark wires (`realism-loop.md`, "The brain"). At the brain level this is now the most visible fault. Plan it from the main sulci's real courses.
5. The regions whose grids were not opened in review 7: look at them once at the next review.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run:
- Added: the body package is 401,031 of 409,600 bytes and the skin 39,050 of 40,000 triangles, so the next body step must save something first; the brain snapshot test's "never regenerate" header is out of date; the temporal lobe's see-through values travel as a separate array; the hippocampus and brainstem measuring scripts are not committed; the brainstem's surface details have no source (6s42).
- Changed: the chest and waist breadth entry (the chest is 96.2 cm round, the waist 97.4).
- Closed by 6s42: the unsourced line of the brainstem (6s37).
- **For the owner:** add `tools.openlab.psu.edu` to the environment's allowed domains (agreed; not seen working yet). Still open from the morning, not urgent: the `Co-Authored-By` wording in `.claude/agents/explorer-step.md` (`docs/LOOSE-ENDS.md`, Process).

## Measurements / reference numbers
- Trunk, on `main` before this run (the field cut level, a tape round the convex outline; this run did not change the trunk): y 129.1 (nipples) 96.2 cm, 122 94.5, 114 91.9, 105.65 (navel) 97.4, 100 97.0. Half widths 14.20, 15.37, 14.70, 16.34, 17.19.
- The hippocampus in the brain: origin (0.70, -2.48, 1.84) brain units, pitch 0.52, yaw -0.04, scale 0.09839 brain units per organ unit.
- Face (6s41): alar crease to tip 3.43 cm (3.52), tip from base 2.07 (2.11), bridge 4.91 (4.98), wings 3.60, mouth 5.30 (4.82), bizygomatic 14.80 (14.26), nasofrontal 137.2, nasolabial 104.5, labiomental 128.4 degrees.
- Packages: `body.f33e1fc294` (data 376 KB), `hippocampus.77f65721b0` (unchanged).
