# Step h1: the rules travel with the repo

Part of `../PLAN-hosted.md`. One subagent turn, under an hour. No change to the site.

## Why
Hosted sessions load only what is in the repo. Today the handoff skill (`~/.claude/skills/handoff/SKILL.md`) and its reminder hook (`~/.claude/hooks/handoff-reminder.py`, wired in `~/.claude/settings.json`) live in the owner's home folder, handoffs go to the git-ignored `.claude/worktrees/checks/`, and the docs' `gtimeout` does not exist on Linux.

## What to build
1. **`.claude/skills/handoff/SKILL.md`**: a copy of `~/.claude/skills/handoff/SKILL.md` (read it from disk), adapted:
   - handoffs are written to `handoffs/HANDOFF-<topic>-<YYYY-MM-DD>.md` at the repo root and **committed and pushed** (the machine can be reclaimed); in a public repo, so no home paths, names, emails, tokens or private links in them;
   - "running things" includes subagents and background jobs that a reclaimed cloud machine would lose: write a handoff only when nothing runs (as now);
   - nothing else changes in substance. Keep its frontmatter `name: handoff`.
2. **`scripts/hooks/handoff-reminder.py`**: a copy of `~/.claude/hooks/handoff-reminder.py`, with its state folder under the checks folder (`.claude/worktrees/checks/hook-state/`, found from `CLAUDE_PROJECT_DIR`) instead of `~/.claude/hooks/state`. It runs **only when `CLAUDE_CODE_REMOTE=true`** (locally the owner's own copy already fires; two reminders would be noise). Wire it in `.claude/settings.json` to `UserPromptSubmit` and `PostToolUse` like the user-level one (read that file for the exact entries), keeping every existing hook.
3. **`handoffs/README.md`**: one paragraph: what the folder is, the naming, "newest file wins", no private details (public repo).
4. **`scripts/hooks/session-start.mjs`**: "newest handoff" looks in `handoffs/` first, then the old checks folder; prints the path relative to the repo root.
5. **`scripts/cloud-session-start.sh`**: before the other stages, if `gtimeout` is missing and `timeout` exists, link it (`ln -sf "$(command -v timeout)" /usr/local/bin/gtimeout`, or `~/.local/bin` on `PATH` if not root); print `[cloud-start] gtimeout -> timeout`. If `CHROME` is unset and `/usr/bin/google-chrome` exists, say so in one line (`[cloud-start] CHROME not set: use CHROME=/usr/bin/google-chrome`); a hook cannot set the session's environment, so don't try.

## Files it may touch
New: `.claude/skills/handoff/SKILL.md`, `scripts/hooks/handoff-reminder.py`, `handoffs/README.md`. Edit: `.claude/settings.json`, `scripts/hooks/session-start.mjs`, `scripts/cloud-session-start.sh`. Not CLAUDE.md or any doc (step h4).

## Acceptance
- `python3 scripts/hooks/handoff-reminder.py` with a fake hook input (a small transcript file with a usage record above 250 k tokens, in the checks folder): prints the reminder JSON once with `CLAUDE_CODE_REMOTE=true`, nothing on a second call, nothing without the variable.
- `node scripts/hooks/session-start.mjs` prints the newest handoff from `handoffs/` when one exists (test with a throwaway file you then delete), else from the checks folder.
- `bash -n scripts/cloud-session-start.sh`; run it with `CLAUDE_CODE_REMOTE` unset: exits 0 doing nothing.
- `.claude/settings.json` is valid JSON with every earlier hook still there (`node -e` parse and print the hook commands).
- `grep` the new files for `/Users/`, the owner's login name, `@gmail`: none.
- Dropped: vitest, build, browser (no app code).

## Rules
The brief rules (the explorer-step agent type has them). Port 5245 (no server needed). Stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy.
