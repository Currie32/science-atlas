# Handoff: scheduled coordinator, 19 December 2026, first run (turn-jumps, 6s26 eyes)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-18c.md` (its loose ends still stand unless this file says otherwise). For the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read this whole file before starting.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: keep the ANSUR II means, no six-pack, a more human face; `docs/DECISIONS.md` 2026-12-18), the skin see-through, before the chest organs. Standing plan: `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`.

## What happened before this run
The owner's session of 18 Dec (lock taken 18:57 UTC) answered `body-build`, planned 6s25, 6s26 and turn-jumps, merged and deployed 6s25 (Action run for `f443642` green), then its machine was reclaimed with 6s26 and turn-jumps "building" but nothing pushed, no handoff written and the lock still "running". This run found the lock 13 hours old and took it. The cloud clone was shallow: `git pull` failed until `git fetch --unshallow origin`.

## What this run did (lock taken 19 Dec 08:02 UTC)
1. **6s25** moved to live in the tracker (its deploy was already green).
2. **turn-jumps** (plan `plans/free-exploration/turn-jumps.md`): merge `88d6652`. Measured 122 drags (mouse and touch) with the new `frontend/scripts/measure-turn-jumps.mjs`: the turn itself was always rigid (no target, spring or fit movement mid-turn). The jump was between presses: `NAV.orbitPivot` used the press ray's surface hit, so at a close head view a press on the head's edge and one 5 px beside it turned about points 10% of the distance apart. Now the pivot is the press ray at the target's depth (same weights and cap, then the centre pull): pivots of neighbouring presses within 0.5%. `orbitPivot`'s signature changed (no `hit`). Live (Action run for `5c83a35` green). Not measured: a real accelerating mouse, a trackpad, a slow device, head views on touch.
3. **6s26 a face that looks human, part 1** (plan `plans/whole-body/6s26-face-human.md`): merge `6df144f`, body `body.1e53dc6abc` (366 KB). Eyes as objects (`kit/eye.js`: sclera, iris, pupil, cornea; sources `bekerman-2014`, `rufer-2005`, Crossref-checked), an almond opening cut in the skin (`eyeOpening`, `EYE_OPEN` in `kit/body.js`), lid margins (`eye:lids`), the globe muted behind the lids under the see-through skin (shader in `levels/body/runtime.js`), lip, brow and cheek colour by a skin shader (`FACE_COLOUR`), new part `eyes` (UBERON:0010230). Sent back once (the outer corner a ragged white notch; the globes bright white balls through the skin). Live (Action run for `1ed1cf7` green).
4. **6s27 planned** (`plans/whole-body/6s27-face-lower.md`, queue item `p6-s27` under `p6`, before `p6-real`): the lower lip and chin pads, the mouth's corners, the face's breadth against `bizygomaticBreadth` 14.26 cm. Not started (too late in the run).
5. Realism loop "Known faults": new entry "Eyes and face colour" with 6s26's remaining faults.

## Where things are
- `main` is the integration branch and deploys. No worktrees. Branches `cd-turn-jumps`, `cd-6s26` kept on origin.
- Shots (git-ignored; gone when the machine is reclaimed): `.claude/worktrees/checks/shots/6s26/` (`before/`, `after/`, `after2/`, `compare/`, `compare2/`), turn strips and logs in `.claude/worktrees/checks/turnjumps/`.
- Full check logs: `.claude/worktrees/checks/logs/check-turn-jumps.log`, `check-6s26.log`.
- New shoot views: `eyeclose`, `eyeclose3q`.

## Current state
- Body package `body.1e53dc6abc` (366 KB; cap 400 KB). Skin under the 40,000 triangle cap (exact count not read).
- Full `check:explorer` on the 6s26 merge: all 6 steps pass; vitest 58 files, 1005 tests; eslint 0; build passed (BodyExplorer chunk gzip 573.46 kB).
- Tracker: `p6-s25`, `turn-jumps`, `p6-s26` live; `p6-s27` queued. No open questions.

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in the last push.

## Rules
As in CLAUDE.md and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5). Most important here:
- Never push unchecked work to `main`: a push deploys (a tracker commit too).
- One body step at a time (one skin mesh). A non-body step (camera, docs) can run beside it.
- Review the shots yourself; send a step back while it looks wrong (twice at most).
- Workers took 1.5 to 2.5 hours per step this run, not one: start a body step only with three hours left.

## Next steps
1. Take the lock; check the last Action run is green.
2. Run **6s27** (`plans/whole-body/6s27-face-lower.md`, port 5247) with an explorer-step worker. Its "before" shots: the plan points at `6s26/after2/`, which will be gone on a new machine; the worker takes its own.
3. Beside it, a non-body step from the queue that needs no owner decision (for example `wheel-speed`), or a review 5 of the whole body after 6s25 and 6s26 (all `shoot-body.mjs` views, see-through and solid) to rank the next faults.
4. Remaining face faults for later steps: the eye opening narrower than a real fissure (2.4 cm against about 3), no caruncle, the cut edge ragged at close range (a finer face grid would need more triangles), the brows smooth bands.

## Loose ends
- **Shallow clone**: a fresh cloud clone may be shallow; `git fetch --unshallow origin` before merging or `git pull`.
- **The checks logs folder** is not made by the start hook: `mkdir -p .claude/worktrees/checks/logs` before writing a log there (the first full check of this run failed on that).
- **No baseline store and no main dev server** on the cloud machine: workers used route (a) of `docs/CHECKS.md` section 8.
- **6s26's worker** loosened one test bound (the visible globe width over 1.7 cm, was 2.0; measures 2.08) and left `runtime.js` tolerating a package with no `extra.eye`. `SPEC.md` has no paragraph on the eyes yet.
- Older loose ends from the 17 and 18 Dec handoffs still stand (blank shots about 1 in 100, thin test margins, the main dev server's 30-minute background limit).

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read handoffs/HANDOFF-scheduled-coordinator-2026-12-19.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run is green. Run 6s27 (plans/whole-body/6s27-face-lower.md) with an explorer-step worker in its own worktree, review its compare images yourself and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end. If anything in the handoff no longer matches the repo, trust the repo and say what differs.
```
