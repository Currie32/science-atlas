# Handoff: coordinator, 24 December 2026, night (perf-1: why the site starts slowly)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-24b.md` (ctx-1 to ctx-4, the same day). All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Speed first (owner, 24 Dec: "The site takes a long time to load the first body level"; "Some levels are too slow and basically unusable on mobile"), then the body realism loop, then the chest organs. The coordinator decides realism from real data and never asks the owner about it (owner, 19 Dec).

## What was done
The owner asked in the chat to go on with the next step of the plan. The lock was taken at 24 Dec 21:02 UTC (`2aa52ab`).

1. **`perf-1`** (merged and live): `scripts/perf-load.mjs` times the first load (`docs/CHECKS.md`, section 11). The table, the cause, new targets and the new order of steps are in `plans/performance/first-load.md`.
   - The block before the body is asked for is the page's own top-level code: 63 % is `bodyFrame()`, called by `places/brain.js:89` for one point; about 31 % is the inside of a neuron (`places/neuronCell.js`, `neuron.js`), built whatever level is shown. Loading the script is under 1 %.
   - The coordinator timed the two parts itself in Node: `bodyFrame()` 1.3 s a call, `neuronCell.js` 1.4 s.
2. **Plans written and queued first**: `plans/performance/perf-2-brain-anchor.md` and `perf-3-neuron-lazy.md`.
3. **A question for the owner** (`tracker.json` `questions`, `start-at-body`; also asked in the chat): should the plain address open on the body? It opens on the brain. Not answered when this was written.

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees.
- Branch kept on origin: `cd-perf-1` (`5adfdb7`), plus the older ones.
- Measurements and profiles (git-ignored, lost if the machine is reclaimed): `.claude/worktrees/checks/perf-load/`.

## Current state
The full `check:explorer` ran on 24 Dec on the merged code (`30eeccf`): all 6 steps passed (vitest 72 files, 1112 tests; eslint 0; BodyExplorer chunk gzip 595.31 kB). The browser label checks were left out: no file of the page changed (they passed for body and brain earlier the same evening).

- `main` was pushed once with code, at `d30fccc`. Deploy: Action run still going when this was first committed; the line is updated when it ends.
- Tracker queue (top): `perf-2`, `perf-3`, `first-load`, `mobile-levels`, then the older items. One open question: `start-at-body`.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` at the end of this session's push.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- The Stop hook asks to push `main` while merges are still unchecked: do not, the full check comes first.
- Compare load times only between runs made together: the same block took 9.5 to 16 s in one day on this machine.

## Next steps
1. Take the lock; check that the last deploy run is green.
2. If the owner answered `start-at-body`: record it in `docs/DECISIONS.md`, remove the question, and if it is yes add the change to `perf-2` (`frontend/src/pages/BodyExplorer.jsx:122` and `engine.js:524`, and every test and check that opens the site with no `#level`).
3. **`perf-2`**, then **`perf-3`** (one after the other: both edit `first-load.md` and the counter test). `perf-2` is small. Between them they should take the phone setting's 18 to 20 s to about 8 s.
4. Beside them, one body step that shares no file: the legs (`kit/body/leg.js`), near-straight columns from the front; measure first (`plans/whole-body/realism-loop.md`, "Review log"). Not the glow at the brain: it changes the page's engine code.
5. Then `plans/performance/first-load.md` steps 3 and 4, then `mobile-levels.md`.

## Loose ends and open questions
Nothing changed in `docs/LOOSE-ENDS.md`: the fault that `perf-1` found (the brain level never stops drawing on a narrow screen, a battery drain on a phone) is in the plan of `perf-2`.

## Measurements / reference numbers
Phone setting, `#body`, middle of 3, software rendering: package asked for 12.5 and 14.0 s, can be turned 18.4 and 20.1 s; live site 15.4 and 21.2 s. Laptop: 3.5 and 7.0 s; live 3.1 and 6.5 s. The plain address (the brain), phone: first frame at 22 s. No real phone was measured.
