# Step mv-1c: the cords become part of the leaflet

29 December 2026. The third round of [mv-1](mv-1-valve.md), on the branch `cd-mv-1` (pushed, not merged; `git worktree add .claude/worktrees/cd-mv-1 cd-mv-1`, then as `scripts/new-step.sh` does for the links). Its plan of round two, `mv-1b-close-up.md`, is on that branch, with a "Built" section: read both. Bring `main` into the branch first (coordinator: `levels.json` conflicts are settled by a bake).

## Where it stands (the coordinator's look, 29 December)
Real enough to merge: the default view, from the atrium, the side, the back, the clefts, from the ventricle. All loose ends, stubs, pleats and blue slivers are gone. **Not real enough**, in views the camera reaches (nearest distance 3 mm):
1. **Strut arrival** (about 9 mm away): the fan is flat overlapping blades with straight facets lying on the leaflet, like cut paper.
2. **The fold at the commissure from below**: a lumpy rolled column with a dimple; straight thin rods cross it.
3. **Basal cords on the posterior leaflet**: they end like claws.
4. **Muscle tips**: cords stand in the caps like pegs; the muscle's grain is a smeared vertical streak.

## What to build
1. **No separate geometry on the leaflet.** From where a cord touches it, the cord is relief of the leaflet itself: `leafletPoint` plus a height field along each strand (rounded ridge, falling to nothing over 4 to 8 mm, forking and merging), in a mesh refined only round the arrivals, with the fine fibres in the normals and the colour. The free cord joins that ridge with a smooth union. Ribbons and webs of round two on the leaflet go.
2. **The commissure**: the two leaflets meet in a small fan-shaped tissue held by a commissural cord that spreads into it; a thin sheet, not a roll. Cords there curve and thin like the others.
3. **The caps**: the pale tendon rises gradually out of the muscle over several millimetres and draws out into the cords (one field with a wide smooth union); the grain follows the muscle's fibres and is broken up.
4. **Room in the package**: 982 KB of 1 MB is used. The free cords can be sent as lines and swept by the decoder (perf-16's `branch` codec, `levels/branchSweep.js`) before anything is added.

## Numbers checked
Branch `cd-mv-1` at `2312f45`: 218,202 triangles (limit 300,000), 981.6 KB, 9 draw calls, opens in 2.34 s on the phone setting. Widths: marginal 0.55, basal 0.82, strut 1.13 mm, all within `zuo-2016`. How much the relief mesh costs is not measured: try one strut arrival first and count.

## Acceptance
The eleven views of round two beside the new ones; all tests of mv-1 and mv-1b; under 300,000 triangles and 1 MB; the three close views and `tip` hold beside the dissection photos named in mv-1's report (figures of PMC10105398, PMC11933809, PMC4667175: look, never copy). **Build one strut arrival first and look at it** before the rest is rebuilt.

If it still fails close up, the choice is to end the camera's reach where the detail ends (`minDist`, `nav.bounds`) and say so in the text, as `docs/REALISM.md` allows, and add the close detail in mv-5.

## Rules
The brief rules.
