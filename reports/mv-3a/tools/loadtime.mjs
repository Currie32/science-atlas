// node (via run.sh) loadtime.mjs : where the time of the beat's load-time work goes (keepOffBeating against keepOff as baked); needs gen.bin
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const L = 'REPO_ROOT/frontend/src/lib/explorer';
const K = await import(L + '/levels/mitralValve/keepOff.js');
const { createMotion } = await import(L + '/levels/mitralValve/motion.js');
const G = deserialize(readFileSync('gen.bin'));
const rest = Object.fromEntries(G.meshes.filter(m => K.FINE.includes(m.name)).map(m => [m.name, { position: m.position, normal: m.normal ?? new Float32Array(m.position.length), uv: m.uv }]));
const pos = Object.fromEntries(G.meshes.map(m => [m.name, m.position]));
for (let r = 0; r < 2; r++) {
  let t = performance.now();
  const motion = createMotion({ motion: G.extra.motion, ...Object.fromEntries(G.arrays.map(a => [a.name, a.data])) }, rest);
  const a = performance.now() - t; t = performance.now();
  K.keepOff(K.FINE.map(n => pos[n]), Object.keys(pos).filter(n => !K.FINE.includes(n)).map(n => pos[n]));
  const b = performance.now() - t; t = performance.now();
  K.keepOffBeating(pos, motion, rest);
  console.log('createMotion', a.toFixed(0), 'ms; keepOff as baked', b.toFixed(0), 'ms; keepOffBeating', (performance.now() - t).toFixed(0), 'ms');
}
