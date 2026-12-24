// Fits the skull's outer surface (HEAD_SH in src/lib/explorer/kit/body/head.js) to the built brain (step 6s6).
// Usage: node scripts/fit-head.mjs [--write]   (prints the coefficients; --write puts them into kit/body/head.js)
//
// The skull and scalp surface is the brain's outer surface offset by the sourced covering (kit/body.js headCover, coveringAt): the surface of the union
// of spheres of that radius round every vertex of the built brain (kit/brain.js brainGeometry low: the cortex and the cerebellum, both hemispheres), seen as a radius from the middle
// of the brain's box in each direction. That radius is then expressed as real spherical harmonics up to degree SH_L, which rounds it into a skull's
// smooth form; the series is lifted wherever it falls under the offset surface, so that the brain is always covered by at least the sourced thickness.
// Step 6s30: the skull is also kept from being wider than it need be. The series is a least-squares fit, which swings over the offset surface by 0.1 to 0.2 cm at the sides
// (the offset surface is lumpy where the lobes meet and a degree 10 series cannot follow it): that is slack, not a sourced tissue. So the fit has two limits, both held by a
// penalty (a semi-smooth Newton iteration: a limit that is broken gets a heavy weight and a target on the limit, the rest of the points keep their weight 1 and the
// offset surface as target): above, the offset surface (the covering); below, a half breadth cap, the survey's head breadth over 2 (figures/body.json headBreadth, gordon-2014)
// or, when the sourced coverings round the brain are wider than that, the offset surface's own half breadth and 0.01 cm (0.02 until 6s39). The covering is never thinned: the lift at the end is the hard limit.
import fs from 'node:fs';
import { brainGeometry, CEREBELLUM_AT } from '../src/lib/explorer/kit/brain.js';
import { FIG, BRAIN_UNITS, BRAIN_CM_PER_UNIT, headCover, coveringAt, shBasis, SH_L } from '../src/lib/explorer/kit/body.js';

const N = (SH_L + 1) * (SH_L + 2) / 2, cmu = BRAIN_CM_PER_UNIT, bu = BRAIN_UNITS;
const mid = [(bu.min[0] + bu.max[0]) / 2 * cmu, (bu.min[1] + bu.max[1]) / 2 * cmu, 0];
const half = [(bu.max[0] - bu.min[0]) / 2 * cmu, (bu.max[1] - bu.min[1]) / 2 * cmu, bu.max[2] * cmu];
// Step 6s39: SMOOTH weighs each harmonic of degree l by (l (l + 1))^2, the squared bending of that harmonic on the sphere. Without it the series rang where the new cortex (6s38: flat on top, its front low)
// is followed: a shallow hollow on the front of the vault, 3 degrees per cm. The covering (and, below, the scalp) stays the hard limit (the lift at the end). 0.3 (0.1 first): with the scalp target the
// stiffer series overshoots least at the top front (0.19 cm at most; 0.33 with 0.1).
const cover = headCover(FIG), CAP_SLACK = 0.01, SMOOTH = 0.3;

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

// Step 6s39: over the upper side of the head and at the top front the skin follows the scalp of the MNI152 2009c average head (fonov-2011), where that is farther out than the brain plus its covering: the skin is
// what is seen, a direct measurement of it wins over the sum of layer thicknesses (each measured at one point, none over the upper side), and with the coverings alone the crown was 0.5 cm narrower on each side
// than the average head, pointed like an egg. Measured from the volume (TemplateFlow), 22 Dec 2026: the scalp is the T1 above a quarter of its 99th percentile; brain units, mapped onto our cortex's box as the
// cortex was (6s38). SCALP_SIDE: [height y, half width] (the widest over front to back at that height; 6.67 cm at y_u 2.80, y 172.1). SCALP_FRONT: [height y, front x] on the midline (the plan's table).
const SCALP_SIDE = [[-0.15, 6.198], [0.44, 6.125], [1.03, 6.052], [1.62, 5.979], [2.21, 5.760], [2.80, 5.469], [3.39, 5.036], [3.99, 4.516], [4.58, 3.860], [5.17, 2.986]];
const SCALP_FRONT = [[3.39, -5.80], [3.99, -5.10], [4.58, -4.02], [5.17, -2.62]];
// The covering surface is stretched sideways (and, in front, forward) by scalp over covering at each height, never inward, so the covering is never thinned; the top (above the last row) and the forehead below
// the first front row (fading over 0.8 unit) are left as they are.
const Y_FADE_TOP = 5.55, Y_FRONT_FROM = 2.6;
const lerpRows = (rows, y) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); };
// the covering surface at a height y (cm, from the box's middle): its half width, and how far it reaches in front of the middle on the midline
const widthAt = y => { let w = 0; for (const q of Q) { const h = q[3] * q[3] - (q[1] - y) ** 2; if (h >= 0) w = Math.max(w, Math.abs(q[2]) + Math.sqrt(h)); } return w; };
const frontAt = y => { let f = 0; for (const q of Q) { const h = q[3] * q[3] - (q[1] - y) ** 2 - q[2] * q[2]; if (h >= 0) f = Math.max(f, -q[0] + Math.sqrt(h)); } return f; };
const STEP = 0.1, YU0 = SCALP_SIDE[0][0], table = [];   // the two stretches by height, every 0.1 unit
for (let yu = YU0; yu <= 6.2; yu += STEP) {
  const y = yu * cmu - mid[1], last = SCALP_SIDE.at(-1)[0];
  const fade = v => yu <= last ? v : 1 + (v - 1) * Math.max(0, (Y_FADE_TOP - yu) / (Y_FADE_TOP - last));
  const kz = fade(Math.max(1, lerpRows(SCALP_SIDE, Math.min(yu, last)) * cmu / (widthAt(Math.min(y, last * cmu - mid[1])) || 1)));
  const first = SCALP_FRONT[0][0], at = Math.min(Math.max(yu, first), last), xs = -(lerpRows(SCALP_FRONT, at) * cmu - mid[0]);
  const ramp = Math.min(1, Math.max(0, (yu - Y_FRONT_FROM) / (first - Y_FRONT_FROM)));
  const kx = fade(1 + (Math.max(1, xs / (frontAt(at * cmu - mid[1]) || 1)) - 1) * ramp);
  table.push([kz, kx]);
}
const stretchAt = y => { const t = ((y + mid[1]) / cmu - YU0) / STEP; if (t < 0) return [1, 1]; const i = Math.min(table.length - 2, Math.floor(t)), f = Math.min(1, t - i); return [table[i][0] + (table[i + 1][0] - table[i][0]) * f, table[i][1] + (table[i + 1][1] - table[i][1]) * f]; };
// the stretched surface along a direction d: the point t d is on it when its unstretched point is on the covering surface (a few fixed-point steps)
const scalpRadius = (d, r0) => {
  let t = r0;
  for (let it = 0; it < 4; it++) {
    const [kz, kx] = stretchAt(t * d[1]);
    if (kz === 1 && kx === 1) return t === r0 ? r0 : Math.max(r0, t);
    const fw = d[0] < 0 ? d[0] * d[0] / (d[0] * d[0] + d[2] * d[2] || 1) : 0;   // forward only on the face side, fading out toward the side
    const q = [t * d[0] / (1 + (kx - 1) * fw), t * d[1], t * d[2] / kz], l = Math.hypot(...q);
    t *= offsetRadius(q.map(v => v / l)) / l;
  }
  return Math.max(r0, t);
};
const Rtarget = dirs.map((d, k) => scalpRadius(d, Rout[k]));   // the lower limit of the fit: the covering, and above the widest level the scalp where it is farther out
const B = dirs.map(d => Float64Array.from(shBasis(d[0], d[1], d[2])));

