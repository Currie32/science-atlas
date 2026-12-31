// The two papillary muscles (steps mv-1, mv-1b): anterolateral (+z) and posteromedial (-z), each a ridged muscle with blunt rounded heads
// parted by grooves and pale tendon caps where the cords leave them, ending at
// the bottom in a foot of slender ridges that run into the wall's meshwork (mv-2; the wall is kit/heart/ventricle.js). One signed distance field each (kit/sdf.js). Pure, seeded.
//
// Numbers (plans/heart/PLAN-mitral-valve.md, Barry 2023, 31 fixed hearts): length 30.9 ± 7.2 and 30.0 ± 8.8 mm, heads 1.7 and 1.5 (drawn: two,
// each rounded, with a low swelling), head to ring 21.9 ± 7.3 and 21.0 ± 5.4 mm. The radii, the ridges, the trabeculae and the colours
// are our own, from photographs of opened ventricles.
import * as THREE from 'three';
import { makeNoise3 } from '../noise.js';
import { createRng } from '../../rng.js';
import { sdfGeometry, smin, tubeSd } from '../sdf.js';
import { theta, wallPoint } from './ventricleShape.js';

const noise = makeNoise3('mitral-muscle');
// the heads at closed (their tips); in an open valve the ventricle is larger and relaxed, so the tips sit a little lower (mv-3 moves them)
export const HEAD_DROP = 8;   // mm at open = 1
export const MUSCLES = {
  al: { name: 'anterolateral', base: [8, -52, 20], fork: [7, -37, 14], heads: [[4, -27.5, 8], [5, -20, 13.8]], out: 1 },
  pm: { name: 'posteromedial', base: [8, -52, -20], fork: [7.5, -36.5, -13.5], heads: [[4.5, -27, -8], [7.5, -18.6, -13]], out: -1 },
};
export const HEAD_R = [3.5, 3.3];   // blunt, rounded

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const unit = a => scl(a, 1 / (Math.hypot(...a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export const muscleHeads = (which, open = 0) => MUSCLES[which].heads.map(h => [h[0], h[1] - HEAD_DROP * open, h[2]]);

// distance to a cone piece with rounded ends from a (radius ra) to b (radius rb)
function cone(p, a, b, ra, rb) {
  const ab = sub(b, a), q = sub(p, a), L2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1;
  const t = Math.max(0, Math.min(1, (q[0] * ab[0] + q[1] * ab[1] + q[2] * ab[2]) / L2));
  return Math.hypot(q[0] - ab[0] * t, q[1] - ab[1] * t, q[2] - ab[2] * t) - (ra + (rb - ra) * t);
}

// The foot (step mv-2): not one trunk on the wall but many slender ridges, over 1 cm long, that leave the lower end of the muscle and run
// down and out into the wall's meshwork (Khan 2018, 249 of 255 people). Their number, places, thicknesses and curves are our own. Below
// FOOT (mm) the trunk narrows until nothing of it is left; the ridges begin inside it and carry on, and their last part is also in the
// wall's own field (ventricle.js), so that they go into it with a soft join.
export const FOOT = -43;
const FEET = 7;
function footRidges(which, base) {
  const rng = createRng('mitral-foot-' + which), t0 = theta(base[0], base[2]), out = [];
  const curve = (pts, n) => {
    const q = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(u)), f = u - j;
      const p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(pts.length - 1, j + 2)];
      q.push([0, 1, 2].map(k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f)));
    }
    return q;
  };
  const ax = [base[0] - 0.4, -43.5, base[2] - (base[2] > 0 ? 2.4 : -2.4)];   // on the trunk, where it begins to narrow
  const make = (start, mid, end, r0, r1, r2) => {
    const pts = curve([start, mid, end], 20);
    const r = pts.map((p, i) => {
      const f = i / (pts.length - 1), base_ = f < 0.5 ? r0 + (r1 - r0) * f * 2 : r1 + (r2 - r1) * (f * 2 - 1);
      // (spreading again where it goes into the wall)
      return base_ * (1 + 0.18 * noise(i * 0.35, start[0] + start[2], 6.1) + 0.55 * Math.max(0, (f - 0.75) * 4) ** 2);
    });
    return { pts, r };
  };
  for (let i = 0; i < FEET; i++) {
    const a = (i + rng.range(-0.25, 0.25)) / (FEET - 1) - 0.5;          // across: -0.5 .. 0.5
    const side0 = Math.sign(t0), t = t0 + side0 * 0.16 + a * 0.85, h = 63 + rng.range(-2, 3) - 3 * Math.abs(a);
    const end = wallPoint(t, h, 1.4);
    const start = [ax[0] + a * 6 * Math.sin(t0) + rng.range(-1, 1), ax[1] + rng.range(-2.5, 1.2), ax[2] + a * 6 * Math.cos(t0) + rng.range(-1, 1)];
    const hm = (-start[1] + h) * 0.5 + rng.range(-1, 2), tm = t0 + side0 * 0.08 + a * 0.55 + rng.range(-0.07, 0.07);
    const mid = wallPoint(tm, hm, -rng.range(3.2, 6.4));
    const path = make(start, mid, end, rng.range(2.3, 3.0), rng.range(1.2, 1.8), rng.range(0.85, 1.25));
    out.push(path);
    // every other one forks, its branch running into the wall a little higher or lower
    if (i % 2 === 0) {
      const from = path.pts[9], side = rng.next() < 0.5 ? -1 : 1;
      const e2 = wallPoint(t + (i ? side : side0) * rng.range(0.12, 0.2), h - rng.range(-2, 5), 1.2);
      const m2 = [0, 1, 2].map(k => from[k] + (e2[k] - from[k]) * 0.5 + rng.range(-0.8, 0.8));
      out.push(make(from, m2, e2, path.r[9] * 0.75, path.r[9] * 0.6, 0.75));
    }
  }
  return out;
}
export function footSd(feet, x, y, z) {
  let d = 1e9;
  for (const f of feet) {
    const b = f.box;
    if (x < b[0] || x > b[1] || y < b[2] || y > b[3] || z < b[4] || z > b[5]) continue;
    d = smin(d, tubeSd(x, y, z, f.flat, f.r), 1.0);
  }
  return d;
}

