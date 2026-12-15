# Handoff: scheduled coordinator run, 15 December 2026 (second run)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-15.md`. This file is for the next coordinator session, whether scheduled or with the owner, of the Science Atlas Body Explorer: a very realistic, zoomable 3D human body with sourced facts. Read this whole file before starting. Then read `CLAUDE.md`, `frontend/src/lib/explorer/docs/CLOUD.md` ("The scheduled coordinator"), `frontend/src/lib/explorer/plans/whole-body/realism-loop.md` and `frontend/src/lib/explorer/docs/DECISIONS.md` (the 2026-12-14 and 2026-12-15 entries).

## Goal
Make `#body` look like a real adult man. This is standing work before the chest organs (6e). Owner, 15 Dec: "Update the plan and handoff to continue trying to make the body look realistic." Owner, 14 Dec: "You should verify work more before calling it done." The skin stays see-through (owner, 15 Dec: "Keep the skin see through").

How each step goes:
- Every body step is reviewed by the coordinator from many directions.
- The worker is sent back while the step still looks wrong, at most twice a run.
- A merged step's remaining faults go into the realism-loop plan.

## Where things are
- **Integration checkout:** the repo root, on `main`. A push to `main` deploys through `.github/workflows/deploy.yml`.
- **Worktrees:** none. These step branches are kept on origin, all merged: `cd-6s5b`, `cd-6s8`. Branch `cd-6s6` exists only locally and has no commits beyond `889fbf0`.
- **Plans** (in `frontend/src/lib/explorer/plans/whole-body/`):
  - `realism-loop.md`: the standing plan, with the known-faults list and the Review log. The 15 Dec review is the first entry.
  - `6s6-head.md`: has a "Status" section at the end.
  - `6s7-face.md`
  - `6s9-legs.md` and `6s10-shoulders-back.md`: new this run.
  - `6s8-arms.md`: done.
- **Review shots:** `frontend/scripts/shoot-body.mjs`.
  - Run it from `frontend/`: `TMPDIR=../.claude/worktrees/checks/chrome-tmp gtimeout 1500 npx -y node@22 scripts/shoot-body.mjs http://127.0.0.1:5231 <outDir> <prefix>`.
  - It needs a dev server for that checkout: `npx vite --port 5231 --strictPort --host 127.0.0.1` from `frontend/`.
  - `VIEWS=a,b` picks views. The views now cover every region from three sides:
    - whole body: `front`, `back`, `side`, `sider`, the four three-quarter views
    - head: `headback`, `headtop`
    - shoulder: `shoulder*`
    - arm and elbow: `arm*`, `elbow*`
    - wrist: `wrist*`
    - leg: `thigh*`, `hips`, `knee*`, `calf*`
    - feet: the foot views
    - neck: `nape`
  - Shots are git-ignored and may be gone:
    - the review: `.claude/worktrees/checks/shots/review-1215/`
    - 6s5b: `.claude/worktrees/checks/shots/6s5b/`
    - 6s8: `.claude/worktrees/checks/shots/6s8/`

## Current state (checked in this run)
- **Lock:** this run took the lock at 00:52 UTC. It is released in the same push as this handoff.

**Live** (each Action run checked green with the REST API):
- **6s5b feet and ankles, second pass.**
  - Merged `372cb68` and integrated in `889fbf0`; the Action run on `889fbf0` was green.
  - The ring round the lower leg is fixed. The foot's far-field bound made a 0.46 cm step at y 13.5 (not at y 23 to 24).
  - The foot is now a loft of oval sections, with a domed medial arch, a low rolled outer border, a round heel into the Achilles, thick slightly curled toes and smooth nail plates.
  - I sent it back once.
  - Still wrong: listed in `realism-loop.md` under "Feet and ankles".
- **6s8 arms.**
  - Merged `44d0ed4`, tracker `eee2cbf`. The deploy run on `eee2cbf` is reported under "Running right now" below.
  - The arm is a loft of oval sections with biceps, triceps, olecranon, epicondyles, forearm masses, a flat wrist and a three-headed deltoid.
  - The dark ticks at the wrist are fixed (`handSd` far-field jump).
  - The shoulder-top creases are fixed (`torsoSd` shortcut at 8 cm moved to 12).
  - Skin numbers: `ERROR` 0.043, 29,100 triangles (limit 30,000), body package `body.14b3616acc` (data 283 KB).
  - I sent it back once.
  - Still wrong: listed in `realism-loop.md` under "Arms". The main one is the flipped-triangle specks.
- **Full `npm run check:explorer`** after the 6s8 merge, about 03:15 UTC: 6/6 pass, vitest 57 files and 945 tests, eslint 0, build OK.

**Blocked:**
- **6s6 head** stopped at sources, with no code changed. The cloud proxy refuses PubMed Central, PubMed, Springer, MDPI, bioRxiv, OpenAlex and Europe PMC; only Crossref works.
- Question `head-sources` is in `tracker.json` `questions` with four options.
- 6s7 (face) waits for 6s6.

