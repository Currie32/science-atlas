import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

// vite.config.js stays untouched (the main checkout has local edits to it). Threads use much less memory than the default
// forks. Four workers, one per core of the hosted machine (31 Dec 2026; two before: docs/CHECKS.md has the measurements); the heavy-job
// lock keeps it to one such run at a time. Test files that need forks (WASM, workers, global state) would go in test.poolMatchGlobs.
// isolate: false was tried (step w1, docs/CHECKS.md): it passes but uses about 40% more memory than this, so it is left off.
export default mergeConfig(viteConfig, defineConfig({
  test: {
    pool: 'threads',
    maxWorkers: 4,
  },
}));
