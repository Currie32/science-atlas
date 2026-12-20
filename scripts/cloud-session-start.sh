#!/usr/bin/env bash
# SessionStart hook for hosted sessions (claude.ai/code, `claude --cloud`): installs, bakes the level packages, makes the checks folder (chrome-tmp, logs) and unshallows a shallow clone.
# Does nothing locally. See frontend/src/lib/explorer/docs/CLOUD.md.
set -euo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0

ROOT="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"

# gtimeout is the macOS name the docs use; on Linux it is plain timeout
if ! command -v gtimeout >/dev/null 2>&1 && command -v timeout >/dev/null 2>&1; then
  if ln -sf "$(command -v timeout)" /usr/local/bin/gtimeout 2>/dev/null; then :
  else mkdir -p "$HOME/.local/bin" && ln -sf "$(command -v timeout)" "$HOME/.local/bin/gtimeout"; fi
  echo "[cloud-start] gtimeout -> timeout"
fi
if [ -z "${CHROME:-}" ] && [ -x /usr/bin/google-chrome ]; then
  echo "[cloud-start] CHROME not set: use CHROME=/usr/bin/google-chrome"
fi

# a fresh cloud clone can be shallow; merging and `git pull` need the whole history
if [ "$(git -C "$ROOT" rev-parse --is-shallow-repository 2>/dev/null)" = "true" ]; then
  echo "[cloud-start] shallow clone: git fetch --unshallow origin"
  if git -C "$ROOT" fetch --unshallow origin; then echo "[cloud-start] unshallowed"
  else echo "[cloud-start] WARNING: unshallow failed; run it by hand before merging"; fi
else
  echo "[cloud-start] full clone, no unshallow needed"
fi

cd "$ROOT/frontend"

if [ ! -d node_modules ]; then
  echo "[cloud-start] npm ci"
  npm ci --no-audit --no-fund
else
  echo "[cloud-start] node_modules present, skipping npm ci"
fi

echo "[cloud-start] bake:levels (level packages are git-ignored)"
npm run bake:levels

echo "[cloud-start] checks folder (chrome-tmp, logs)"
mkdir -p "$ROOT/.claude/worktrees/checks/chrome-tmp" "$ROOT/.claude/worktrees/checks/logs"
echo "[cloud-start] done"
