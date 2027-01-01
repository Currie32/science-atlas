import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const L = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend/src/lib/explorer';
const { beat } = await import(L + '/kit/heart/beat.js');
const { warp } = await import(L + '/kit/heart/warp.js');
const G = deserialize(readFileSync('gen.bin'));
const names = ['wall', 'meshwork', 'footAL', 'footPM', 'cutFaces', 'papillaryAL', 'papillaryPM', 'ring', 'atrium', 'curtain', 'aorta'];
const h = 0.01;
for (const t of [0, 150, 324, 424, 504, 760]) {
  const s = beat(t);
  const res = [];
  for (const m of G.meshes.filter(m => names.includes(m.name))) {
    let lo = 9, hi = 0, neg = 0, w;
    for (let i = 0; i < m.position.length; i += 9) {
      const p = [m.position[i], m.position[i + 1], m.position[i + 2]], a = warp(p, s);
      const J = [0, 1, 2].map(k => { const q = p.slice(); q[k] += h; return warp(q, s).map((x, c) => (x - a[c]) / h); });
      const [x, y, z] = J;
      const det = x[0] * (y[1] * z[2] - y[2] * z[1]) - y[0] * (x[1] * z[2] - x[2] * z[1]) + z[0] * (x[1] * y[2] - x[2] * y[1]);
      if (det < lo) { lo = det; w = p.map(v => v.toFixed(1)).join(); }
      hi = Math.max(hi, det); if (det < 0.15) neg++;
    }
    res.push(`${m.name} ${lo.toFixed(2)}..${hi.toFixed(2)}${neg ? ' low:' + neg + ' at ' + w : ''}`);
  }
  console.log(t, res.join(' | '));
}
