# M5 step 1: this repo's CLAUDE.md

Part of `../PLAN-science-atlas-repo.md` (M5, "the workflow moves"). Docs only. One subagent turn, well under an hour. Hosted agents are a later M5 step.

## Goal
A `CLAUDE.md` at the repository root that any Claude session (local now, hosted later) reads first, so a fresh session works by the owner's rules without a handoff. Short: aim for 80 to 140 lines. It **points** to the detailed docs instead of copying them.

Contents, in this order:
1. **What this is**: the Science Atlas / Body Explorer in two or three sentences; the live site https://science-atlas-32.web.app; where the explorer code and its docs live (`frontend/src/lib/explorer/`, `docs/`, `plans/`, `SPEC.md`, `ROADMAP.md`, `tracker.json`).
2. **Read first**: `docs/WORKFLOW.md`, `docs/CHECKS.md`, `docs/ADDING-A-LEVEL.md`, `SPEC.md` (the sections the explorer-step agent reads), `docs/DECISIONS.md`, the newest handoff in `.claude/worktrees/checks/` if there is one.
3. **Who does what**: the main session plans, briefs, reviews, merges and deploys; Sonnet subagents (`.claude/agents/explorer-step.md`) write code, one per worktree; small, easy jobs can go to Haiku. Run independent steps in parallel (2 to 3). Small steps: one step plan per agent (`plans/<topic>/<step>.md` with goal, files, acceptance, Numbers checked, rules).
4. **Layout and ports**: main checkout on `main` = integration, port 5231; step worktrees via `scripts/new-step.sh <step> <port>` (odd ports 5233–5249); never 5173, 5198, 5203.
5. **Hard rules** (one line each): no `npm install` without the owner's OK, and only in the main checkout's `frontend/`; never `git add -A` / `git add .`, never a bare `git stash`; commit with `git -c core.hooksPath=/dev/null commit`; heavy jobs (bake, build, full vitest, headless Chrome) one at a time through `npm run heavy --`; one background wait command, never sleep loops; nothing in `/tmp`; Node 22 and `gtimeout` for headless scripts; remove worktrees after merging (keep branches).
6. **Checks**: test only what a change can break; cheapest check per risk; the full `check:explorer` once after a merge, never repeated on unchanged code; say which checks were dropped and why.
7. **Content rules**: very realistic (like EM/tomography and real tissue), own geometry only, true size, zooming feels continuous (child levels show the same object, shared generators and palette), complete detail wherever the camera can go, levels change only by a button, every fact sourced (`src/knowledge/sources.json`, never invent a source or id), plain words. Disease layers and medicines are paused until the owner asks.
8. **Deploys**: standing OK to deploy finished, checked explorer work to `science-atlas-32` (command and live check: `docs/WORKFLOW.md` "Deploying"); checker/doc-only changes need no deploy; tell the owner in one line what went live. M4 (the daves-world redirect) is skipped until the owner asks. Never touch `/Users/davidcurie/Projects/daves-world`.
9. **Tracker**: `tracker.json` + `npm run tracker:step`; the owner's order, notes and answers live in the published tracker's store; read them before choosing work.
10. **Handoffs**: write one at a break point or late in a long session, only when nothing is running in the background.

Facts must match the repo as it is now: check each path and command you cite exists (`ls`, `grep`). Where `docs/WORKFLOW.md` already says it, link it and keep the line short. No personal names or emails.

Also: in `../PLAN-science-atlas-repo.md`, add a short "State" note under M5 that step 1 (CLAUDE.md) is done on this branch and what is left (hosted agents: cloud session-start hook, `$CHROME`, bake on start, agents push `cd-<step>` branches with `reports/<step>.md`).

## Files it may touch
- New: `CLAUDE.md` (repository root).
- Edit: `frontend/src/lib/explorer/plans/PLAN-science-atlas-repo.md` (the M5 state note only).

## Acceptance
- Every path in `CLAUDE.md` exists (list them and the `ls` result in the report).
- Nothing in it contradicts `docs/WORKFLOW.md` (say so explicitly in the report, and list any contradiction you found in WORKFLOW.md itself rather than fixing it).
- Line count reported.
- Dropped: every code check (docs only).

## Numbers checked (11 December 2026)
- No `CLAUDE.md` exists in the repo today (root or `frontend/`). `.claude/agents/explorer-step.md`, `scripts/new-step.sh`, `.claude/settings.json` exist.

## Rules
Work only in your worktree; don't touch the main checkout or other worktrees; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit` with your own model's `Co-Authored-By` line; don't merge, push or deploy.
