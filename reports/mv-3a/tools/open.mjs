// the visible opening (rays along the flow through the moved leaflet meshes) against `open`, and where leaflets go into the wall or a muscle
import { readFileSync } from 'node:fs';
import { createMotion } from '../../cd-mv-3a/frontend/src/lib/explorer/levels/mitralValve/motion.js';
import { cordData, leafTable } from '../../cd-mv-3a/frontend/src/lib/explorer/levels/mitralValve/motionData.js';
import { beat } from '../../cd-mv-3a/frontend/src/lib/explorer/kit/heart/beat.js';
import { warp } from '../../cd-mv-3a/frontend/src/lib/explorer/kit/heart/warp.js';
import { ringPoint } from '../../cd-mv-3a/frontend/src/lib/explorer/kit/heart/mitralRing.js';
import { collider, vertex, through } from './lib.mjs';
const D = 'REPO_ROOT/.claude/worktrees/checks/mv-3a/';
const C = JSON.parse(readFileSync(D + 'trees.json')), P = JSON.parse(readFileSync(D + 'parts.json'));
const data = cordData(C.trees, C.open), table = leafTable();
const rest = Object.fromEntries(['anterior', 'posterior'].map(n => [n, { position: new Float32Array(C.leaflets[n].position), uv: C.leaflets[n].uv, index: C.leaflets[n].index, normal: new Float32Array(C.leaflets[n].position.length) }]));
rest.cords = { position: new Float32Array(0), uv: [], normal: new Float32Array(0) };
const motion = createMotion({ motion: { ...data.motion, knots: [0, 500], period: 952 }, leafTable: table, cordRest: data.rest, cordTable: new Float32Array(data.rest.length * 2) }, rest);
const out = Object.fromEntries(Object.entries(rest).map(([n, m]) => [n, { position: m.position.slice(), normal: m.normal.slice() }]));
const meshes = () => ['anterior', 'posterior'].map(n => ({ position: out[n].position, index: rest[n].index }));
const area = s => {
  motion.apply({ ...s, ms: undefined }, out);
  const hit = collider(meshes()), ring = Array.from({ length: 360 }, (_, i) => warp(ringPoint(i / 360), s));
  const inside = (x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[2] > z) !== (b[2] > z) && x < ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2]) + a[0]) c = !c; } return c; };
  let n = 0;
  for (let x = -17; x <= 17; x += 0.5) for (let z = -20; z <= 20; z += 0.5) if (inside(x, z) && !hit([x + 0.013, 12, z + 0.007], [x + 0.013, -45, z + 0.007])) n++;
  return n * 0.0025;
};
export const into = s => {
  motion.apply({ ...s, ms: undefined }, out);
  const hit = collider(meshes()), found = [];
  for (const [name, m] of Object.entries(P)) {
    const W = new Float32Array(m.position.length), q = [0, 0, 0];
    for (let i = 0; i < W.length / 3; i++) { warp(vertex(m.position, i), s, q); W.set(q, i * 3); }
    for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) { const a = m.index[i + k], b = m.index[i + (k + 1) % 3]; if (a < b && hit(vertex(W, a), vertex(W, b))) found.push([name, ...vertex(W, a).map(x => +x.toFixed(1))]); }
  }
  return found;
};
for (const o of (process.env.OPENS || '0.72,0.76,0.8,0.84').split(',').map(Number)) {
  const s = { ...beat(504), open: o };
  const f = into(s);
  console.log('open', o, 'area', area(s).toFixed(2), 'into', f.length, [...new Set(f.map(x => x[0]))].join(), f.slice(0, 3).map(x => x.slice(1).join()).join(' / '));
}
if (process.env.AT) for (let i = 10; i < 24; i++) { const ms = i * 952 / 24, f = into(beat(ms)); if (f.length || i === 13) console.log(ms.toFixed(0), 'open', beat(ms).open.toFixed(2), 'travel', beat(ms).travel.toFixed(1), f.length, [...new Set(f.map(x => x[0]))].join(), f.slice(0, 4).map(x => x.slice(1).join()).join(' / ')); }
if (process.env.UV) for (const ms of [476, 595, 873]) { const f = into(beat(ms)); const us = {}; for (const h of f) for (const n of ['anterior', 'posterior']) { const m = rest[n]; let best = 1e9, k = -1; for (let i = 0; i < m.position.length / 3; i++) { const d = Math.hypot(...vertex(out[n].position, i).map((x, c) => x - h[c + 1])); if (d < best) { best = d; k = i; } } if (best < 1.5) { const key = `${n[0]} u${(Math.round(m.uv[k * 2] * 25) / 25).toFixed(2)} v${(Math.round(m.uv[k * 2 + 1] * 10) / 10).toFixed(1)}`; us[key] = (us[key] || 0) + 1; } } console.log(ms, JSON.stringify(us), 'x', Math.min(...f.map(h => h[1])), Math.max(...f.map(h => h[1])), 'y', Math.min(...f.map(h => h[2])), Math.max(...f.map(h => h[2])), 'z', Math.min(...f.map(h => h[3])), Math.max(...f.map(h => h[3]))); }
