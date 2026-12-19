# Handoff: scheduled coordinator, 19 December 2026, second run (6s27, 6s28, review 5)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-19.md` (its loose ends still stand unless this file says otherwise). For the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read this whole file before starting.

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: keep the ANSUR II means, no six-pack, "The face could look more human. Remember that this should look quite realistic since it's the first level that people might see."; `docs/DECISIONS.md` 2026-12-18), the skin see-through, before the chest organs. Standing plan: `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`.

## What this run did (lock taken 19 Dec 20:02 UTC)
1. **Review 5** of the whole body on `main` (`body.1e53dc6abc`): 115 see-through and 39 solid shots, region montages, looked at by the coordinator. Logged at the top of the realism loop's "Review log": the jaw ledge, the Adam's apple a round knob, the fingers equal tubes, the toes beads, plus a caution: in solid shots `HIDEBRAIN` leaves the brain's glow, which lights the dome orange and makes the face look darker by contrast (not a skin colour fault).
2. **6s27 the face, part 2** (plan `plans/whole-body/6s27-face-lower.md`): merge `5cab677`, body `body.194a918d57`. The lower lip a full curve narrower than the mouth, a soft fold under it, a rounded chin into a smoothly curving jaw tube, the mouth's corners, a finer face tier over the lips and chin. Breadth measured 14.68 cm (ANSUR 14.26): not narrow, not widened. Sent back once (the chin's pale side lines and box from below). Full check passed (1009 tests). Live (Action run for `c94a004` green).
3. **6s28 the face, part 3** (plan `plans/whole-body/6s28-face-sides.md`): merge `8056d83`, body `body.c14e497c1a`. A temporalis mass (shape) fills the temples (the crease in `face3q` gone), a low cheek fullness behind the nasolabial line, the Adam's apple a broad low V-shaped rise (0.51 cm; was a 0.92 cm round knob), a rounder under-chin. Sent back once (the apple read as a carved dark V). Full check passed (58 files, 1012 tests; eslint 0; build, BodyExplorer chunk gzip 573.51 kB). Live (Action run for `48f1e2a` green).
4. **Question `head-breadth` withdrawn** (the owner, in the chat after this run: realism is decided from real data, never asked; and nothing is pasted into a new session: `docs/DECISIONS.md` 2026-12-19, now also in `CLAUDE.md`, `docs/CLOUD.md` run rule 2 and the handoff skill). Settled from the data instead: the skin's head breadth follows the survey (15.43 cm; the dome is 16.7), the brain, skull and scalp reconciled with it from sources: step **6s30** (`plans/whole-body/6s30-head-breadth.md`, queue item `p6-s30`, before `p6-s29`).
5. **6s29 the fingers and knuckles planned** (`plans/whole-body/6s29-fingers.md`, queue item `p6-s29` before `p6-real`). Not started (a third body step this late would have run past the run's end).
6. Realism loop "Known faults": new entries "Lips and chin" (after 6s27) and "Temples, cheeks, the Adam's apple" (after 6s28).

## Where things are
- Repo root `/home/user/science-atlas`, branch `main` (integration and deploy). No worktrees. Branches `cd-6s27`, `cd-6s28` kept on origin.
- Shots (git-ignored; gone when the machine is reclaimed), under `.claude/worktrees/checks/shots/`: `r6/` (review 5; `m/` montages), `6s27/` (`before`, `after`, `after2`, `compare`, `compare2`), `6s28/` (same layout; new views `temple`, `cheek`, `neckclose`, `neckside` in `frontend/scripts/shoot-body.mjs`).
- Full check logs: `.claude/worktrees/checks/logs/check-6s27.log`, `check-6s28.log`.

## Current state
- Body package `body.c14e497c1a` (data 363,899 bytes, cap 400 KB); skin 39,126 triangles (cap 40,000: little room left; 6s29 must pay for any extra).
- Tracker: `p6-s27` and `p6-s28` live (Action runs for `c94a004` and `48f1e2a` green); `p6-s30` then `p6-s29` queued; no open questions.

## Running right now
Nothing of this run's work: no subagent, dev server or Chrome. The lock file is set to `free` in the last push.

## Rules
As in CLAUDE.md and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5). Most important here:
- Never push unchecked work to `main`: a push deploys (a tracker commit too).
- One body step at a time (one skin mesh).
- Review the compare shots yourself; send a step back while it looks wrong (twice at most).
- Judge face colour from the see-through shots (the solid look is lit by the brain's glow).
- Workers took about 30 minutes a round this run (about an hour with one send-back).

## Next steps
1. Take the lock; check the last deploy run is green (`gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`).
2. Run **6s30** (`plans/whole-body/6s30-head-breadth.md`, port 5241) with an explorer-step worker. Part 1 is research from the papers; if it finds the brain must change size, the worker stops and the coordinator plans the brain change as its own step (both levels, zoom continuity). Review its compares yourself.
3. Then **6s29** (`plans/whole-body/6s29-fingers.md`, port 5243), if the run has three hours left.
4. Faces still to do (realism loop): the cheeks lean and no visible nasolabial fold, the jaw's under edge undefined, the cupid's bow invisible at the grid, the eye opening narrower than a real fissure, no caruncle, the brows smooth bands. Toes (beads from the front) and the upper arm's lumpy outline from the side after that.

## Loose ends
- **Shallow clone**: `git fetch --unshallow origin` on a fresh cloud clone before merging (needed again this run).
- **Logs folder**: `mkdir -p .claude/worktrees/checks/logs` (the start hook does not make it).
- **`HIDEBRAIN` keeps the glow** in solid shots (`shoot-body.mjs`); a small fix for a later docs or tooling step.
- **Two bizygomatic tests** with different limits (0.5 cm older, 1.0 cm from 6s27); 6s28 measured 14.72 cm. 6s30 must keep within them.
- **Never ask the owner about realism**; settle it from data and write why into the plan. Handoffs carry no starter prompt (the owner pastes nothing).
- 6s28 raised the Adam's apple footprint test's height limit from 3.8 to 4.5 cm (a broad low rise has long flanks) and moved the height the tests use to the ridge's peak (about stature - 26.5).
- A 6s27 round 1 shot (`after/see-mouthclose.png`) was blank (a load race); the round 2 shot was fine. Blank shots about 1 in 100 still stand.
