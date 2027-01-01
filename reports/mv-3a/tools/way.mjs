import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const L = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend/src/lib/explorer';
const K = await import(L + '/levels/mitralValve/keepOff.js');
const { createMotion } = await import(L + '/levels/mitralValve/motion.js');
const G = deserialize(readFileSync('gen.bin'));
const rest = Object.fromEntries(G.meshes.filter(m => K.FINE.includes(m.name)).map(m => [m.name, { position: m.position, normal: m.normal ?? new Float32Array(m.position.length), uv: m.uv }]));
const motion = createMotion({ motion: G.extra.motion, ...Object.fromEntries(G.arrays.map(a => [a.name, a.data])) }, rest);
const t0 = performance.now();
const d = K.keepOffBeating(Object.fromEntries(G.meshes.map(m => [m.name, m.position])), motion, rest);
console.log('build', (performance.now() - t0).toFixed(0), 'ms');
const sd = p => d({ x: p[0], y: p[1], z: p[2] });
const line = (a, b) => { let m = 1e9; for (let k = 0; k <= 40; k++) { const f = k / 40; m = Math.min(m, sd(a.map((v, i) => v + (b[i] - v) * f))); } return m; };
console.log('old way', line([-70, -52, 26], [0, -60, 0]).toFixed(2), 'end', sd([0, -60, 0]).toFixed(1));
const best = [];
for (let y1 = -80; y1 <= -30; y1 += 4) for (let y2 = -70; y2 <= -40; y2 += 5) for (let z2 = -8; z2 <= 8; z2 += 4) for (let z1 = 14; z1 <= 40; z1 += 6) { const m = line([-70, y1, z1], [0, y2, z2]); if (m > -1) best.push([m, [-70, y1, z1], [0, y2, z2]]); }
best.sort((a, b) => b[0] - a[0]);
console.log(best.length, best.slice(0, 3));
