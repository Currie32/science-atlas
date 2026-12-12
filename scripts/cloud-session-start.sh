#!/usr/bin/env bash
# SessionStart hook for hosted sessions (claude.ai/code, `claude --cloud`): installs, bakes the level packages, makes the checks folder.
# Does nothing locally. See frontend/src/lib/explorer/docs/CLOUD.md.
set -euo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0

ROOT="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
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