// the pieces of one muscle at `open`
export function muscleModel(which, open = 0, caps = []) {
  const M = MUSCLES[which], rng = createRng('mitral-muscle-' + which);
  const heads = muscleHeads(which, open);
  const B = M.base, F = M.fork;
  const pieces = [];   // [a, b, ra, rb, k]
  const mid = add(B, scl(sub(F, B), 0.5));
  pieces.push([B, mid, 6.4, 6.3, 0], [mid, F, 6.3, 5.4, 2]);
  heads.forEach((H, i) => {
    const dir = unit(sub(H, F)), r = HEAD_R[i], E = sub(H, scl(dir, r));
    const half = add(F, scl(sub(E, F), 0.55));
    pieces.push([F, half, 4.8, 3.6 + (i === 1 ? 0.2 : 0), 2.2], [half, E, 3.6 + (i === 1 ? 0.2 : 0), r, 0.9]);
    // one low blunt swelling on the side of each head, so the two heads are not the same shape
    const side = unit(cross(dir, [1, 0, 0.3])), other = cross(dir, side), a = rng.next() * 6.28;
    const c = add(sub(H, scl(dir, r * 1.25)), add(scl(side, Math.cos(a) * r * 0.55), scl(other, Math.sin(a) * r * 0.55)));
    pieces.push([sub(c, scl(dir, 2.0)), c, r * 0.55, r * 0.55, 0.8]);
  });
  const feet = footRidges(which, B);
  for (const f of feet) {
    f.flat = f.pts.flat();
    f.box = [0, 1, 2].flatMap(k => [Math.min(...f.pts.map(p => p[k])) - 4.5, Math.max(...f.pts.map(p => p[k])) + 4.5]);
  }
  return { which, heads, pieces, feet, caps, base: B, fork: F };
}

// the axis of the muscle at height y (to lay the ridges round it)
function axisAt(m, y) {
  const top = m.heads[1];
  const P = y < m.fork[1] ? [m.base, m.fork] : [m.fork, top];
  const t = Math.max(0, Math.min(1, (y - P[0][1]) / (P[1][1] - P[0][1] || 1)));
  return [P[0][0] + (P[1][0] - P[0][0]) * t, P[0][2] + (P[1][2] - P[0][2]) * t];
}
export function muscleRidge(m, x, y, z) {
  const [ax, az] = axisAt(m, y), th = Math.atan2(z - az, x - ax);
  // none near the heads' tips: they are smooth and rounded, not a crown of teeth
  const tip = Math.min(1, Math.max(0, (m.heads[0][1] - 1.0 - y) / 4.5));
  const w = Math.min(1, Math.max(0, (y - m.base[1] - 2) / 8)) * Math.min(1, Math.max(0.15, tip));
  return w * (Math.sin(7 * th + 2.4 * noise(x * 0.12, y * 0.14, z * 0.12) + y * 0.11) + 0.45 * Math.sin(13 * th - y * 0.2));
}

