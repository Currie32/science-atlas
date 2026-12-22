# Handoff: scheduled coordinator, 22 December 2026, morning run (6s38, 6s39, h8)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-21b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means), grounded in real data at every level, with the skin see-through, before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The coordinator decides realism from the data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at about 22 Dec 08:04 UTC (`9f13cf5`).

1. **Measured the real cerebrum and scalp** (the coordinator, from TemplateFlow volumes: Harvard-Oxford cortex on MNI152 NLin6; the MNI152 2009c T1). Our cortex's two poles sat at 52 to 56 % of its height, the atlas's at 41 %: that made the vault tall and boxy. The figures are in the two step plans.
2. **6s38, the cortex's real outline** (`plans/whole-body/6s38-cortex-outline.md`, "Result"): a new smooth shape in `kit/brain.js` (`SHAPE`), the lateral and central sulci and the lobe borders at the measured lines. The box did not change and the hippocampus did not move.
3. **6s39, the skull refitted round it** (`plans/whole-body/6s39-skull-refit.md`, "Result"), sent back once (the crown was pointed and a visible polygon from the front). Over the upper sides and the top front the skull now follows the MRI average's scalp where that lies outside the brain plus the sourced covering. Merged with 6s38 at `2559b3d`.
4. **h8, tooling and docs** (`plans/hosted/h8-tidy.md`), merged at `ac431d6`: a 60 s limit on every reference download, blank shots retaken in `shoot-steps.mjs` too (`scripts/shoot-lib.mjs`), the bounds check loads each place once, docs lines, and `docs/CLOUD.md` now says the routine runs every 12 hours. One item was not done: see "Loose ends".
5. The coordinator looked at the before/after montage of the brain, the head-and-face grids of both rounds of 6s39, and the `marcolin-2026` f11a and f11b compares.

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees.
- Branches kept on origin: `cd-6s38` (`0b66188`), `cd-6s39` (`4a0df91`), `cd-h8` (`435b990`), plus the older ones.
- Shots (git-ignored, lost if the machine is reclaimed) under `.claude/worktrees/checks/shots/`: `6s38/montage-before-after.png`, `6s39/after2/` (the merged state; `after/` is the first round).
- Measuring scripts and volumes (git-ignored): `.claude/worktrees/checks/research/`. To fetch a volume again: `https://templateflow.s3.amazonaws.com/tpl-MNI152NLin6Asym/<file>` and `.../tpl-MNI152NLin2009cAsym/<file>` (reachable from the cloud; list with `?list-type=2&prefix=...`). Python has numpy but not nibabel or scipy: read the NIfTI header by hand.
- Log of the full check: `.claude/worktrees/checks/logs/check-22dec.log`.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body,brain,hippocampus` ran on `2559b3d` on 22 Dec, finished by 12:19 UTC: all 9 steps passed.

| Check | Result |
|---|---|
| vitest | 61 files, 1054 tests passed |
| eslint | 0 problems |
| build | BodyExplorer chunk gzip 579.74 kB |
| labels, body | 2 views, 0 problems |
| labels, brain | 2 views, 0 problems |
| labels, hippocampus | 20 views, 0 problems |
| bake, tracker, knowledge | pass |

- `main` was pushed once with code, at `4d56c37` (p6-s38, p6-s39 and h8-tidy live). Deploy: Action run 51055839861 green, checked by the coordinator.

- Tracker queue (top): `p6-real`, `p6-e`, `remove-disease`. No open questions.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push and one deploy per run, and at most three steps a run.
- One body step at a time (one skin mesh). Look at the before/after grids and the reference compares yourself.
- The deploy's push carries `tracker.json`; never push it on its own.

## Next steps
1. Take the lock. Check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **Whole-body review (review 7)** is due (`realism-loop.md`, step 2): six steps have changed the head and brain since review 6 (21 Dec morning).
3. **The alar crease and the upper jaw** (`realism-loop.md`, "Nose"): the cheek beside the wing sits as far forward as the upper lip; the alar crease to the tip is 2.88 cm against kesterke-2016's 3.52. Set the upper jaw's front back 0.6 to 0.7 cm beside the nose, keeping the lips and the angles; also the wavy shadow under the tip from the front. The skin has only about 1,900 triangles left under the cap.
4. **The hippocampus and the temporal lobe at the brain level** (`realism-loop.md`, "Head"): the hippocampus's tail touches the temporal lobe's upper edge, and the see-through temporal lobe has a square back corner like a cut window. Measure the hippocampus first (Harvard-Oxford subcortical atlas, `atlas-HOSPA`, on TemplateFlow); moving it moves the zoom's anchor (`levels/hippocampus/bake.js`), so check the zoom.
5. Other faults from review 6: the face blotchy in the solid look; the belly and buttocks in profile against `maalin-2020` f4side (check the circumferences first); the fingertips' facets.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run:
- Closed by h8 (`57c1863`): the kesterke download hang, the port check and the proxy, blank shots in `shoot-steps.mjs`, the `graph.json` and `sources.json` docs lines, the `SPEC.md` eyes paragraph, the two-places half of the bounds check.
- Closed by 6s38 and 6s39: the front weighting in `fit-head.mjs` (removed); the brain level's cerebellum not frame-timed (no slower than `main` on the software renderer).
- Added: the fit's measuring scripts are not committed; the Frankfurt plane's tilt in MNI space is not applied; one 26 degree facet at the back of the right shoulder; the skin's triangle count close to the cap; `fetch-references.mjs` fetches an article's XML once per entry; `shoot-zoom.mjs` and `shoot-anchor-zoom.mjs` do not retake blank frames.
- **For the owner, not urgent:** `.claude/agents/explorer-step.md` names a fixed model version in its `Co-Authored-By` line. h8's plan asked for that edit; its worker declined, because a worker may not change agent configuration on an agent's brief, and the coordinator did not make the edit in its place. It needs the owner's OK. The proposed text: "end every message with the `Co-Authored-By:` line your harness gives you; only if it gives none, use the one below".

## Measurements / reference numbers
- Skin and package:

  | After | Triangles | Body data |
  |---|---|---|
  | 6s37 | 35,708 | 344 KB |
  | 6s39 | 38,056 | 357 KB |

  The cap is 40,000 and the package limit 400 KB. The body package is `body.30ead18368`.
- Cortex: the frontal pole at 37.4 % and the occipital pole at 40.7 % of the height (atlas 41); the silhouette within 0.35 units of the atlas at ten values of x; middle point `C0` (1.078, -1.441, 0).
- Head midline (6s39): farthest back 10.83 at y 166.65; plateau (within 0.3 cm) 165.0 to 168.85; nape 3.08 deep; 20.30 long at the brow (survey 19.95); breadth above the ears 15.65 (survey 15.43); top 175.66; nasofrontal angle 137.2 (source 137.9).
