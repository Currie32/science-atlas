# Step h4: the docs say how we work now

Part of `../PLAN-hosted.md`. Needs h1, h2 and h3 merged (it describes them). One subagent turn, under an hour. Docs only.

## Goal
A fresh Opus session on claude.ai/code, reading only the repo, works exactly as the local main session did: it plans, starts Sonnet workers in worktrees inside its machine, reviews, merges, pushes `main` (which deploys), keeps the tracker and writes handoffs, and never needs the owner's Mac.

## What to change
1. **`CLAUDE.md`** (keep it short; it points, it does not copy):
   - "Who does what": the coordinator is an Opus session on claude.ai/code (environment `science-atlas`, branch `main`); workers are `explorer-step` subagents in its own machine; the owner talks to the coordinator in the session chat.
   - "Deploys": deploying = pushing checked work to `main`; the GitHub Action (`.github/workflows/deploy.yml`) builds, deploys and runs the live check; the coordinator checks the run (`gh run list` / `gh run view` use the REST API: `gh api repos/<owner>/<repo>/actions/runs`; GraphQL `gh` commands are refused by the cloud proxy) and tells the owner in one line what went live. Never push unchecked work to `main`.
   - "Tracker": the page is https://science-atlas-32.web.app/tracker/, built from `tracker.json` with every deploy; the owner's order, notes and answers come in chat and go into `tracker.json` (order), the plans or `docs/DECISIONS.md` in the same commit.
   - "Handoffs": the `handoff` skill writes `handoffs/HANDOFF-<topic>-<date>.md`, committed and pushed; read the newest at start.
   - Cloud facts that change behaviour: the machine pauses when idle and a reclaimed one loses background jobs and subagents, so commit every working part and push `main` after each merge; `gtimeout` is linked to `timeout` by the start hook; `CHROME=/usr/bin/google-chrome` if the environment did not set it; the clone starts on a `claude/...` branch: check out `main` first.
   - The owner's standing preferences that today live only in the main session's local memory (move them in, in one or two lines each, without duplicating what CLAUDE.md already says): hand slow or parallel jobs (check runs, shot runs, side reviews) to subagents and keep the coordinator for planning, reviewing and merging; commit before long checks; remove a worktree after its merge, keep the branch; steps the owner must do are a numbered checklist with exact labels checked against docs; medicines and disease layers paused (already there: keep).
2. **`docs/WORKFLOW.md`**: rewrite "Deploying" (one paragraph, no duplicate: today it has two overlapping rule paragraphs), "Tracker" (no Artifact publish; `tracker:sync` checks; the page on the site), "Headless runs" (`gtimeout` works hosted via the shim); fix paths that lack `frontend/`; the ports table says odd ports 5233-5249 only.
3. **`docs/CLOUD.md`**: from "running one step hosted" to "the hosted coordinator": the owner's checklist (environment, the Firebase secret already done by then), the starter prompt for a coordinator session, what the start hook does (with `[cloud-start]` lines and the trial's timings: npm ci ~10 s, cold bake ~55 s, dev server < 2 s, label checker 1.5-3 min per place per size), a first-minute self-check (`echo $CHROME`, one `curl -sI https://api.crossref.org/works?rows=0`, `git push --dry-run origin HEAD:refs/heads/check-push` then nothing), what is lost when the machine is reclaimed. Keep the "single hosted step" route as a short section (it still works).
4. **`docs/CHECKS.md`**: the baseline shot store does not exist on a fresh machine: say how a step gets its "before" shots hosted (shoot before and after in the same session; or `baseline.mjs update` once per session when several steps need it, ~14 min).
5. **`.claude/agents/explorer-step.md`**: the worker may be running in a cloud machine: `gtimeout`/`CHROME` as above; everything else unchanged.
6. **`docs/DECISIONS.md`**: 2026-12-13 entry: all development hosted (option B), the tracker on the site, deploys by GitHub Action, handoffs committed; why (the owner wants nothing to depend on the Mac).
7. **The scheduled coordinator** (owner, 13 Dec: a cloud scheduled task starts a coordinator session **every 5 hours** (changed from 6 the same day); the main session sets the schedule up after h4 and one or two coordinator runs started by hand with `claude --cloud`). Write its rules in CLOUD.md and its prompt (short: read CLAUDE.md, CLOUD.md, the newest handoff; follow the run rules): **one coordinator at a time** (a run starts by checking for a marker, e.g. a `coordinator` entry in tracker.json `now` with a start time, or an open `coordinator-lock` branch, and exits if another run is under 5 hours old; it clears the marker at the end); **owner decisions are never guessed** (add a question to tracker.json `questions`, work on something else or stop); **at most three small steps per run**, no long agents started late; each run ends merged, pushed (so deployed and the Action's run checked), the tracker updated and a handoff committed, with nothing running; the owner's answers arrive in a session's chat or in `questions` answers written in by a coordinator.
8. **`plans/PLAN-science-atlas-repo.md`**: M5 done (trial merged 13 Dec), pointing to `PLAN-hosted.md`.

## Files it may touch
`CLAUDE.md`, `frontend/src/lib/explorer/docs/{WORKFLOW,CLOUD,CHECKS,DECISIONS}.md`, `.claude/agents/explorer-step.md`, `frontend/src/lib/explorer/plans/PLAN-science-atlas-repo.md`. Nothing else.

## Acceptance
- A cold read: give a fresh Haiku or Sonnet subagent only the repo and the question "you are the coordinator in a cloud session: what do you do first, how do you deploy, where is the tracker, where do handoffs go, what do you tell the owner after a deploy?" Its answers match this plan. Include its answers in the report.
- `grep` the changed files for `/Users/`, `davidcurie`, `@gmail`, `Artifact tool`, `claude.ai/artifact`: none left (except DECISIONS history, which may mention the old page).
- `npm run tracker:sync -- --check` passes (plan links intact).
- Dropped: everything else (docs only).

## Rules
The brief rules (the explorer-step agent type has them). Port 5245. Stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy.
