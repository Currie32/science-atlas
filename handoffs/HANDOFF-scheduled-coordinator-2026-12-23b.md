# Handoff: scheduled coordinator, 23 December 2026, evening run (6s46, 6s47, 6s48)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-23.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means), grounded in real data at every level, with the skin see-through, before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The coordinator decides realism from the data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at about 23 Dec 20:03 UTC (`7ac1c30`). All three steps were merged after one round each; the coordinator looked at the before/after montages of each and at the merged body (default view, front, face, side).

1. **6s46, the brain in the body** (`plans/whole-body/6s46-brain-in-body-folds.md`, "Result"): half of its triangles lay on the flat hidden medial face. They are on the outside now, with the brain level's own folds in the same places.
2. **6s47, the inner eye corner** (`plans/whole-body/6s47-inner-eye-corner.md`, "Result"): a tear lake, a caruncle and a semilunar fold, lids that close; the opening 2.79 cm (`kesterke-2016`: 2.86; was 2.26). New source `alfarhan-2025`. The coordinator added the caruncle to the text of the part "eyes".
3. **6s48, the chest in profile** (`plans/whole-body/6s48-chest-profile.md`, "Result"): one long curve and not a cone; girth 104.7 cm.

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees.
- Branches kept on origin: `cd-6s46` (`58abed5`), `cd-6s47` (`00e33d9`), `cd-6s48` (`06f36e8`), plus the older ones.
- Shots (git-ignored, lost if the machine is reclaimed) under `.claude/worktrees/checks/shots/`: `plan23/`, `6s46/`, `6s47/`, `6s48/`, `merged23b/`.
- Measuring scripts (git-ignored) under `.claude/worktrees/checks/research/low/`: `count.mjs` (the brain's triangles by face), `prof.mjs` (the trunk's outline from the side).
- Log of the full check: `.claude/worktrees/checks/logs/check-23dec-b.log`.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body,brain` ran on the code of `42b8439` on 23 Dec, finished by 23:22 UTC: all 8 steps passed. The hippocampus's labels were not run: its package did not change.

| Check | Result |
|---|---|
| vitest | 61 files, 1087 tests passed |
| eslint | 0 problems |
| build | BodyExplorer chunk gzip 593.60 kB (was 592.02) |
| labels, body and brain | 2 views each, 0 problems |
| bake, tracker, knowledge | pass |

- `main` was pushed once with code, at `74d6c25` (p6-s46, p6-s47 and p6-s48 live). Deploy: Action run 51462730069 green (build, deploy, live check of every place), checked by the coordinator.
- Tracker queue (top): `p6-real`, `p6-e`, `remove-disease`. No open questions.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push and one deploy per run, and at most three steps a run.
- One step at a time in `kit/body.js` (one skin mesh); a brain step can run beside it. After merging, bake; if two skin steps are joined, run `scan-skin.mjs --write-baseline` on the merged skin before the full check.
- `TMPDIR` for the shoot scripts must be the absolute path of `.claude/worktrees/checks/chrome-tmp`: with a `..` in it Chrome never answers (`docs/LOOSE-ENDS.md`, Infra).
- The Stop hook asks to push `main` while merges are still unchecked: do not, the full check comes first.

## Next steps
1. Take the lock. Check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **Whole-body review 8** is due (`realism-loop.md`, step 2): three steps have changed the brain, the eyes and the chest since review 7, and review 7 made the region grids of the hands, feet, legs and back without opening them. Move review 7 to the archive.
3. Turn its worst faults into steps. Candidates seen in this run: the pectorals two rounded pads from the front (`chest`); the light vertical and dark patches of the face in the solid look; the inner eye corner's tube-like rim (`eyeclose`); the glow that washes out the brain's folds in the side view.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run:
- Added: `TMPDIR` with a `..`; the cortex's box written twice (6s46); the thin skin over the globe (6s47); the chest's depth on its limit, two sources that disagree, and the shoulders' scan counts (6s48).
- Updated: the triangle and package budget.
- **For the owner, not urgent:** the `Co-Authored-By` wording in `.claude/agents/explorer-step.md` (`docs/LOOSE-ENDS.md`, Process).

## Measurements / reference numbers
- Trunk from the side (x of the front): y 138 -11.24, 134 -13.10, 129 -14.05; the outline's depth at the nipples 26.98 cm, the midline's 25.12. Tape: chest 104.7, waist 95.2.
- Eye: inner corner z 1.65, outer 4.37; the outer corner 1.57 cm behind the sellion; caruncle 4.6 by 3.1 mm.
- Brain, low detail, one hemisphere: 17,898 triangles (707 on the medial face), median outer edge 0.186 units; high 123,270, unchanged.
- Skin 39,112 triangles (cap 40,000). Packages: `body.17ec85d53d` (396,063 of 409,600 bytes); `hippocampus.77f65721b0` unchanged.
