# Handoff: coordinator with the owner (14 December 2026, afternoon)

Follows `handoffs/HANDOFF-hosted-coordinator-2026-12-14d.md`. The owner reviewed the live site and gave notes in the chat; the session ran out of usage with two steps unfinished. Read this, then `CLAUDE.md`, `frontend/src/lib/explorer/docs/CLOUD.md` ("The scheduled coordinator") and `docs/DECISIONS.md` (entry 2026-12-14 "the head is fitted to a real brain...").

## The owner's words (all recorded in `docs/DECISIONS.md`)
- "The body still isn't very realistic. Look at the torso and fingers. **You should verify work more before calling it done.**"
- "the question can be answered by following the realistic principle" (question `head-shape`: removed; answer → step 6s6).
- "Add a link to the tracker on the main page of the website." (done)
- "the body's text and circles are dumb. I don't need to read that the skin is almost clear." (done)
- "fix the camera movement on the body level. The rotating is bad and too fast at times. The camera movement code should generalize well at all levels."

**Review rule from now on:** before merging any visible step, the coordinator looks at the shots itself from many directions (front, back, side, three-quarter, close-ups), compares against real anatomy, and sends the worker back if it still looks wrong. Don't take a worker's "realistic" verdict on trust.

## Done and live this session
- **body-labels** (branch `cd-body-labels`, merged, run `425171a` green): no labels/rings on `#body`; place and card texts are about the body, not the drawing; legend dropped; header link "Progress" → `/tracker/` (dev server links the live tracker). `check:explorer` 6/6, vitest 892. Note: the spinal-cord card lost its sentence that the cord's depth under the skin is drawn without a source.

## Unfinished (stopped mid-step when usage ran out; branches pushed, worktrees removed)
1. **6s4 torso** (`plans/whole-body/6s4-torso.md`, branch `cd-torso` on origin, 7 commits, last a WIP): the worker rebuilt the trunk (`kit/body.js`: torso core, muscles, folds, serratus, rectus intersections, C7, navel, dimples, surface-anatomy "gain" 1.6, new tests) and was searching a new grid `SHIFT` in `levels/body/skin.js` for a closed mesh (last tried `[0.0659, 0.0211, 0.0759]`; unchecked). **Not reviewed.** Next: `git worktree add .claude/worktrees/cd-torso cd-torso`, link `frontend/node_modules` as `scripts/new-step.sh` does (it refuses an existing branch), give a new `explorer-step` worker the plan with "continue from the branch: finish the closed mesh, run the tests, take the eight-direction shots, report". Then review the shots hard yourself (the coordinator's "before" shots: `.claude/worktrees/checks/shots/owner-look/now-*.png`, git-ignored, may be gone; re-shoot from `main` with the script below).
2. **camera-feel** (`plans/free-exploration/camera-feel.md`, branch `cd-camera-feel` on origin, 3 commits): a drag-measurement script and pick hook; one turn rule for mouse and finger (π per canvas height, pivot near the target, capped step); "turn about the place's centre while it is in the middle of the view". **No report, no before/after tables, not reviewed.** Next: a worker continues on the branch: produce the before (from `main`) and after tables at body, brain and a cell level for mouse and touch, the bounds check, then report. Review the numbers and try drags yourself before merging.

## Queue after those (plans written)
- **6s5** hands and feet (`plans/whole-body/6s5-hands-feet.md`): after 6s4 merges (same skin mesh; re-check line numbers).
- **6s6** a real head round a real brain (`plans/whole-body/6s6-head.md`): sourced scalp/skull/coverings thicknesses (Crossref), after 6s5.
- Then p6-e chest organs (plan to write), remove-disease.

## Tools
- Coordinator's body shot script: `/tmp/claude-0/.../scratchpad/shoot-body.mjs` is lost with the machine. To rebuild: copy `.claude/worktrees/cd-<x>/frontend/scripts/shoot-steps.mjs` usage — `openChrome(1100, 820)`, navigate `explorerUrl(base, 'body', { still: '1' })`, hide the UI with a style tag, `window.__explorer.setCamera(pos, target)` per view (the body faces -x; front ≈ `[-260,115,30]→[0,115,0]`, back `[200,125,0]→[0,118,0]`, side3q `[-150,115,150]→[0,110,0]`, hand `[-30,78,60]→[0,74,36]`), `Page.captureScreenshot` clipped to `.bx-stage`. Run with `npx -y node@22`, `gtimeout`, `TMPDIR=.claude/worktrees/checks/chrome-tmp`.

## Running right now
Nothing. No agents, servers or Chrome. Only worktree: the main checkout. Lock set `free` in the same push.

## Loose ends
- Body text: the panel shows "You are looking at ..." and a second paragraph that overlap a little; fine for now.
- The brain card still lists disease sections (paused until remove-disease).
- Everything in `HANDOFF-hosted-coordinator-2026-12-14d.md` loose ends still stands.
