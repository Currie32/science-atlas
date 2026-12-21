# Handoff: scheduled coordinator, 21 December 2026, morning run (6s32, 6s29, 6s35; review 6)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-20b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means), grounded in real data at every level, with the skin see-through, before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The coordinator decides realism from the data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at 21 Dec 08:03 UTC (commit `241a1a2`). Three steps, all merged, checked and pushed in one push (`41770b9`).

1. **6s32, the skin's budget** (`plans/whole-body/6s32-skin-budget.md`), merged at `ec98f28`.
   - The rest of the body (outside the tiers) is now simplified with the field's normals: `REST_NORMALS` 0.7, `ERROR` 0.043 to 0.12 in `levels/body/skin.js`.
   - The skin went from 38,940 to 32,684 triangles and the package from 355 to 317 KB. Facets over 14 degrees fell from 898 to 639. Edge slivers fell from 73 to 5, and flipped triangles from 11 to 2.
   - The budget is written in `docs/CHECKS.md` section 8d. The cap stays at 40,000.
   - The coordinator accepted a new allow-list entry, "back of the armpit" (a real concave fold).
   - The coordinator shot the ear and the back of the head itself (`.claude/worktrees/checks/shots/6s32/coord/`). The ear came out a little smoother. The crown's outline is very slightly polygonal close up.
2. **6s29, the fingers** (`plans/whole-body/6s29-fingers.md`, numbers rechecked this run), merged at `78f0257`.
   - The fingers now have staggered lengths: the middle is longest, the ring's tip is past the index's, and the little finger ends short of the ring's DIP joint.
   - There are soft MCP knuckle bumps, and the PIP and DIP joints are wider than the shafts. A new fingers tier in `LIMB_TIERS` has error 0.05.
   - The skin is 35,336 triangles and the package 331 KB. New tests are in `kit/body.test.js`.
   - The 6s14 cleft limit was raised from 0.8 to 0.9.
   - Fingertip facet counts rose in the scan (a loose end).
3. **Review 6** of the realism loop (shots in `.claude/worktrees/checks/shots/r7/`, region grids in `grid/`, reference compares in `ref/`), committed at `eccf496`. Review 5 was moved to the archive.
   - The worst fault is the head in profile against `marcolin-2026` f11a/c.
   - Next worst is the nose, small and flat in profile.
4. **6s35, the back of the head and the nape** (`plans/whole-body/6s35-head-profile.md`, written this run, its "Result" at the end), merged at `8291452`. Only part of it is done.
   - An unsourced occipital fill (`OCC_BUN` in `kit/body.js`) removes the 45-degree chamfer from the skull into the nape. Midline profile tests were added, and new views `napeback`, `napeback3q` and `occiput`.
   - **The flat vault, the corner over the back and the back plateau are set by the brain itself.** The cerebellum (`CEREBELLUM_AT` in `kit/brain.js`) sits straight under the occipital pole, and the brain's outline is boxy. The covered brain alone needs a head length of 20.37 cm, against the survey's 19.95.
   - Fixing these needs a brain-level step.
5. **Fix forward in the full check.** `scripts/references-lib.test.js` failed because 6s35's new views were not grouped in `src/knowledge/references/body-photos.json` `viewRegions`. Fixed at `c531056`. Then vitest, eslint, tracker and knowledge were run again and passed.

## Where things are
- The repo root is `/home/user/science-atlas`, on branch `main` (integration and deploy). There are no worktrees.
- Branches kept on origin: `cd-6s32` (`3c1de28`), `cd-6s29` (`33d2320`) and `cd-6s35` (`d60fa91`), plus the older ones.
- Shots are git-ignored and lost if the machine is reclaimed. They are all under `.claude/worktrees/checks/shots/`:
  - `6s32/` (agent's before/after and grids; `coord/` holds the coordinator's ear and head close-ups)
  - `6s29/` (before/after, grids, heat)
  - `r7/` (review 6)
  - `6s35/` (before/after, grids, heat, refs)
- Logs are in `.claude/worktrees/checks/logs/`:
  - `check-21dec.log`: the full check, with the one failure.
  - `check-21dec-b.log`: the rerun after the fix.
- The body package is `body.13d7b9b10b` (331 KB). The skin is 35,356 triangles in 6s35's scan.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body,brain,hippocampus` ran on `8291452` from 10:08 to 10:34 UTC:

