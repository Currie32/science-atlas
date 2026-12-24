# Handoff: scheduled coordinator, 24 December 2026, evening run (ctx-1 to ctx-4: less context)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. The previous handoff is `handoffs/HANDOFF-scheduled-coordinator-2026-12-24.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December: first use less context (done in this run), then speed ("just add it to the plan at the top": the first body level opens fast, then every level works on a phone), then the body realism loop, then the chest organs. The coordinator decides realism from real data and never asks the owner about it (owner, 19 Dec).

## What this run did
The lock was taken at 24 Dec 20:04 UTC (`c4b371a`). Nothing on the site looks different: this run changed how we work.

1. **ctx-1, the body's code by region** (merge `f349997`): `kit/body.js` only re-exports; the code and its tests are in `kit/body/`, one file per region. The coordinator baked it again: `data.bin` and `manifest.json` are the same byte for byte as before, no code line differs, 112 tests kept. History comments are in `docs/BODY-HISTORY.md`.
2. **ctx-2, short guides** (merge `b78cec9`): `docs/RUN.md` holds the run rules, word for word; `docs/README.md` says what to read by kind of step; old versions are in `docs/archive/`; the rule-by-rule list is `reports/ctx-2.md`. The coordinator changed `CLAUDE.md`, the builder's agent file and the `handoff` skill to match.
3. **ctx-3, quiet tools** (merge `1ca4a4b`): `test:quiet`, `lint:quiet`, one-line bake and shoot scripts, `grid --small`, `grid ba --changed` (`docs/CHECKS.md`, "Short commands"). It also fixed `--detail=full`, which was dropped when a shoot script started again under the heavy lock.
4. **ctx-4, the review helper** (`bacd992`, written by the coordinator): `.claude/agents/explorer-review.md`, named in `CLAUDE.md`, `docs/RUN.md` and `plans/whole-body/realism-loop.md` (step 2). **It has not been used yet.** Its acceptance is review 9: that handoff says how large the coordinator's context was before the first builder started (24 Dec morning: 258,000 tokens) and whether the helper missed something.
5. **The plan of `perf-1`** (`plans/performance/perf-1-measure-start.md`), queued first.

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees.
- Branches kept on origin: `cd-ctx-1` (`575d48d`), `cd-ctx-2` (`f02885f`), `cd-ctx-3` (`2fd4d3f`), plus the older ones.
- Example grids of ctx-3 (git-ignored, lost if the machine is reclaimed): `.claude/worktrees/checks/ctx-3/`.
- Log of the full check: `.claude/worktrees/checks/logs/check-24dec-evening.log`.

## Current state
The full `check:explorer --browser http://127.0.0.1:5231 --only=body,brain` ran on the merged code (after `1ca4a4b`) on 24 Dec, finished by 20:50 UTC: all 8 steps passed. Labels of other places were not run: their packages and code did not change. No body shots were taken: the package is byte-identical.

| Check | Result |
|---|---|
| vitest | 71 files, 1100 tests passed (the body's one test file is now ten) |
| eslint | 0 problems |
| build | BodyExplorer chunk gzip 595.31 kB (was 595.22) |
| labels, body and brain | 2 views each, 0 problems |
| bake, tracker, knowledge | pass |

- `main` was pushed once with code, at `5029cc5`. Deploy: Action run for `5029cc5` was still running when this was first committed; the line is updated when it ends.
- Tracker queue (top): `perf-1`, `first-load`, `mobile-levels`, then the older items with `p6-real`, `p6-e`, `remove-disease`. No open questions.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in this handoff's push.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5): one full check, one push and one deploy per run, at most three steps a run.
- The Stop hook asks to push `main` while merges are still unchecked: do not, the full check comes first.
- `TMPDIR` for the shoot scripts must be the absolute path of `.claude/worktrees/checks/chrome-tmp`.
- One step at a time in `kit/body/` (one skin mesh).

## Next steps
1. Take the lock; check that the last deploy run is green: `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`.
2. **`perf-1`** (plan ready): one `explorer-step` builder. It measures and names the cause of the 14 s block; the later speed steps depend on it, so do not start one of them before its result.
3. Beside it, one body step that shares no file with it, from review 8's open faults (`plans/whole-body/realism-loop.md`, "Review log"; the full text is in its archive). Write the small plan first:
   - **the glow at the brain** washes its folds out from the default distance. It is the marker of the child place: find where the engine draws it first, because other levels use it too. It touches the page's code, so not beside a speed step that changes the engine;
   - **the legs** are near-straight columns from the front: where the width sits at thigh, knee, calf and ankle, measured first (`kit/body/leg.js`);
   - then the eyes in the see-through look, the fold under the buttocks, the navel, the elbow's point, the toenails.
4. When `perf-1` is merged: write the next speed step from its table (`plans/performance/first-load.md`).
5. After about three more body steps, review 9, by the new helper. It should open the belly, calf, thigh, forearm, upper arm and neck grids, which review 8 did not.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` in this run:
- The list was cut from 62 to about 50 entries: watches with nothing to do went to `docs/archive/LOOSE-ENDS.md`.
- Added: `scripts/fit-head.mjs` does not give the committed `HEAD_SH` (do not run `--write`); `grid ba` squashes the shots by about 4 %; the Agent tool had no effort setting.
- **For the owner, not urgent:** the `Co-Authored-By` wording in `.claude/agents/explorer-step.md`, and whether script and docs steps should get their own agent type at medium effort (`docs/LOOSE-ENDS.md`, Process).

## Measurements / reference numbers
- Read at a run's start: about 69 KB, was about 237 KB (the builder's measure). A body builder: about 48 KB, was about 119 KB.
- A passing run of the body's tests prints 8,764 characters, was 46,733. A before/after grid of six views: about 1,665 image tokens with `--small`, was about 3,819.
- Package `body.2d38f9cc58`: 399,805 of 409,600 bytes; skin 39,388 of 40,000 triangles (unchanged).
- The start of the site (one run, 24 Dec, phone-like): 14 s of script work before the body is asked for. The page still holds the body's generator code, because `places/brain.js` imports `kit/body.js`.