// how far p is from the nearest tendon cap (the pale caps the cords grow out of)
export function capSd(m, p) {
  let d = 1e9;
  for (const c of m.caps) d = d > 1e8 ? cone(p, c.a, c.b, c.ra, c.rb) : smin(d, cone(p, c.a, c.b, c.ra, c.rb), 0.8);
  return d;
}

export function muscleSd(m) {
  const bumps = (x, y, z, rough) => (0.4 + 0.2 * rough) * noise.fbm(x * 0.3, y * 0.3, z * 0.3, 3) + 0.14 * noise.fbm(x * 1.0, y * 1.0, z * 1.0, 2) - 0.34 * muscleRidge(m, x, y, z) * (1 - 0.7 * rough);
  return (x, y, z) => {
    const p = [x, y, z];
    let d = 1e9;
    for (const [a, b, ra, rb, k] of m.pieces) d = k ? smin(d, cone(p, a, b, ra, rb), k) : Math.min(d, cone(p, a, b, ra, rb));
    // the trunk narrows away under FOOT, unevenly round it, and the foot's ridges carry on from inside it
    const below = FOOT + 2.2 * noise(x * 0.32, 2.2, z * 0.32) - y;
    if (below > 0) d += 0.55 * below + 0.04 * below * below;
    d = smin(d, footSd(m.feet, x, y, z), 2.0);
    const rough = Math.max(0, 1 - Math.max(0, y - m.base[1] - 6) / 8);   // the foot is rougher than the muscle
    if (!m.caps.length) return d + bumps(x, y, z, rough);
    // smooth at the tendon caps (the coarse muscle mesh then follows them closely, and the cords' trees meet them there)
    const cap = capSd(m, p), damp = 0.15 + 0.85 * Math.min(1, Math.max(0, (cap - 0.2) / 1.8));
    return smin(d + damp * bumps(x, y, z, rough), cap, 1.9);   // the tendon rises out of the muscle over some millimetres
  };
}

// Below SEAM (mm) the muscle and its foot are meshed with the wall (ventricle.js), as one surface with the meshwork they run into; the
// muscle's own mesh ends there, its flat bottom inside that surface.
export const SEAM = -44;
export const OVER = 1.6;   // mm: the muscle's mesh runs this far below the seam, over the foot's


export function muscleGeometry(which, open = 0, cell = 0.6, caps = []) {
  const m = muscleModel(which, open, caps), whole = muscleSd(m);
  // (in the overlap under the seam a hair fuller, none at its lower edge, so that there this mesh is the one seen and ends without a step)
  const floor = SEAM - OVER, sd = (x, y, z) => whole(x, y, z) - 0.14 * Math.max(0, Math.min(1, (y - floor) / 0.6, (SEAM + 0.8 - y) / 0.8));
  const pts = [m.base, m.fork, ...m.heads];
  const lo = [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...pts.map(p => p[k])));
  const geo = sdfGeometry(sd, [lo[0] - 19, lo[1] - 16, lo[2] - 19], [hi[0] + 19, hi[1] + 7, hi[2] + 19], cell);
  openBelow(geo, floor);
  return { geometry: geo, model: m, sd: whole };
}

// what lies under the floor is taken away (triangle by triangle, so that no groove is left at the edge: the foot's mesh lies under it)
function openBelow(g, floor) {
  const P = g.attributes.position, I = g.index.array, kept = [], low = i => P.getY(i) < floor;
  for (let t = 0; t < I.length; t += 3) if (!(low(I[t]) && low(I[t + 1]) && low(I[t + 2]))) kept.push(I[t], I[t + 1], I[t + 2]);
  // (only the points that are still used are kept)
  const map = new Int32Array(P.count).fill(-1), N = g.attributes.normal, pos = [], nor = [];
  const idx = kept.map(i => {
    if (map[i] < 0) { map[i] = pos.length / 3; pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); }
    return map[i];
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
}

// the muscle's measures: its length from the base to the highest head's top, and that top
export function muscleMeasures(which, open = 0) {
  const m = muscleModel(which, open), sd = muscleSd(m);
  const tops = m.heads.map(H => {
    let top = -1e9, at = H;
    for (let dx = -2.5; dx <= 2.5; dx += 0.5) for (let dz = -2.5; dz <= 2.5; dz += 0.5) for (let dy = 4; dy > -4; dy -= 0.25) {
      if (sd(H[0] + dx, H[1] + dy, H[2] + dz) < 0) { if (H[1] + dy > top) { top = H[1] + dy; at = [H[0] + dx, top, H[2] + dz]; } break; }
    }
    return at;
  });
  const top = tops.reduce((a, b) => (b[1] > a[1] ? b : a));
  return { length: Math.hypot(...sub(top, m.base)), top, tops };
}