| Check | Result |
|---|---|
| bake | ok |
| vitest | 1 failed of 1029 (the `viewRegions` test) |
| eslint | 0 |
| tracker | ok |
| knowledge | ok |
| build | BodyExplorer chunk gzip 575.37 kB |
| labels, body | 0 problems |
| labels, brain | 0 problems |
| labels, hippocampus | 20 views, 0 problems |

After the fix (`c531056`), the rerun with `--skip=bake,build` gave vitest 60 files and 1029 tests passed, eslint 0, tracker ok and knowledge ok.

- `main` was pushed once, at `41770b9` (p6-s32, p6-s29 and p6-s35 live). The deploy result is the last line of this section.
- Tracker queue (top): `p6-real`, `p6-e`, `remove-disease`. There are no open questions.
- Deploy of `41770b9`: Action run 50782430797 green (build, deploy, live check of every place), checked by the coordinator.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push and one deploy per run, and at most three steps a run.
- One body step at a time (there is one skin mesh). Look at the before/after grids, the reference compares and the heat shots yourself.
- Body steps run the skin scan and update its baseline. Never ask the owner about realism.
- New this run:
  - The skin's budget is `docs/CHECKS.md` 8d: about 4,640 triangles of room under the 40,000 cap.
  - A step that adds a `shoot-body.mjs` view must also add it to `body-photos.json` `viewRegions`. This is a loose end until the agent brief says so.
  - The region names passed to `compare-references.mjs --regions=` have spaces (`"head and face"`).

## Next steps
1. Take the lock. Check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **Plan a brain-level step for the vault**: the cerebellum's place under the occipital lobe and the occipital lobe's underside, and then `scripts/fit-head.mjs` again.
   - Find a sourced figure first: how far in front of the occipital pole the cerebellum's back lies, from MRI morphometry. Check it on Crossref and add it to `sources.json`. Never invent one.
   - The step touches `kit/brain.js`, so it changes the brain level too. Check both levels: zoom continuity, the brain snapshot, the hippocampus anchor, and labels at brain and hippocampus.
   - Read 6s35's report numbers in its plan's "Result" and in `realism-loop.md`, Known faults, "Back of the head".
3. **The nose in profile** (review 6, fault 2, against `marcolin-2026` f11a/c) as a face step. It may go before step 2 if step 2's source takes long to find.
4. Other faults from review 6: the face blotchy in the solid look; the belly and buttocks in profile against `maalin-2020` f4side (check the circumferences first); the fingertips' facets.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run (`afd2099` and this commit):
- Changed: the flipped-triangle entry now says that 6s32 cut them to 2 to 5 flipped and 5 to 12 edge folds; it is not closed.
- Added:
  - the armpit allow-list entry (6s32);
  - the rest of the body is simplified at 1.2 mm, with the crown outline a little polygonal (6s32);
  - the 6s29 cleft limit and the fingertip facet counts;
  - 6s35 did not rewrite the scan baseline;
  - `--regions=` names with spaces;
  - new views need `viewRegions` (the full-check failure).
- No questions for the owner.

## Measurements / reference numbers
- Skin:

  | After | Triangles | Package |
  |---|---|---|
  | 6s32 | 32,684 | 317 KB |
  | 6s29 | 35,336 | 331 KB |
  | 6s35 | 35,356 (scan) | 331 KB |

  The cap is 40,000 and the package limit 400 KB.
- Triangles per cm2 (CHECKS.md 8d):

  | Region | Triangles per cm2 |
  |---|---|
  | rest | 0.4 to 1.7 |
  | back of hand | 8.3 |
  | toes | 11.7 |
  | cheeks | 4.5 |
  | features | 12.1 |
  | lips | 24.8 |
  | fingers since 6s29 | about 11 |

- Fingertips along the hand's axis (6s29): middle 19.30, ring 18.30, index 18.15, little 15.15. The ring's DIP joint is at 16.57.
- Head midline (6s35):
  - Farthest back x 10.85 at y 168 to 169.
  - The nape's deepest point is 3.1 cm in, at y 156.
  - Vault convex turn 12.6 degrees per cm at the back-top corner.
  - Length at the brow 20.20 (survey 19.95; the covered brain needs 20.37).
  - Top 175.65 (stature 175.62).
- Frame time (6s32, headless software rendering, not a phone): busyMs 92.6 to 84.6, triangles drawn 131,020 to 118,508.
