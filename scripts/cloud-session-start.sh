#!/usr/bin/env bash
# SessionStart hook for hosted sessions (claude.ai/code, `claude --cloud`): installs, bakes the level packages, makes the checks folder.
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

cd "$ROOT/frontend"

if [ ! -d node_modules ]; then
  echo "[cloud-start] npm ci"
  npm ci --no-audit --no-fund
else
  echo "[cloud-start] node_modules present, skipping npm ci"
fi

echo "[cloud-start] bake:levels (level packages are git-ignored)"
npm run bake:levels

echo "[cloud-start] checks folder"
mkdir -p "$ROOT/.claude/worktrees/checks/chrome-tmp"
echo "[cloud-start] done"
