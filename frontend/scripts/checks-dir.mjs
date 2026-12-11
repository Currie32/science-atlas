// The checks folder (git-ignored): heavy.lock, chrome-tmp/, shots/, tracker/, handoffs.
// checksDir() is <main checkout>/.claude/worktrees/checks: the main checkout is the parent of the shared git dir, so the answer is
// the same from the main checkout and from every step worktree. HEAVY_CHECKS_DIR overrides it. With no git repo it falls back to
// the checks folder beside the worktree folders (three levels above this script).
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

export function checksDir(env = process.env) {
  if (env.HEAVY_CHECKS_DIR) return env.HEAVY_CHECKS_DIR;
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim();
    if (common) return join(dirname(common), '.claude', 'worktrees', 'checks');
  } catch { /* no git: fall through */ }
  return resolve(HERE, '..', '..', '..', 'checks');
}