**Queue order now** (`tracker.json`): p6-s6 (blocked), p6-s7 (waits for 6s6), p6-s9 legs, p6-s10 shoulder line and shoulder blades, p6-real, p6-e, and so on.

## Running right now
- A background wait on the Action run for `eee2cbf` (6s8 deploy). It was checked before this handoff was pushed; see the commit message and the final line of the run's notification.
- No subagents, dev servers or Chrome.

## Rules (from the owner; non-negotiable)
- Verify from many directions before merging a visible step. Send the worker back while it looks wrong. Say what is still wrong when merging an improvement.
- Realistic from the first build. Own geometry. True size.
- Every fact is sourced (`sources.json`, Crossref-checked). Never invent a source or an id.
- If a figure cannot be sourced, stop and ask: that is how 6s6 stopped.
- The skin stays see-through.
- Never push unchecked work to `main`, because it deploys. Run the full `check:explorer` once after a merge.
- Stage named paths. Commit with `git -c core.hooksPath=/dev/null commit`, with the Co-Authored-By line. No personal names or home paths in the repo.
- Disease layers and medicines are paused.
- At most three steps per scheduled run. This run used three: 6s5b, the 6s6 attempt, and 6s8.

## Next steps
1. Take the lock (`handoffs/coordinator-lock`) and check the last Action run is green: `gh api "repos/Currie32/science-atlas/actions/runs?per_page=3"`.
2. If the owner has answered `head-sources` (in the chat, or written into `tracker.json`):
   - record the answer in `plans/whole-body/6s6-head.md` and `docs/DECISIONS.md`, and remove the question;
   - run 6s6, then 6s7.
   - If the answer is "allow the sites", first check from a fresh session that `pmc.ncbi.nlm.nih.gov` is reachable.
3. Otherwise run **6s9 legs**: `scripts/new-step.sh 6s9 5243`, then brief an `explorer-step` worker with the plan path, worktree and port. Re-check the plan's line numbers after 6s8. Then run **6s10**. The skin mesh is shared, so one at a time.
4. After each merge: run `check:explorer`, push, check the Action run, move the tracker item, and write the remaining faults into `realism-loop.md`.
5. When no body step is left, do the next whole-body review, following `realism-loop.md` step 2.

## Loose ends and open questions
- **Flipped triangles:** about 5 in the upper body, with normals against the field. They show as tiny dark specks at the shoulder top and below the elbow. They were there before 6s8. Changing `ERROR` or the grid shift does not remove them; `orient()` in `levels/body/skin.js` is suspected. Assigned to 6s10.
- **Arms:** plain from the side, and the deltoid heads do not show.
- **Feet:** the nails are nearly invisible (there is one skin colour), and the Achilles is faint.
- **Navel:** a raised knob (6s10). The rectus pads stack as steps in profile. The thumb is stubby. The spinal cord shows as a dark line through the chest. See the Review log.
- **Faint mottled band** across the lower legs: 6s9 investigates it.
- **`levels/body/bake.js`** reads `headFrame` and `brainAnchor`, but it is not in 6s6's "Files it may touch". Add it if the head frame changes.
- **Hook nag:** the Stop hook asks to push `main` while a merge is still unchecked. Do not push until `check:explorer` passes.
- **Still standing** from earlier handoffs:
  - camera flick cap (0.2 rad);
  - `check-explorer-bounds.mjs` wheel-out failure on body and brain;
  - `waistBreadth` > `chestBreadth` in `figures/body.json`.
- **Another session pushed to `main` during this run** (owner decisions `88b65c1`, `1cb067a`) while this run held the lock. It was merged without conflict. Pull before every push.

## Measurements / reference numbers
- **Body package:** `body.14b3616acc`, data 283 KB (limit 400 KB).
- **Skin:** 29,100 triangles (test limit 30,000; the plans allow up to 34,000 with a reason), `ERROR` 0.043 cm, `CELL` 0.25 cm.
- **Arm circumferences on the skin** (6s8 test) against ANSUR:

  | Section | Measured (cm) | ANSUR (cm) |
  |---|---|---|
  | Biceps | 35.20 | 35.81 |
  | Forearm | 31.04 | 31.01 |
  | Wrist | 17.25 | 17.59 |

- **Ankle circumference** on the skin: 22.2 to 23.4 cm, against ANSUR 22.93.

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read /home/user/science-atlas/handoffs/HANDOFF-scheduled-coordinator-2026-12-15b.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run is green. If the owner answered question head-sources, record it and run 6s6 then 6s7; otherwise run 6s9 legs (plans/whole-body/6s9-legs.md) with an explorer-step worker in its own worktree (scripts/new-step.sh 6s9 5243). Review its shots yourself from many directions and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end. If anything in the handoff no longer matches the repo, trust the repo and tell me what differs.
```
