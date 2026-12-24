// Bakes the level packages (src/lib/explorer/levels/<id>/bake.js -> public/explorer/levels/<id>.<hash>/ and levels.json).
// A level is baked only when the hash of its inputs changed or its directory is missing; --force bakes all.
// Run with vite-node (the generators are ES modules that import three.js):  npm run bake:levels [-- --force] [--verbose]
// It prints one line (the levels it baked and their package folders); --verbose, or a failed bake, adds a line per level.
import { bakeAll } from '../src/lib/explorer/levels/bake.js';

const force = process.argv.includes('--force');
const t0 = Date.now();
const lines = [];
const done = await bakeAll({ force, log: process.argv.includes('--verbose') ? console.log : l => lines.push(l) })
  .catch(e => { for (const l of lines) console.log(l); throw e; });
const baked = done.filter(d => !d.skipped);
console.log(`levels: ${baked.length} baked, ${done.length - baked.length} up to date (${((Date.now() - t0) / 1000).toFixed(1)} s)${baked.length ? `: ${baked.map(d => d.entry.dir).join(', ')}` : ''}`);
