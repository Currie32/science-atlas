# Handoff: scheduled coordinator, 21 December 2026, evening run (6s36, h7, 6s37)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-21.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means), grounded in real data at every level, with the skin see-through, before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The coordinator decides realism from the data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at 21 Dec 20:03 UTC (`8905e7a`). Three steps, all merged, checked and pushed in one push (`702f1a8`), deployed green.

1. **Research for the brain step** (a Sonnet research agent, before any plan): where the cerebellum sits, measured from published atlas volumes in MNI space (Diedrichsen cerebellum atlas and Harvard-Oxford cortex on MNI152 NLin6, cross-checked on MNI152 2009c with aseg; TemplateFlow). Its back is 14 mm in front of the occipital pole, its bottom 69 mm under the pole and 15 mm under the temporal lobe; size 112 x 64 x 66 mm. No paper states the offset; the numbers were measured from the volumes. Record: `.claude/worktrees/checks/research/cerebellum-position.md` (git-ignored; the figures are copied into `plans/whole-body/6s37-cerebellum.md` and `kit/brain.js`).
2. **h7, tooling and docs** (`plans/hosted/h7-tidy.md`), merged at `281eb99`.
   - `compare-references.mjs --regions=` takes slugs (`head-and-face`) and lists the valid names on a miss.
   - `shoot-body.mjs`, `shoot-steps.mjs shoot` and `check-explorer-labels.mjs` stop with `nothing answers on <url>: start the dev server` when no server runs (`shoot-body` used to save Chrome's error page as a shot).
   - The explorer-step agent file says a new `shoot-body` view must be grouped in `viewRegions`; docs lines on vite's PID, the dev server's timeout, and measuring plan limits on the old code. Eight loose ends closed.
3. **6s36, the nose in profile** (`plans/whole-body/6s36-nose-profile.md`, "Result" at the end), merged at the merge after `92eac32`.
   - Built to `kesterke-2016` Additional file 1, Table S6 (3D norms, 222 young men), which the coordinator takes over `wen-2015` where they differ; the tip's horizontal part stays inside wen's interval.
   - The tip is 2.05 cm from its base (kesterke 2.11), the bridge stands 0.59 cm off the skin beside the inner eye corner (was 0.08), the columella shows, the wings 3.52 cm. A new face tier over the nose; skin 35,824 triangles.
   - Not met: the alar crease to the tip, 2.88 against 3.52 (the cheek and upper jaw beside the wing sit too far forward).
4. **6s37, the cerebellum** (`plans/whole-body/6s37-cerebellum.md`, "Result" at the end), sent back once and then merged (merge before `70c82b4`).
   - The cerebellum is 9.95 x 5.77 x 4.49 cm, two hemispheres and the vermis, transverse folia; its back 1.38 cm in front of the occipital pole, its bottom 1.22 cm under the temporal lobe. Sent back because the folia were a radial fan from the side (a cut's pattern); now stacked arcs.
   - The brainstem's lower points moved forward (no source). Five sources added: `diedrichsen-2009`, `desikan-2006`, `fonov-2011`, `fischl-2002`, `ciric-2022`.
   - The skull was refitted (`fit-head.mjs` weighs the front 5 times); `OCC_FILL` replaces 6s35's `OCC_BUN`. The back of the head turns in under the occiput: the plateau within 0.3 cm of the farthest-back point is 165.2 to 170.4 (was 163.1 to 170.7); the head is 0.15 cm longer at the brow (20.35).
5. The coordinator looked at the before/after grids and the reference compares of 6s36 and 6s37 and at montages of the brain shots (`/tmp/claude-0/.../scratchpad/brain-ba.png`, `brain-after2.png`; session scratchpad, lost with the machine).

## Where things are
- The repo root is `/home/user/science-atlas`, on branch `main`. There are no worktrees.
- Branches kept on origin: `cd-h7` (`85f2deb`), `cd-6s36` (`a34e008`), `cd-6s37` (`2ebcbdc`), plus the older ones.
- Shots (git-ignored, lost if the machine is reclaimed) under `.claude/worktrees/checks/shots/`: `6s36/` (before, after, heat, `after/grid`, `after/ref`), `6s37/` (before, after with `brain-*.png`, `grid`, `ref`, heat).
- Log of the full check: `.claude/worktrees/checks/logs/check-21dec-eve.log`. Skin scan of 6s37: `.claude/worktrees/checks/scan/6s37/scan.md`.
- The body package is `body.a8e9ea8d1d` (about 344 KB of data); the skin is 35,708 triangles.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body,brain,hippocampus` ran on `d231da2` from 23:06 to 23:31 UTC: all 9 steps passed.

| Check | Result |
|---|---|
| vitest | 60 files, 1038 tests passed |
| eslint | 0 problems |
| build | BodyExplorer chunk gzip 579.07 kB |
| labels, body | 2 views, 0 problems |
| labels, brain | 2 views, 0 problems |
| labels, hippocampus | 20 views, 0 problems |
| bake, tracker, knowledge | pass |

- `main` was pushed once, at `702f1a8` (p6-s36, h7-tidy and p6-s37 live). Deploy: Action run 50925879310 green (build, deploy, live check of every place), checked by the coordinator.
- Tracker queue (top): `p6-real`, `p6-e`, `remove-disease`. No open questions.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push and one deploy per run, and at most three steps a run.
- One body step at a time (one skin mesh). Look at the before/after grids, the reference compares and the heat shots yourself.
- The Stop hook asks to push `main` while merges are unchecked; ignore it until the full check passes (a loose end).
- What worked this run: a research agent first for a figure no paper states (atlas volumes measured in MNI space, sources Crossref-checked), then the step plan with the numbers in it.

## Next steps
1. Take the lock. Check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **A cortex step for the vault** (`realism-loop.md`, Known faults, "Back of the head"). Our occipital pole sits high (52 % of the brain's height above its lowest point; MNI 41 %), and the cerebrum's outline is boxy (flat top, a corner over the back). Measure the cerebrum's midline and lateral outline from the same atlas volumes (the research record says how: TemplateFlow, MNI152 NLin6, Harvard-Oxford cortex), scaled to our cerebrum, then reshape the cortex's smooth shape (`kit/brain.js`: `A0`, `B0`, `C0`, the hemisphere's outline) and refit the skull. This changes the brain level a lot (the lobes, the folds, the hippocampus anchor, labels, the brain snapshot, the zoom): plan it small, perhaps the occipital lobe's underside and the pole's height first. Never move the hippocampus's anchor without checking the zoom.
3. **The alar crease and the upper jaw** (`realism-loop.md`, "Nose"): the cheek beside the wing sits as far forward as the upper lip; the alar crease to the tip is 2.88 cm against kesterke-2016's 3.52. A face step: set the upper jaw's front back 0.6 to 0.7 cm beside the nose, keeping the lips and the angles; also the wavy shadow under the tip from the front.
4. A whole-body review (review 7) is due after these: no full review since 21 Dec morning, and three steps changed the head.
5. Other faults from review 6: the face blotchy in the solid look; the belly and buttocks in profile against `maalin-2020` f4side (check the circumferences first); the fingertips' facets.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run (h7's `85f2deb` and `d231da2`):
- Closed by h7: vite's PID, the dev server's 30-minute limit, `shoot-steps` "timeline", the label checker's "goTo", `--regions=` names, `viewRegions` for new views, plan limits measured on the old code, workers stopping their Chrome.
- Closed: 6s35's unwritten skin-scan baseline (6s36 wrote it again).
- Added: the brainstem's moved line (no source); the cerebellum test's allowance into the lobes' rim; `fit-head.mjs`'s 5-times front weighting; the brain level's cerebellum triangles (25,800 high) not frame-timed; `fetch-references.mjs` hanging on the `kesterke-2016` entries; `graph.json` needing `npm run knowledge` after a `sources.json` change; h7's port check ignoring `HTTPS_PROXY` for remote URLs.
- Also seen: the h7 agent noted the explorer-step agent file's `Co-Authored-By` line names Sonnet 5.5 while the harness named Sonnet 5.6 for that agent; not changed (it only affects step commits' attribution).
- No questions for the owner.

## Measurements / reference numbers
- Skin and package:

  | After | Triangles | Body data |
  |---|---|---|
  | 6s35 | 35,356 | 331 KB |
  | 6s36 | 35,824 | 342 KB |
  | 6s37 | 35,708 | 344 KB |

  The cap is 40,000 and the package limit 400 KB.
- Nose (6s36, after; kesterke-2016 in brackets): sn-prn 2.05 (2.11), n-prn 5.23 (4.98), n-sn 5.90 (5.67), alar crease to tip 2.88 (3.52), wings 3.52 (3.60); nasolabial 104.5 and nasofrontal 140.4 degrees (wen-2015 100.1 and 137.9; the tests allow 6).
- Cerebellum (6s37), brain units (1 unit = 1.2196 cm): x 1.07 to 5.90, y -6.40 to -2.70; `CEREBELLUM_AT` `[3.5, -4.4, 0]`; the occipital pole at x 7.00, y -0.29; the temporal lobe's lowest y -5.39; the vertex y 4.43.
- Head midline (6s37): farthest back 11.14 at y 168.15; nape 7.75 at y 155.85 (3.39 deep); length at the brow 20.35 (test figure; survey 19.95); dome 20.77; top 175.67.
