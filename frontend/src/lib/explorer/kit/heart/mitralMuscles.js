// The two papillary muscles (steps mv-1, mv-1b): anterolateral (+z) and posteromedial (-z), each a ridged muscle with blunt rounded heads
// parted by grooves and pale tendon caps where the cords leave them, ending at
// the bottom in thick trabeculae that fan out as they will run into the wall (mv-2 makes the wall). One signed distance field each (kit/sdf.js). Pure, seeded.
//
// Numbers (plans/heart/PLAN-mitral-valve.md, Barry 2023, 31 fixed hearts): length 30.9 ± 7.2 and 30.0 ± 8.8 mm, heads 1.7 and 1.5 (drawn: two,
// each rounded, with a low swelling), head to ring 21.9 ± 7.3 and 21.0 ± 5.4 mm. The radii, the ridges, the trabeculae and the colours
// are our own, from photographs of opened ventricles.
import { makeNoise3 } from '../noise.js';
import { createRng } from '../../rng.js';
import { sdfGeometry, smin } from '../sdf.js';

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

// the plate of wall under a muscle: a rounded, ragged outline in the plane of the wall, a little bowed, its cut edge steep and its inner
// face ridged
export function plate(patch, p) {
  const { c, n, t, rn, rt, ry, seed } = patch, q = sub(p, c);
  const un = q[0] * n[0] + q[2] * n[2], ut = q[0] * t[0] + q[2] * t[2], y = q[1];
  const bowed = un + 0.035 * (ut * ut + 0.4 * y * y);   // curved round the axis, as the wall is
  const wander = 1 + 0.28 * noise(ut * 0.15 + seed, y * 0.15, 4.4) + 0.1 * noise(ut * 0.55, y * 0.55, 2.2);
  const outline = (Math.pow(Math.pow(Math.abs(ut) / rt, 2.1) + Math.pow(Math.abs(y) / ry, 2.1), 1 / 2.1) - wander) * Math.min(rt, ry);
  // the inner face carries ridges (trabeculae) running down it and across; the outer, cut face is rough
  const ridge = noise.ridged(ut * 0.24 + 3, y * 0.13 + seed, 1.7, 2);
  const lift = bowed < 0 ? 2.6 * Math.max(0, ridge - 0.4) : 0.8 * noise.fbm(ut * 0.4, y * 0.6, seed, 3);
  const faces = Math.abs(bowed) - rn - lift;
  const a = Math.max(outline, 0), b = Math.max(faces, 0);
  return Math.min(Math.max(outline, faces), 0) + Math.hypot(a, b) - 0.5;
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
  // the foot: a small piece of the ventricle's wall that the muscle grows out of, cut roughly round (the wall itself comes with mv-2): a thick
  // curved plate behind the muscle's base with ridges (trabeculae) over its inner face
  const n = unit([B[0], 0, B[2]]), t = unit(cross([0, 1, 0], n));
  const patch = { c: add(B, add(scl(n, 4.2), [0, -0.5, 0])), n, t, rn: 3.1, rt: 10.5, ry: 9.5, seed: B[2] };
  return { which, heads, pieces, patch, caps, base: B, fork: F };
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
    d = smin(d, plate(m.patch, p), 3.2);
    const rough = Math.max(0, 1 - Math.max(0, y - m.base[1] - 8) / 8);   // the wall patch is rougher than the muscle
    if (!m.caps.length) return d + bumps(x, y, z, rough);
    // smooth at the tendon caps (the coarse muscle mesh then follows them closely, and the cords' trees meet them there)
    const cap = capSd(m, p), damp = 0.15 + 0.85 * Math.min(1, Math.max(0, (cap - 0.2) / 1.8));
    return smin(d + damp * bumps(x, y, z, rough), cap, 1.9);   // the tendon rises out of the muscle over some millimetres
  };
}

export function muscleGeometry(which, open = 0, cell = 0.6, caps = []) {
  const m = muscleModel(which, open, caps), sd = muscleSd(m);
  const pts = [m.base, m.fork, ...m.heads];
  const lo = [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...pts.map(p => p[k])));
  const geo = sdfGeometry(sd, [lo[0] - 19, lo[1] - 16, lo[2] - 19], [hi[0] + 19, hi[1] + 7, hi[2] + 19], cell);
  return { geometry: geo, model: m, sd };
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