function solve(target, wt) {
  const A = Array.from({ length: N }, () => new Float64Array(N + 1));
  for (let k = 0; k < M; k++) { const w = wt ? wt[k] : 1; for (let i = 0; i < N; i++) { const bi = B[k][i] * w; for (let j = i; j < N; j++) A[i][j] += bi * B[k][j]; A[i][N] += bi * target[k]; } }
  for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) A[i][j] = A[j][i];
  for (let l = 0, i = 0; l <= SH_L; l++) for (let m = 0; m <= l; m++, i++) A[i][i] += SMOOTH * (l * (l + 1)) ** 2;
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

// the half breadth of the offset surface (the widest it is in z), and the cap on the half breadth of the fit
let floorHalf = 0; for (let k = 0; k < M; k++) floorHalf = Math.max(floorHalf, Math.abs(dirs[k][2]) * Rout[k]);
const capHalf = Math.max(FIG.headBreadth / 2, floorHalf + CAP_SLACK);
const cap = dirs.map(d => Math.abs(d[2]) > 0.3 ? capHalf / Math.abs(d[2]) : Infinity);   // along a direction with z component dz, the breadth is R * dz
const MU = 1000;   // the weight of a broken limit against the fit to the offset surface
let target = Rtarget.slice(), worst = 0, x = solve(target);
{
  const wt = new Float64Array(M).fill(1); let prev = '';
  for (let it = 0; it < 80; it++) {   // the limits that are broken stop changing in a few turns
    const fit = B.map(b => evalAt(x, b)); let state = '';
    for (let k = 0; k < M; k++) {
      if (fit[k] < Rtarget[k]) { wt[k] = 1 + MU; target[k] = Rtarget[k]; state += '1'; }
      else if (fit[k] > cap[k]) { wt[k] = 1 + MU; target[k] = (Rtarget[k] + MU * cap[k]) / (1 + MU); state += '2'; }
      else { wt[k] = 1; target[k] = Rtarget[k]; state += '0'; }
    }
    if (state === prev) break;
    prev = state; x = solve(target, wt);
  }
  for (let it = 0; it < 60; it++) {   // the covering is the hard limit: lift the target where the series is still under the offset surface
    const fit = B.map(b => evalAt(x, b)); worst = 0;
    for (let k = 0; k < M; k++) { const def = Rtarget[k] - fit[k]; if (def > worst) worst = def; target[k] += Math.max(0, def) * 1.5 + 0.0005; }
    if (worst < 0.0005) break;
    x = solve(target, wt);
  }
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
let bf = 0; for (let k = 0; k < M; k++) bf = Math.max(bf, Math.abs(dirs[k][2]) * fit[k]);
console.log(`half breadth of the offset surface ${floorHalf.toFixed(3)} cm, cap ${capHalf.toFixed(3)}, the fit's ${bf.toFixed(3)} (breadth ${(2 * bf).toFixed(3)} cm; survey ${FIG.headBreadth})`);
let rmin = 1e9, rmax = 0; for (const r of fit) { rmin = Math.min(rmin, r); rmax = Math.max(rmax, r); }
console.log(`radius ${rmin.toFixed(2)} .. ${rmax.toFixed(2)} cm`);
const text = '[' + Array.from(x, v => +v.toFixed(5)).join(', ') + ']';
console.log(text);
if (process.argv.includes('--write')) {
  const f = new URL('../src/lib/explorer/kit/body/head.js', import.meta.url), s = fs.readFileSync(f, 'utf8');
  const out = s.replace(/export const HEAD_SH = \[[^\]]*\];/, `export const HEAD_SH = ${text};`);
  if (out === s) console.log('unchanged'); else fs.writeFileSync(f, out);
}
