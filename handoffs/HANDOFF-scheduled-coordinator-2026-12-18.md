# Handoff: scheduled coordinator, 18 December 2026 (review 3, flanks, toes, elbow)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-17.md` (read it for the loose ends it lists; they still stand unless this file says otherwise). This file is for the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read the whole file before starting.

## Goal
Keep making `#body` look like a real adult man before the chest organs (standing plan `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`). The skin stays see-through (owner, 15 Dec: "Keep the skin see through").

## What this run did (lock taken 18 Dec 00:02 UTC)
1. **Whole-body review 3** from `main` (body `a4625b5472`): 94 views, logged at the top of the realism loop's Review log (commit `5b42475`). Ranked faults: 1 the flanks lumpy (default view), 2 the toes separate pegs, 3 a scratch on the back of each elbow, 4 the deltoid's front a proud knob, 5 facets on the back of the hand, 6 the rectus pads stacked in profile and the thigh gap a slit, 7 a small notch on the inner knee.
2. **6s16 the flanks** (plan `plans/whole-body/6s16-flanks.md`): merge `8251738`, body `0001895f4b`. The cause: the core rows pinched at 115 cm and rose again at 117.5, the navel row was a flat maximum, the end of the costal-margin groove cut a corner, and the latissimus sheet's sharp lower tip made an edge across the flank. Rows 97 to 121 are now one smooth curve with one waist minimum. New test (flank lines smooth, one minimum). Coordinator reviewed the before/after shots. Live (Action run for `87a1472` green).
3. **6s17 the toes** (plan `plans/whole-body/6s17-toes.md`): merge `926805d`, body `df6af77531`. One send-back round. The toes now lie together (clefts 0.24 to 0.46 cm at their middles), webs reach the first segment's middle, the forefoot runs into the toes with no front wall, the lesser toes are shorter and arched, and the big toe is broad and wider at its pad. The skin grid `SHIFT` in `levels/body/skin.js` moved 0.0012 cm in x (two non-closed edges otherwise). New test (the clefts, the web, the big toe's pad). Live (Action run for `c7948ae` green).
4. **6s18 the scratch on the back of the elbow** (plan `plans/whole-body/6s18-elbow-scratch.md`): merge `6191cb0`, body `d54c781d77`. The cause was the ulnar furrow carve (0.7 cm across, blend 2.4 cm). It cut a terrace 0.84 cm deep with a 64-degree wall and a 0.22 cm jump in the skin. It is now a soft hollow about 2 mm deep. The dark speck below the elbow was this terrace showing the skin's back faces, not a flipped triangle. New test (the back of the forearm has no step or crease). Live (Action run for `0cd150f` green).
5. `docs/CLOUD.md` now says the scheduled coordinator runs **every 8 hours** (the routine's prompt says 8; the doc said 5).
6. The realism loop's "Known faults" has new entries for the flanks, the toes and the elbows, each saying what still looks wrong.

## Where things are
- `main` is the integration branch and deploys (repo root). No worktrees are left. Branches `cd-6s16`, `cd-6s17` and `cd-6s18` are kept on origin.
- Shots (git-ignored; gone when the machine is reclaimed), all under `.claude/worktrees/checks/shots/`:
  - review 3: `review-1218/r-<view>.png`, with region montages in `review-1218/m/`;
  - 6s16: `6s16/compare/after2-*.png`;
  - 6s17: `6s17/compare/` (round 1) and `6s17/compare2/` (final);
  - 6s18: `6s18/compare-*.png` and `6s18/compareS-*.png`.
- Full check logs: `.claude/worktrees/checks/logs/check-6s16.log`, `check-6s17.log`, `check-6s18.log`.
- New shoot views in `frontend/scripts/shoot-body.mjs`: `flank`, `flankb`, `flankf` (6s16), `toefront`, `toeouter` (6s17), `elbowclose`, `elbowclosel` (6s18).
- No open questions in `tracker.json`.

## Current state
- Body package `body.d54c781d77`: data 287 KB (cap 400 KB), skin 29,894 triangles (cap 34,000).
- Final `check:explorer` on the 6s18 merge (18 Dec, about 02:50 UTC): all 6 steps pass. vitest 57 files, 979 tests; eslint 0; build passed (BodyExplorer chunk gzip 571.90 kB).
- 6s16, 6s17 and 6s18 are live: the Action runs for `87a1472`, `c7948ae` and `0cd150f` are green (checked this run).

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in the same push as this handoff.

## Rules
As in CLAUDE.md and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5). The ones that matter most here:
- Never push unchecked work to `main`: a push deploys.
- One body step at a time (one skin mesh).
- Review the shots yourself and send a step back while it looks wrong (twice at most).
- Owner decisions go into `tracker.json` `questions`; never guess them.

## Next steps
1. Take the lock. Check the last Action run is green.
2. Queue: `p6-real` (the realism loop), then `p6-e` (chest organs), then `remove-disease`. No body step is planned. Candidates from review 3, not yet steps:
   - the deltoid's front a proud round knob over the chest (`chest`, `chest3q`, `shoulder`);
   - facets on the back of the hand (the skin simplifier, error 0.043 cm; a skin step with care for the triangle cap);
   - the rectus pads stacked in profile (`sideclose`);
   - the thigh gap a narrow slit (`crotchup`);
   - a small notch on the inner knee (`kneeinner`).

   Also the leftovers of the three steps: no V taper from the armpit to the waist from behind (the surveyed chest breadth is less than the waist's); the toes' knuckles faceted and the fifth toe boxy; the olecranon a soft knob and a pale line along the triceps seam. Plan the worst as 6s19 (the form of `6s16-flanks.md`), or do a quick review 4 first if several steps have merged since review 3.
3. Each step: plan with "Numbers checked", a worker in its own worktree (`scripts/new-step.sh 6s19 <port>`), the coordinator's own review of the side-by-side compare images, merge, bake in main, `check:explorer`, push, Action run, tracker, faults into `realism-loop.md`.

## Loose ends
- **Workers' step-shot control**: `shoot-steps.mjs shoot` on port 5231 failed for the 6s16 worker ("Cannot read properties of undefined (reading 'timeline')"). The main dev server was not running at that time (the coordinator had stopped it), which is the likely cause. It was not traced further. The 6s17 worker started 5231 itself and its control matched (0.000 % difference).
- **Tighter test limits**: the plans' limits (30 degrees, curvature 1.0) could not fail the old code in 6s16. Workers set tighter limits that fail the old code. Plan new tests with limits measured on the old code.
- **The fifth toe** cannot curl under the fourth while the old five-runs toe test caps its turn at 0.5 cm. A real curl needs that test relaxed, with a reason.
- **The 47-hour gap** in scheduled runs (15 to 17 Dec) is still not traced.
- Older loose ends of 15d and 17 Dec still stand.

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read handoffs/HANDOFF-scheduled-coordinator-2026-12-18.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run is green. Then plan the worst remaining body fault from the handoff's list as 6s19 (the form of plans/whole-body/6s16-flanks.md, with limits measured on the old code) and run it with an explorer-step worker in its own worktree. Review its compare images yourself and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end. If anything in the handoff no longer matches the repo, trust the repo and say what differs.
```
