// joins at 24 moments: leaflet edge -> atrium body, cord roots -> wall and muscles
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const L = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend/src/lib/explorer';
const { createMotion } = await import(L + '/levels/mitralValve/motion.js');
const { beat, BEAT } = await import(L + '/kit/heart/beat.js');
const { warp } = await import(L + '/kit/heart/warp.js');
const { surface } = await import('./surf.mjs');
const G = deserialize(readFileSync('gen.bin'));
const M = Object.fromEntries(G.meshes.map(m => [m.name, m]));
const A = Object.fromEntries(G.arrays.map(a => [a.name, a.data]));
const names = ['anterior', 'posterior', 'cords'];
const rest = Object.fromEntries(names.map(n => [n, { position: M[n].position.slice(), normal: (M[n].normal || new Float32Array(M[n].position.length)).slice(), uv: M[n].uv }]));
const motion = createMotion({ motion: G.extra.motion, leafTable: A.leafTable, cordRest: A.cordRest, cordTable: A.cordTable }, rest);
const out = Object.fromEntries(names.map(n => [n, { position: rest[n].position.slice(), normal: rest[n].normal.slice() }]));
const groups = { atrium: ['ring', 'atrium', 'curtain', 'aorta'], wall: ['wall', 'meshwork', 'footAL', 'footPM', 'cutFaces'], al: ['papillaryAL'], pm: ['papillaryPM'] };
// triangles of each group near its join only (boxes, mm)
const warped = (list, s) => surface(list.map(n => ({ index: M[n].index, position: s ? warpAll(M[n].position, s) : M[n].position })));
function warpAll(P, s) { const o = new Float32Array(P.length), q = [0, 0, 0]; for (let i = 0; i < P.length; i += 3) { warp([P[i], P[i + 1], P[i + 2]], s, q); o.set(q, i); } return o; }
const at = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
// join vertices
const edge = [];
for (const n of ['anterior', 'posterior']) for (let i = 0; i < M[n].position.length / 3; i++) if (M[n].uv[i * 2 + 1] < 0.02) edge.push([n, i]);
const roots = [];
for (let i = 0; i < M.cords.position.length / 3; i++) if (M.cords.uv[i * 2 + 1] < +(process.env.G || 2)) roots.push(['cords', i]);
const S0 = { atrium: warped(groups.atrium), wall: warped(groups.wall), al: warped(groups.al), pm: warped(groups.pm) };
const sdRoot = (S, p) => Math.min(S.wall.sd(p), S.al.sd(p), S.pm.sd(p));
const e0 = edge.map(([n, i]) => S0.atrium.sd(at(M[n].position, i))), r0 = roots.map(([n, i]) => sdRoot(S0, at(M[n].position, i)));
console.log('edge verts', edge.length, 'inside or within 0.1 at rest', e0.filter(d => d < 0.1).length, 'root verts', roots.length, 'within 0.1', r0.filter(d => d < 0.1).length);
const moments = Array.from({ length: +(process.env.N || 24) }, (_, i) => i * BEAT.period / (+(process.env.N || 24)));
for (const ms of moments) {
  const s = beat(ms); motion.apply(s, out);
  const S = { atrium: warped(groups.atrium, s), wall: warped(groups.wall, s), al: warped(groups.al, s), pm: warped(groups.pm, s) };
  let ge = 0, ce = 0, gr = 0, cr = 0, we, wr;
  edge.forEach(([n, i], k) => { if (e0[k] >= 0.1) return; const d = S.atrium.sd(at(out[n].position, i)), g = d - Math.max(0, e0[k]); if (g > ge) { ge = g; we = [M[n].uv[i * 2].toFixed(2), M[n].uv[i * 2 + 1].toFixed(3), e0[k].toFixed(2)]; } if (g > 0.1) ce++; });
  roots.forEach(([n, i], k) => { if (r0[k] >= 0.1) return; const d = sdRoot(S, at(out[n].position, i)), g = d - Math.max(0, r0[k]); if (g > gr) { gr = g; wr = [M.cords.uv[i * 2], M.cords.uv[i * 2 + 1].toFixed(1), r0[k].toFixed(2)]; } if (g > 0.1) cr++; });
  console.log(ms.toFixed(0), 'edge', ge.toFixed(2), ce, we?.join(), '| root', gr.toFixed(2), cr, wr?.join());
}
