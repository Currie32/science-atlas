# Handoff: coordinator, 15 December 2026 (after the head)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-15b.md`. Read that file first for the setup, the rules and the loose ends. This file adds only what changed since then. It is for the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read the whole file before starting.

## Goal
Keep making `#body` look like a real adult man before the chest organs. The standing plan is `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. The skin stays see-through.

## What changed since 15b
**Owner answers (15 Dec):**
- **`head-sources`:** "allow those sites in the cloud environment's network setting". The owner added the paper hosts to the Default environment's **Allowed domains**. Checked: PubMed Central, PubMed, NCBI E-utilities, Springer and OpenAlex answer through the proxy. MDPI (403) and bioRxiv (429) refuse automated clients at their own CDN; read their papers through PubMed Central or Europe PMC instead. Recorded in `docs/DECISIONS.md`; the question is removed.
- **Brain size:** asked whether to keep the ICBM-152 template brain (the head came out 17.1 cm wide) or scale it to a measured average man's brain, the owner chose "Option two". Recorded in `docs/DECISIONS.md` ("an average man's brain, at both levels").

**6s6 head is live.**
- Merge `97c3a5f` on `main`. The tracker commit is `1c67c69`; the Action run on `1c67c69` was green, checked with the REST API.
- **Brain:** scaled at both levels to Xiang 2019 (DOI `10.1007/s00429-018-01818-0`, MRI, men: width 13.71 cm). This is one shared scale, 1.2196 cm per brain unit, set in three places that a test keeps equal:
  - `kit/brain.js` `HEMI_CM_PER_UNIT`
  - `kit/body.js` `BRAIN_CM_PER_UNIT`
  - `places/layout.js` `VIEWS.brain.unit`
- **Skull and scalp:** built outward from the brain with sourced coverings, then rounded by a spherical-harmonic fit (`frontend/scripts/fit-head.mjs --write` regenerates `HEAD_SH`).
  - Sources: `thulung-2019` (skull), `deng-2015` (scalp), `ungar-2018` (side scalp) and `abdi-2024` (CSF 2 mm, a modelling figure).
  - Result: about 1.5 cm of covering a side.
- **Nape:** the wall at the nape is fixed. It was a face gate in `headSd` cutting the nape ellipsoid.
- **Head size:** 19.75 x 16.7 cm against ANSUR 19.95 x 15.43. The remaining faults are in `realism-loop.md` under "Head".
- **Brain anchor:** (0.686, 168.719, 0) cm. `docs/SCALES.md` is corrected.
- **Full `check:explorer`** after the merge, about 05:55 UTC: 6/6 pass, vitest 57 files and 952 tests.
- **Branch:** `cd-6s6` is kept on origin. There are no worktrees.

**Queue now:** p6-s7 face (unblocked: 6s6's cranium is in), then p6-s9 legs, p6-s10 shoulder line and shoulder blades, p6-real, p6-e. There are no open questions.

## Running right now
Nothing. The lock file is set to `free` in the same push as this handoff.

## Next steps
1. Take the lock and check that the last Action run is green.
2. **6s7 face** (`plans/whole-body/6s7-face.md`). Before briefing:
   - re-check its line numbers against `kit/body.js` after 6s6 (the face gate in `headSd` changed);
   - add a note that the face must sit under the new, wider dome, and that temporal fullness may soften the bulb look only if it can be sourced.
   - Then `scripts/new-step.sh 6s7 5243` and an `explorer-step` worker.
3. Then 6s9 legs and 6s10, one at a time (one skin mesh).
4. After each merge: run `check:explorer`, push, check the Action run, move the tracker item, and write the remaining faults into `realism-loop.md`.

## Loose ends
- The head is 1.27 cm wider than ANSUR. ANSUR minus the measured brain width implies about 0.86 cm of covering a side; the sources give 1.5 cm. No euryon (side) covering source has been found. If one turns up, refit.
- The CSF layer of 2 mm comes from a head model, not a measurement. Another model paper (`deng-2015`) uses 3 mm.
- The hippocampus level now looks 2.4 % larger against the smaller brain, because its own scale is fixed. Nothing is wrong visually, but `docs/SCALES.md` may want a note.
- A tiny dark notch at the top back of the dome in the `profile` shot was not traced.
- Shots (git-ignored): `.claude/worktrees/checks/shots/6s6/` (`before/`, `after3/`, `after3-brain/`).

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read /home/user/science-atlas/handoffs/HANDOFF-scheduled-coordinator-2026-12-15c.md completely first, then handoffs/HANDOFF-scheduled-coordinator-2026-12-15b.md, CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run is green. Then run 6s7 face (plans/whole-body/6s7-face.md; re-check its line numbers after 6s6) with an explorer-step worker in its own worktree (scripts/new-step.sh 6s7 5243). Review its shots yourself from many directions and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end. If anything in the handoff no longer matches the repo, trust the repo and tell me what differs.
```
