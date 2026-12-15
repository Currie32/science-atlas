// Fits the skull's outer surface (HEAD_SH in src/lib/explorer/kit/body.js) to the built brain (step 6s6).
// Usage: node scripts/fit-head.mjs [--write]   (prints the coefficients; --write puts them into kit/body.js)
//
// The skull and scalp surface is the brain's outer surface offset by the sourced covering (kit/body.js headCover, coveringAt): the surface of the union
// of spheres of that radius round every vertex of the built brain (kit/brain.js brainGeometry low: the cortex and the cerebellum, both hemispheres), seen as a radius from the middle
// of the brain's box in each direction. That radius is then expressed as real spherical harmonics up to degree SH_L, which rounds it into a skull's
// smooth form; the series is lifted wherever it falls under the offset surface, so that the brain is always covered by at least the sourced thickness.
import fs from 'node:fs';
import { brainGeometry, CEREBELLUM_AT } from '../src/lib/explorer/kit/brain.js';
import { FIG, BRAIN_UNITS, BRAIN_CM_PER_UNIT, headCover, coveringAt, shBasis, SH_L } from '../src/lib/explorer/kit/body.js';

const N = (SH_L + 1) * (SH_L + 2) / 2, cmu = BRAIN_CM_PER_UNIT, bu = BRAIN_UNITS;
const mid = [(bu.min[0] + bu.max[0]) / 2 * cmu, (bu.min[1] + bu.max[1]) / 2 * cmu, 0];
const half = [(bu.max[0] - bu.min[0]) / 2 * cmu, (bu.max[1] - bu.min[1]) / 2 * cmu, bu.max[2] * cmu];
const cover = headCover(FIG);

// the brain's vertices (the cortex of both hemispheres), relative to the middle of the box, with the covering at each
const D = brainGeometry({ detail: 'low' });
const Q = [];
const take = (pos, off) => {
  for (let i = 0; i < pos.length; i += 3) {
    const q = [(pos[i] + off[0]) * cmu - mid[0], (pos[i + 1] + off[1]) * cmu - mid[1], (pos[i + 2] + off[2]) * cmu];
    const t = coveringAt(cover, q[0], q[1], q[2], half);
    Q.push([q[0], q[1], q[2], t], [q[0], q[1], -q[2], t]);
  }
};
for (const l of Object.values(D.lobes)) take(l.position, [0, 0, 0]);
take(D.cerebellum.position, CEREBELLUM_AT);   // the cerebellum lies under the occipital lobe, behind the brainstem; its covering is the one of the back and the base


// directions: a Fibonacci sphere
const M = 6000, dirs = [];
for (let i = 0; i < M; i++) { const y = 1 - 2 * (i + 0.5) / M, r = Math.sqrt(1 - y * y), p = Math.PI * (1 + Math.sqrt(5)) * i; dirs.push([r * Math.cos(p), y, r * Math.sin(p)]); }
const offsetRadius = d => {   // the surface of the union of spheres (radius t) round the vertices, along the ray from the middle
  let best = 0;
  for (const q of Q) {
    const tq = q[0] * d[0] + q[1] * d[1] + q[2] * d[2], h2 = q[3] * q[3] - (q[0] * q[0] + q[1] * q[1] + q[2] * q[2] - tq * tq);
    if (h2 >= 0) { const v = tq + Math.sqrt(h2); if (v > best) best = v; }
  }
  return best;
};
const Rout = dirs.map(offsetRadius);
const B = dirs.map(d => Float64Array.from(shBasis(d[0], d[1], d[2])));

function solve(target) {
  const A = Array.from({ length: N }, () => new Float64Array(N + 1));
  for (let k = 0; k < M; k++) for (let i = 0; i < N; i++) { const bi = B[k][i]; for (let j = i; j < N; j++) A[i][j] += bi * B[k][j]; A[i][N] += bi * target[k]; }
  for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) A[i][j] = A[j][i];
  for (let i = 0; i < N; i++) A[i][i] += 1e-9;
  for (let c = 0; c < N; c++) {   // gaussian elimination
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = c + 1; r < N; r++) { const f = A[r][c] / A[c][c]; for (let j = c; j <= N; j++) A[r][j] -= f * A[c][j]; }
  }
  const x = new Float64Array(N);
  for (let r = N - 1; r >= 0; r--) { let s = A[r][N]; for (let j = r + 1; j < N; j++) s -= A[r][j] * x[j]; x[r] = s / A[r][r]; }
  return x;
}
const evalAt = (x, b) => { let r = 0; for (let i = 0; i < N; i++) r += x[i] * b[i]; return r; };

let target = Rout.slice(), x = solve(target), worst = 0;
for (let it = 0; it < 60; it++) {
  worst = 0; const fit = B.map(b => evalAt(x, b));
  for (let k = 0; k < M; k++) { const def = Rout[k] - fit[k]; if (def > worst) worst = def; target[k] += Math.max(0, def) * 1.5 + 0.0005; }
  if (worst < 0.0005) break;
  x = solve(target);
}
const fit = B.map(b => evalAt(x, b));
let under = 0, over = 0, sumOver = 0;
for (let k = 0; k < M; k++) { const d = fit[k] - Rout[k]; if (d < under) under = d; if (d > over) over = d; sumOver += Math.max(0, d); }
// the steepest slope of the surface to a sphere about the middle: |grad_S R| / R, by small steps in two tangent directions
let slope = 0;
for (let k = 0; k < M; k += 3) {
  const d = dirs[k], e = 0.01;
  const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let t1 = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]; const l1 = Math.hypot(...t1); t1 = t1.map(v => v / l1);
  const t2 = [d[1] * t1[2] - d[2] * t1[1], d[2] * t1[0] - d[0] * t1[2], d[0] * t1[1] - d[1] * t1[0]];
  const R = (u) => { const l = Math.hypot(...u); const w = u.map(v => v / l); return evalAt(x, shBasis(w[0], w[1], w[2])); };
  const R0 = evalAt(x, B[k]);
  const g1 = (R(d.map((v, i) => v + e * t1[i])) - R(d.map((v, i) => v - e * t1[i]))) / (2 * e), g2 = (R(d.map((v, i) => v + e * t2[i])) - R(d.map((v, i) => v - e * t2[i]))) / (2 * e);
  slope = Math.max(slope, Math.hypot(g1, g2) / R0);
}
console.log(`deficit before lift ${worst.toFixed(4)} cm; fit minus offset surface: lowest ${under.toFixed(4)}, highest ${over.toFixed(3)}, mean excess ${(sumOver / M).toFixed(3)} cm; steepest slope ${slope.toFixed(3)} (sqrt(1+s^2) = ${Math.sqrt(1 + slope * slope).toFixed(3)})`);
let rmin = 1e9, rmax = 0; for (const r of fit) { rmin = Math.min(rmin, r); rmax = Math.max(rmax, r); }
console.log(`radius ${rmin.toFixed(2)} .. ${rmax.toFixed(2)} cm`);
const text = '[' + Array.from(x, v => +v.toFixed(5)).join(', ') + ']';
console.log(text);
if (process.argv.includes('--write')) {
  const f = new URL('../src/lib/explorer/kit/body.js', import.meta.url), s = fs.readFileSync(f, 'utf8');
  const out = s.replace(/export const HEAD_SH = \[[^\]]*\];/, `export const HEAD_SH = ${text};`);
  if (out === s) console.log('unchanged'); else fs.writeFileSync(f, out);
}
