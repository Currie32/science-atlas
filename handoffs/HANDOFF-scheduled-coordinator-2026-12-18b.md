# Handoff: scheduled coordinator, 18 December 2026, second run (shoulder, profile, inner thigh)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-18.md` (its loose ends still stand unless this file says otherwise). For the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read this whole file before starting.

## Goal
Keep making `#body` look like a real adult man before the chest organs (standing plan `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`). The skin stays see-through (owner, 15 Dec: "Keep the skin see through").

## What this run did (lock taken 18 Dec 08:02 UTC)
1. **Short check** from `main` (body `d54c781d77`): 10 views, logged at the top of the realism loop's Review log. The worst fault at the default view, no V from the armpits to the waist from behind, comes from the figures (the ANSUR II mean waist, 32.64, is wider than the mean chest, 28.94), so it became the owner question **`body-build`** in `tracker.json` `questions` (keep the average man, or a leaner one from a sourced lower-BMI group, or leaner marked as shape).
2. **6s19 the front of the shoulder** (plan `plans/whole-body/6s19-deltoid-front.md`): merge `5e4ebbb`, body `f6ed17d5b3`. Cause: the trunk's wall ended at z 13 to 14 and only the arm's loft lay between it and the deltoid's front head, so there was a 1.8 cm step with the head's dome rising out of it. That made the groove and the knob. Fix: a fifth torso solid, the pectoral's upper outer end running under the deltoid. New test. Live (Action run for `b2bb147` green).
3. **6s20 the front of the trunk in profile** (plan `plans/whole-body/6s20-front-profile.md`): merge `de261ad`, body `0adb905830`. Sent back once: round 1 smoothed the profile but lost the front's definition. Causes: the pectoral sheet's height sat in its sharp edge (the shelf), the costal-margin groove cut through the rectus top, and the rectus bellies' edges made the notches. Now the intersection grooves are deepest by the linea alba, a continuous outer rectus strip carries the profile, and a dent sits under the pectoral border's outer half. New test. Live (Action run for `c59fde9` green).
4. **6s21 the inner thigh and knee** (plan `plans/whole-body/6s21-inner-thigh.md`): merge `1d08b63`, body `d241f914c1`. Sent back once, for the crotch's arch. The gap now opens steadily from a round arch (a `CROTCH_SLOT` carved on the finished body below y 88; leg rows refitted; adductors sunk). The crease on the inner back of the knee went from 59 to 35 degrees per cm. Two new tests. Pushed as `328ed4e`; see "Current state" for its Action run.
5. Each step's remaining faults are in the realism loop's "Known faults" (new entries: Front of the shoulder, Front of the trunk in profile, Inner thigh and knee).

## Where things are
- `main` (repo root) is the integration branch and deploys. No worktrees left. Branches `cd-6s19`, `cd-6s20`, `cd-6s21` kept on origin.
- Shots (git-ignored; gone when the machine is reclaimed), under `.claude/worktrees/checks/shots/`: `r4/` (the short check), `6s19/compare/`, `6s20/cmp-*.png` and `cmpsolid-*.png`, `6s21/compare/` and `compare-solid/`.
- Full check logs: `.claude/worktrees/checks/logs/check-6s19.log`, `check-6s20.log`, `check-6s21.log`.
- New shoot views in `frontend/scripts/shoot-body.mjs`: `shoulderfront`, `shoulderfront3q` (6s19), `bellyside`, `bellyprofile` (6s20).

## Current state
- Body package `body.d241f914c1`: data 287 KB (cap 400 KB); skin under the 34,000 cap (6s19 reported 29,818).
- Full `check:explorer` on the 6s21 merge (18 Dec): all 6 steps pass; vitest 57 files, 983 tests; eslint 0; build passed (BodyExplorer chunk gzip 572.02 kB).
- 6s19 and 6s20 are live (checked). 6s21: the Action run for `328ed4e` is checked before this file is pushed; the lock-release commit says the result.
- Tracker: `p6-s19`, `p6-s20` live; `p6-s21` at `full` (move it to `live` once its run is green, if this run has not). One open question: `body-build`.

## Running right now
Nothing: no subagent, dev server or Chrome (the main dev server on 5231 was stopped). The lock file is set to `free` in the same push as this handoff.

## Rules
As in CLAUDE.md and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5). Most important here:
- Never push unchecked work to `main`: a push deploys. (A tracker.json commit also deploys, so do not push it between a merge and its full check.)
- One body step at a time (one skin mesh).
- Review the shots yourself and send a step back while it looks wrong (twice at most).
- Owner decisions go into `tracker.json` `questions`; never guess them. Do not plan a leaner build until `body-build` is answered.

## Next steps
1. Take the lock; check the last Action run is green; if `p6-s21` is still at `full`, `npm run tracker:step -- p6-s21 live "<line>"`.
2. If the owner has answered `body-build` (in a session chat), record it in `docs/DECISIONS.md` and the realism loop, remove the question, and plan the V taper step.
3. Otherwise plan the worst remaining fault as 6s22. Candidates:
   - the thighs near-parallel columns below the crotch, and the slot still a slit over its top 8 cm (`crotchup`, `thighfront`);
   - facets on the back of the hand (the skin simplifier; `handback`);
   - the toes' knuckles faceted and the fifth toe boxy;
   - the olecranon a soft knob and a pale line along the triceps seam;
   - the deltopectoral groove a broad soft band and a pinch at the collarbone's outer end;
   - the patellar tendon's V lines under the kneecap (`kneefront`).

   Or, if time allows, do a full review 4 (all views of `shoot-body.mjs`) first: six steps have merged since review 3.

## Loose ends
- **No baseline store** on the cloud machine: workers use route (a) of `docs/CHECKS.md` section 8 (before/after step shots and `shoot-steps.mjs diff`). CHECKS.md still assumes a store.
- **Plan limits measured carelessly**: 6s20's plan said the old notch was "about 0.3"; with the test's definition it was 0.186. Measure each limit with the same definition the test will use.
- **Thin margins**: the chest breadth is 0.84 cm from its 1 cm limit; the 6s21 gap test's 4 cm windows open by only 0.12 (limit 0.1).
- **Plan labels vs pictures**: 6s21's "notch on the inner knee" in `kneeinner` turned out to be the kneecap's outer rim, not the inner back of the knee (the worker projected it through the camera). It was left as a soft real edge.
- Older loose ends from the 17 and 18 Dec handoffs (the 47-hour gap in scheduled runs, the fifth toe's curl capped by the five-runs test) still stand.

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read handoffs/HANDOFF-scheduled-coordinator-2026-12-18b.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run is green (move p6-s21 to live if it is not). If the owner answered the body-build question, record it and plan that step; otherwise plan the worst remaining body fault from the handoff's list as 6s22 (the form of plans/whole-body/6s19-deltoid-front.md, limits measured on the old code with the test's own definition) and run it with an explorer-step worker in its own worktree. Review its compare images yourself and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end. If anything in the handoff no longer matches the repo, trust the repo and say what differs.
```
