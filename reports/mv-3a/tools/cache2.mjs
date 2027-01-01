import { writeFileSync } from 'node:fs';
import { serialize } from 'node:v8';
const L = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend/src/lib/explorer/levels/mitralValve';
const { generate } = await import(L + '/bake.js');
let t = performance.now();
const G = generate();
console.log('generate', ((performance.now() - t) / 1000).toFixed(0), 's');
writeFileSync('gen.bin', serialize({ meshes: G.meshes, arrays: G.arrays, extra: G.extra }));
