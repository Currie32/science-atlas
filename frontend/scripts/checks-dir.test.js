// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksDir } from './checks-dir.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

describe('checksDir', () => {
  it('HEAVY_CHECKS_DIR wins', () => {
    expect(checksDir({ HEAVY_CHECKS_DIR: '/x/y' })).toBe('/x/y');
  });
  it('without it, is <main checkout>/.claude/worktrees/checks, found from the git common dir', () => {
    const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: HERE, encoding: 'utf8' }).stdout.trim();
    expect(checksDir({})).toBe(join(dirname(common), '.claude', 'worktrees', 'checks'));
  });
  it('is an absolute path ending in worktrees/checks', () => {
    expect(checksDir({})).toMatch(/^\/.*\/\.claude\/worktrees\/checks$/);
  });
});
