#!/usr/bin/env bash
# Create a worktree for one explorer step: .claude/worktrees/cd-<step> on branch cd-<step>, from main (the main checkout is the integration checkout).
# Usage: scripts/new-step.sh <step> <port>      (runs from anywhere in the repo)
# It does not bake: it links the main checkout's level packages, and prints the bake command (bakes only what the step changed), to run under the lock.
set -euo pipefail

if [ $# -ne 2 ]; then echo "usage: scripts/new-step.sh <step> <port>" >&2; exit 2; fi
step=$1; port=$2
case "$step" in *[!A-Za-z0-9._-]*|'') echo "new-step: bad step name '$step' (letters, digits, . _ - only)" >&2; exit 2;; esac
case "$port" in *[!0-9]*|'') echo "new-step: port must be a number" >&2; exit 2;; esac

# the main checkout is the parent of the shared git dir, from any worktree
common=$(git rev-parse --path-format=absolute --git-common-dir)
root=$(dirname "$common")
wt="$root/.claude/worktrees/cd-$step"
branch="cd-$step"

if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "new-step: port $port is in use:" >&2; lsof -nP -iTCP:"$port" -sTCP:LISTEN >&2; exit 1
fi
if [ -e "$wt" ]; then echo "new-step: $wt already exists" >&2; exit 1; fi
if git -C "$root" show-ref --verify --quiet "refs/heads/$branch"; then echo "new-step: branch $branch already exists" >&2; exit 1; fi

git -C "$root" worktree add -b "$branch" "$wt" main
cd "$wt/frontend"
ln -s ../../../../frontend/node_modules node_modules      # shared dependencies (the main checkout's; npm install runs only there, with the owner's OK)
[ -e node_modules/.bin ] || { echo "new-step: $wt/frontend/node_modules does not resolve (is the main checkout's frontend/node_modules installed?)" >&2; exit 1; }
[ -f "$root/frontend/.env.local" ] && ln -s ../../../../frontend/.env.local .env.local   # only if the main checkout has one (the explorer reads no env)

# Level packages: link every package folder of the main checkout (content-hashed, so sharing is safe) and copy its input-hash
# cache, so the step bakes only the levels its own change touches. One link per package folder (not the levels/ folder itself):
# a bake of the step then writes new folders in the worktree and, when it replaces a level's old folder, removes only the link.
src="$root/frontend/public/explorer/levels"
dst="$wt/frontend/public/explorer/levels"
mkdir -p "$dst"
linked=0
if [ -d "$src" ]; then
  for d in "$src"/*/; do
    [ -f "${d}manifest.json" ] || continue
    ln -s "${d%/}" "$dst/$(basename "$d")"; linked=$((linked+1))
  done
  [ -f "$src/.input-hashes.json" ] && cp "$src/.input-hashes.json" "$dst/.input-hashes.json"
fi

cat <<MSG

worktree: .claude/worktrees/cd-$step   ($wt)
branch:   $branch
port:     $port   (npx vite --port $port --strictPort --host 127.0.0.1; step ports are odd, 5233 to 5249; 5231 is the main checkout's server)
Level packages are not committed: $linked linked from the main checkout (shared, content-hashed). Bake what your change touches, under the lock, from the worktree's frontend/:
  cd .claude/worktrees/cd-$step/frontend && npm run heavy -- npm run bake:levels
For the brief: step plan path, worktree, port.
MSG
