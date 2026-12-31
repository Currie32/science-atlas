// The left ventricle round the mitral valve (step mv-2; plans/heart/mv-2-opened-heart.md): the solid wall and its meshwork of muscle
// ridges (trabeculae), opened by one dissection cut, from the ring to the tip. One signed distance field:
// the wall between its inner and outer face (ventricleShape.js), down to the closed tip, smoothly joined with the ridges and with the lower
// ends of the feet, lobules of fat in the groove under the ring, then cut by the opening's plane. It is meshed by marching cubes and simplified.
// Pure and seeded; 1 unit = 1 mm.
//
// Numbers (the plan's "Numbers checked"): the meshwork is 15.6 ± 1.7 % of the wall's volume and 0.57 ± 0.11 of the solid wall's
// thickness (10.1111/joa.13559, six fixed hearts); muscle feet are many slender ridges (Khan 2018). The ridges' widths, how they run,
// fork and join, the fat, and all colours are our own, from photographs of opened human left ventricles (no source gives them).
import { sdfGeometry, smin, tubeSd } from '../sdf.js';
import { makeNoise3 } from '../noise.js';
import { createRng } from '../../rng.js';
import { muscleModel, muscleSd, SEAM, OVER } from './mitralMuscles.js';
import { muscleColour } from './mitral.js';
import { simplifyMesh, geometryOf, clipByPlane, capOutline } from './meshTools.js';
import { leafletPoint } from './mitralLeaflets.js';
import { CHAMBER, CUT, cutOut, theta, atTheta, ringAt, innerRadius, outerRadius, chamberRadius, solidThickness, meshworkDepth, meshworkThere } from './ventricleShape.js';
import { C, mixc, mulc, clamp } from './mitralSurface.js';

const noise = makeNoise3('mitral-ventricle');
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const CELL = 0.5;          // mm: the grid
const BOX = { min: [-24.5, -105, -39], max: [40, 9, 39] };
const JOIN = 0.75;                // mm: the soft union of the ridges with the wall

// ---------- the solid wall ----------
// the wall's inner and outer radius on a table (the shape's functions are smooth, and the grid asks for them millions of times)
const NT = 360, H0 = -8, H1 = 106, NH = (H1 - H0) * 2;
const table = f => {
  const out = new Float32Array((NT + 1) * (NH + 1));
  for (let i = 0; i <= NT; i++) for (let j = 0; j <= NH; j++) out[i * (NH + 1) + j] = f(-Math.PI + i / NT * 2 * Math.PI, H0 + j / 2);
  return (t, h) => {
    const x = clamp((t + Math.PI) / (2 * Math.PI) * NT, 0, NT - 1e-6), y = clamp((h - H0) * 2, 0, NH - 1e-6), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    const k = i * (NH + 1) + j;
    return (out[k] * (1 - b) + out[k + 1] * b) * (1 - a) + (out[k + NH + 1] * (1 - b) + out[k + NH + 2] * b) * a;
  };
};
const RI = table(innerRadius), RO = table(outerRadius);
const TOP = table(t => ringAt(t).top);

// Lower down, where the chamber closes to its tip, the wall's faces are measured square to the chamber's profile, not across the axis: a
// table of the signed distance to that profile (negative inside the chamber), by radius and depth.
const PH0 = 26, PH1 = 112, PR = 46, PS = 4;   // (steps of 1/PS mm)
const PROFILE = (() => {
  const line = [];
  for (let h = 16; h <= CHAMBER.apex; h += h < 85 ? 0.25 : 0.05) line.push(chamberRadius(h), h);
  line.push(0, CHAMBER.apex);
  const nr = PR * PS + 1, nh = (PH1 - PH0) * PS + 1, out = new Float32Array(nr * nh);
  for (let i = 0; i < nr; i++) for (let j = 0; j < nh; j++) {
    const r = i / PS, h = PH0 + j / PS;
    let best = 1e9;
    for (let k = 0; k < line.length; k += 2) { const a = line[k] - r, b = line[k + 1] - h, d = a * a + b * b; if (d < best) best = d; }
    out[i * nh + j] = h < CHAMBER.apex && r < chamberRadius(h) ? -Math.sqrt(best) : Math.sqrt(best);
  }
  return (r, h) => {
    const x = clamp(r * PS, 0, nr - 1.001), y = clamp((h - PH0) * PS, 0, nh - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = i * nh + j;
    return (out[k] * (1 - b) + out[k + 1] * b) * (1 - a) + (out[k + nh] * (1 - b) + out[k + nh + 1] * b) * a;
  };
})();
// how far out of the chamber into the solid wall (mm) a point is, and the solid wall's thickness there
export function wallAt(x, y, z) {
  const t = theta(x, z), h = -y, r = Math.hypot(x, z), f = smooth(34, 46, h);
  const radial = r - RI(t, h), thick = RO(t, h) - RI(t, h);
  if (f <= 0) return { out: radial, thick };
  const low = PROFILE(r, h);
  return { out: radial + (low - radial) * f, thick: thick + (solidThickness(t, h) - thick) * f };
}
// how far into the wall (mm) the point is from its two faces, negative inside; with its fine unevenness
export function solidSd(x, y, z) {
  const t = theta(x, z), { out, thick } = wallAt(x, y, z);
  const inner = 0.45 * noise.fbm(x * 0.22, y * 0.16, z * 0.22, 3) + 0.12 * noise(x * 0.9, y * 0.7, z * 0.9);
  const outer = 0.9 * noise.fbm(x * 0.09, y * 0.09, z * 0.09, 3) + 0.3 * noise.fbm(x * 0.3, y * 0.14, z * 0.3, 2);
  const d = Math.max(inner - out, out - thick - outer);
  return -smin(-d, -(TOP(t, 0) + y), 3.0);   // the top, under the ring, round
}

// the fat in the groove where the atrium meets the ventricle: lobules of many sizes, thicker here, gone there, their lower border uneven;
// none at the front, under the aorta. Each: its place, its size and its shade.
export const LOBULES = (() => {
  const rng = createRng('mitral-ventricle-fat'), list = [];
  for (let deg = -180; deg < 180; deg += 5.2) {
    const room = smooth(52, 100, Math.abs(deg));
    if (room <= 0) continue;
    const fill = clamp(0.62 + 1.3 * noise(deg * 0.045, 4.4, 1.1) + 0.5 * noise(deg * 0.12, 1.7, 8.1), 0, 1.15);   // how much fat there is round here
    for (let n = 0; n < 6; n++) {
      if (rng.next() > fill) continue;
      const t = (deg + rng.range(-3.5, 3.5)) * Math.PI / 180, low = n === 5 ? rng.range(5, 14) * fill : rng.range(0, 7) * fill * fill;
      const h = ringAt(t).top + 1.8 + low, size = rng.range(1.1, 3.4) * room * (n === 5 ? 0.55 : 1) * (0.45 + 0.55 * fill);
      const p = atTheta(t, RO(t, h) - 0.55 * size, h);
      list.push({ p, size, shade: rng.next(), n: [p[0] / Math.hypot(p[0], p[2]), p[2] / Math.hypot(p[0], p[2])] });
    }
    // some lie in the hollow of the groove and climb the foot of the atrium, filled here and bare there
    for (let n = 0; n < 4; n++) {
      if (rng.next() > fill * 0.8) continue;
      const t = (deg + rng.range(-3.5, 3.5)) * Math.PI / 180, top = ringAt(t).top, size = rng.range(1.0, 2.6) * room * (0.5 + 0.5 * fill);
      const out = rng.range(0, 1), p = atTheta(t, ringAt(t).r + 3.3 + 3.6 * out, top + 0.3 + 1.6 * out * out - rng.range(0, 1.4) * (1 - out) * fill);
      list.push({ p, size, shade: rng.next(), n: [p[0] / Math.hypot(p[0], p[2]), p[2] / Math.hypot(p[0], p[2])] });
    }
  }
  return list;
})();
// -> the distance to the fat (mm, negative inside); shade, when asked, receives the nearest lobule's
export function fatSd(x, y, z, shade) {
  const h = -y, r = Math.hypot(x, z);
  if (h < -6 || h > 27 || r < 17) return 9;
  let d = 9, best = 9;
  for (const l of LOBULES) {
    const a = x - l.p[0], b = y - l.p[1], c = z - l.p[2];
    if (Math.abs(a) > 6 || Math.abs(b) > 6 || Math.abs(c) > 6) continue;
    const across = a * l.n[0] + c * l.n[1], q = Math.sqrt(a * a + b * b + c * c + 2.6 * across * across) - l.size;   // flattened on the wall
    if (q < best) { best = q; if (shade) shade.v = l.shade; }
    d = d > 8 ? q : smin(d, q, 1.5);
  }
  // (small grains over the lumps, as fat's lobules are)
  return d > 8 ? d : d + 0.3 * noise(x * 1.15, y * 1.15, z * 1.15) + 0.14 * noise(x * 2.3, y * 2.3, z * 2.3);
}
const wallSd = (x, y, z) => smin(solidSd(x, y, z), fatSd(x, y, z), 0.9);
export const cutSd = (x, y, z) => cutOut(x, y, z);

// ---------- the ridges ----------
// The meshwork as centre lines with radii: long ridges that run up from the tip's side, wander, fork and join; many short fine ones that
// make the wall's face itself uneven and dark between; and bridges from one ridge to another, standing free. `keepClear(p)` gives how far
// p is from everything the meshwork must not touch (the muscles, the cords, the leaflets).
export function ridges(keepClear) {
  const rng = createRng('mitral-ventricle-ridges'), list = [];
  const R = 24.5;   // a radius to turn millimetres round the axis into angle
  const at = (t, h, lift) => atTheta(t, RI(t, h) - lift, h);
  // how far the ridge's centre stands in from the solid wall's face, at (t, h), for a ridge of radius rad; `free` 0 (attached) .. 1
  const liftAt = (t, h, rad, free) => 0.25 * rad + Math.max(0, meshworkDepth(t, h) - 1.35 * rad) * free;
  const gap = (p, rad) => keepClear(p) - rad;
  // a ridge from its samples [t, h, free, rad]; the lift is drawn in toward the wall where something is near, and the ridge is broken
  // where even that is not enough
  const lay = (samples, kind) => {
    let pts = [], r = [];
    const flush = () => { if (pts.length > 1) list.push({ pts, r, kind }); pts = []; r = []; };
    for (const [t, h, free, rad] of samples) {
      // (near the opening's plane a ridge lies against the wall, so that the cut leaves no slab standing free in front of it)
      let f = free * clamp((-cutOut(...at(t, h, 0)) - 1.5) / 6), p = at(t, h, liftAt(t, h, rad, f)), k = rad;
      for (let i = 0; i < 5 && gap(p, k) < 0.9; i++) { f *= 0.55; k *= 0.93; p = at(t, h, liftAt(t, h, k, f) - (i > 2 ? 0.5 : 0)); }
      if (gap(p, k) < 0.3 || h < ringAt(t).top + 6) { flush(); continue; }
      pts.push(p); r.push(k);
    }
    flush();
  };
  const near = (p, skip) => {
    let best = 1e9, at_ = null;
    for (let i = 0; i < list.length; i++) {
      if (i === skip) continue;
      const q = list[i];
      for (let j = 0; j < q.pts.length; j += 1) {
        const a = q.pts[j], d = (a[0] - p[0]) ** 2 + (a[1] - p[1]) ** 2 + (a[2] - p[2]) ** 2;
        if (d < best) { best = d; at_ = [i, j]; }
      }
    }
    return { d: Math.sqrt(best), at: at_ };
  };
  // the angles where anything can be left after the cut
  const seen = (t, h) => cutOut(...at(t, h, 0)) < 5;

  // 1. the long ridges
  const grow = (t, h, a, r0, stop, depth) => {
    const samples = [], seed = rng.range(0, 40);
    let joined = false;
    for (let i = 0; i < 70 && h > stop; i++) {
      const rad = r0 * (0.5 + 0.5 * smooth(8, 50, h)) * (1 + 0.22 * noise(i * 0.4, seed, 1.3));
      const free = smooth(-0.2, 0.35, noise(i * 0.27, seed, 7.7) + 0.42);
      samples.push([t, h, free, rad]);
      a = a * 0.65 + rng.range(-0.42, 0.42);
      a = clamp(a, -0.95, 0.95);
      h -= 2.0 * Math.cos(a); t += 2.0 * Math.sin(a) / R;
      if (depth < 2 && i > 2 && h > 22 && rng.next() < 0.07) grow(t, h, a + (rng.next() < 0.5 ? -0.8 : 0.8), r0 * 0.74, Math.max(stop, h - rng.range(10, 28)), depth + 1);
      if (i > 4 && rng.next() < 0.3) {
        const p = at(t, h, liftAt(t, h, rad, free)), n = near(p, -1);
        if (n.d < 2.2 && n.at) { const q = list[n.at[0]]; samples.push([t, h, free * 0.5, rad]); joined = true; lay(samples, 'long'); list.push({ pts: [p, q.pts[n.at[1]]], r: [rad * 0.85, q.r[n.at[1]] * 0.8], kind: 'join' }); break; }
      }
    }
    if (!joined) lay(samples, 'long');
  };
  for (let k = 0; k < 30; k++) {
    const t = -Math.PI + (k + rng.range(-0.3, 0.3)) / 30 * 2 * Math.PI, h = (k % 2 ? 76 : 90) + rng.range(-2, 3);
    if (!seen(t, 40) && !seen(t, 68)) continue;
    const stop = rng.next() < 0.45 ? rng.range(7, 13) : rng.range(13, 30);
    grow(t, h, rng.range(-0.3, 0.3), rng.range(1.9, 2.8), stop, 0);
  }
  // 2. the fine ones: the face of the solid wall is never smooth below the ring
  for (let n = 0; n < 1350; n++) {
    let t = rng.range(-Math.PI, Math.PI), h = rng.range(9, 92);
    if (rng.next() > 0.35 + 0.65 * smooth(10, 46, h) * meshworkThere(t, h) || !seen(t, h)) continue;
    let a = rng.range(-1.1, 1.1);
    const rad = rng.range(0.7, 1.3) * (0.65 + 0.35 * smooth(10, 40, h)), samples = [], free = rng.range(0, 0.25);
    const len = 2 + Math.floor(rng.range(0, 4));
    for (let i = 0; i <= len; i++) {
      samples.push([t, h, free * Math.sin(Math.PI * i / len), rad * (1 - 0.25 * Math.abs(i / len - 0.5))]);
      a += rng.range(-0.5, 0.5); h -= 1.7 * Math.cos(a); t += 1.7 * Math.sin(a) / R;
    }
    lay(samples, 'fine');
  }
  // 3. bridges between neighbouring ridges, standing free of the wall
  const long = list.filter(q => q.kind === 'long');
  let made = 0;
  for (let n = 0; n < 900 && made < 48; n++) {
    const a = long[Math.floor(rng.next() * long.length)], i = Math.floor(rng.next() * a.pts.length);
    const b = long[Math.floor(rng.next() * long.length)], j = Math.floor(rng.next() * b.pts.length);
    if (a === b) continue;
    const p = a.pts[i], q = b.pts[j], d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const t = theta((p[0] + q[0]) / 2, (p[2] + q[2]) / 2), h = -(p[1] + q[1]) / 2;
    if (d < 4 || d > 11 || h < 20 || rng.next() > meshworkThere(t, h)) continue;
    const rad = rng.range(0.55, 1.0), D = meshworkDepth(t, h), inward = [-(p[0] + q[0]) / 2, 0, -(p[2] + q[2]) / 2], il = Math.hypot(...inward) || 1;
    const sag = rng.range(0.3, 1.0) * D * 0.45;
    const pts = [], r = [];
    for (let s = 0; s <= 6; s++) {
      const f = s / 6, w = Math.sin(Math.PI * f) * sag / il;
      pts.push([p[0] + (q[0] - p[0]) * f + inward[0] * w, p[1] + (q[1] - p[1]) * f + rng.range(-0.3, 0.3), p[2] + (q[2] - p[2]) * f + inward[2] * w]);
      r.push(rad * (1 + 0.55 * Math.abs(f - 0.5) ** 2 * 4));
    }
    // (no farther in from the solid wall than the meshwork reaches there)
    if (pts.every((x, s) => cutOut(...x) < -3 && gap(x, r[s]) > 0.9 && RI(theta(x[0], x[2]), -x[1]) - Math.hypot(x[0], x[2]) + r[s] < D + 1.2)) { list.push({ pts, r, kind: 'bridge' }); made++; }
  }
  return list;
}

// what the meshwork must keep clear of: the muscles above their feet, the cords and the leaflets -> distance(p)
export function obstacles(cords) {
  const muscles = ['al', 'pm'].map(w => muscleSd(muscleModel(w, 0.35, cords ? cords.caps[w] : [])));
  const points = [];
  if (cords) for (const t of cords.tubes) for (let i = 0; i < t.pts.length; i++) points.push([t.pts[i], t.r[i]]);
  for (const open of [0, 0.35, 1]) for (let i = 0; i < 160; i++) for (let j = 1; j <= 8; j++) points.push([leafletPoint(i / 160, j / 8, open), 1.0]);
  return p => {
    let d = 1e9;
    // the muscles and the ridges of their feet keep clear of the meshwork, so that the feet stand free; the feet's ends join it low down
    if (p[1] > -61) for (const m of muscles) d = Math.min(d, m(p[0], p[1], p[2]) - 1.0 + Math.max(0, -55 - p[1]) * 0.6);
    for (const [q, r] of points) {
      const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2];
      if (Math.abs(x) < 6 && Math.abs(y) < 6 && Math.abs(z) < 6) d = Math.min(d, Math.sqrt(x * x + y * y + z * z) - r);
    }
    return d;
  };
}

// ---------- the muscles' feet ----------
// The muscle below SEAM as a field of its own: its trunk narrowing into the ridges of its foot, a little inside the muscle's own surface
// where the two overlap just above the seam.
const FEET_TOP = SEAM + 0.8;
function footFields() {
  return ['al', 'pm'].map(which => {
    const model = muscleModel(which, 0.35), sd = muscleSd(model);
    const pts = model.feet.flatMap(f => f.pts);
    const lo = [0, 1, 2].map(k => Math.min(model.base[k] - 8, ...pts.map(p => p[k] - 5))), hi = [0, 1, 2].map(k => Math.max(model.base[k] + 8, ...pts.map(p => p[k] + 5)));
    hi[1] = FEET_TOP + 1;
    const at = (x, y, z) => {
      if (x < lo[0] || x > hi[0] || y < lo[1] || y > hi[1] || z < lo[2] || z > hi[2]) return 9;
      return Math.max(sd(x, y, z) + 0.36 * clamp((y - (SEAM - OVER)) / 0.7), y - FEET_TOP);
    };
    return { which, model, sd, at };
  });
}

// ---------- the field on the grid ----------
// what the cut leaves joined to nothing (a ridge whose ends were both cut away) is taken out, only what the solid wall holds stays; and a
// hollow shut in on every side, which nobody can see, is filled
function dropLoose(F, nx, ny, nz, inWall) {
  const total = F.length, queue = new Int32Array(total);
  // the voxels reached from the seeds through voxels where `same` holds
  const flood = (seeds, same) => {
    const held = new Uint8Array(total);
    let tail = 0;
    const take = n => { if (!held[n] && same(n)) { held[n] = 1; queue[tail++] = n; } };
    for (let i = 0; i < total; i++) if (seeds(i)) take(i);
    for (let head = 0; head < tail; head++) {
      const q = queue[head], i = q % nx, j = Math.floor(q / nx) % ny, k = Math.floor(q / (nx * ny));
      if (i) take(q - 1); if (i < nx - 1) take(q + 1);
      if (j) take(q - nx); if (j < ny - 1) take(q + nx);
      if (k) take(q - nx * ny); if (k < nz - 1) take(q + nx * ny);
    }
    return held;
  };
  const held = flood(inWall, i => F[i] < 0);
  for (let i = 0; i < total; i++) if (F[i] < 0 && !held[i]) F[i] = 0.3;
  const edge = i => { const a = i % nx, b = Math.floor(i / nx) % ny, c = Math.floor(i / (nx * ny)); return !a || !b || !c || a === nx - 1 || b === ny - 1 || c === nz - 1; };
  const air = flood(edge, i => F[i] >= 0);
  for (let i = 0; i < total; i++) if (F[i] >= 0 && !air[i]) F[i] = -0.3;
}

export function ventricleField({ cords = null, cell = CELL } = {}) {
  const [x0, y0, z0] = BOX.min;
  const n = BOX.max.map((v, k) => Math.ceil((v - BOX.min[k]) / cell) + 1), [nx, ny, nz] = n, total = nx * ny * nz;
  const list = ridges(obstacles(cords));
  const trab = new Float32Array(total).fill(9), one = new Float32Array(total).fill(9), touched = new Int32Array(1 << 19);
  // one ridge: the distance to its tube (the least over its pieces), then joined softly to the others
  const add = (pts, r, k) => {
    let count = 0;
    for (let s = 0; s + 1 < pts.length; s++) {
      const a = pts[s], b = pts[s + 1], pad = Math.max(r[s], r[s + 1]) + 1.3;
      const lo = [0, 1, 2].map(q => Math.max(0, Math.floor((Math.min(a[q], b[q]) - pad - BOX.min[q]) / cell)));
      const hi = [0, 1, 2].map(q => Math.min(n[q] - 1, Math.ceil((Math.max(a[q], b[q]) + pad - BOX.min[q]) / cell)));
      const P = [...a, ...b], R = [r[s], r[s + 1]];
      for (let K = lo[2]; K <= hi[2]; K++) for (let J = lo[1]; J <= hi[1]; J++) for (let I = lo[0]; I <= hi[0]; I++) {
        const i = I + nx * (J + ny * K), d = tubeSd(x0 + I * cell, y0 + J * cell, z0 + K * cell, P, R);
        if (d < one[i]) { if (one[i] === 9) touched[count++] = i; one[i] = d; }
      }
    }
    for (let q = 0; q < count; q++) { const i = touched[q]; trab[i] = trab[i] === 9 ? one[i] : smin(trab[i], one[i], k); one[i] = 9; }
  };
  for (const q of list) add(q.pts, q.r, 0.55);
  // each basal cord grows out of a small blunt point of muscle that rises from the wall, pale where the cord leaves it
  const roots = cords ? cords.cords.filter(c => c.kind === 'basal').map(c => c.trunk[0]) : [];
  for (const p of roots) {
    const l = Math.hypot(p[0], p[2]), ox = p[0] / l, oz = p[2] / l;
    add([[p[0] + 2.2 * ox, p[1] - 5.2, p[2] + 2.2 * oz], [p[0] - 0.2 * ox, p[1] - 2.0, p[2] - 0.2 * oz], [p[0] - 1.0 * ox, p[1], p[2] - 1.0 * oz]], [2.0, 1.7, 1.15], 0.8);
  }
  // where each ridge of a foot goes in, the wall comes up round it
  const feet = footFields();
  for (const { model } of feet) for (const f of model.feet) {
    const end = f.pts[f.pts.length - 1], t = theta(end[0], end[2]), h = -end[1], r = f.r[f.r.length - 1];
    add([atTheta(t, RI(t, h) - 0.3, h), atTheta(t, RI(t, h) + 1.6, h)], [r * 1.15, r], 0.8);
  }
  const uncut = new Float32Array(total), cut = new Float32Array(total);
  for (let K = 0; K < nz; K++) for (let J = 0; J < ny; J++) for (let I = 0; I < nx; I++) {
    const i = I + nx * (J + ny * K), x = x0 + I * cell, y = y0 + J * cell, z = z0 + K * cell;
    const c = cutSd(x, y, z), r = Math.hypot(x, z);
    // (far from the wall there is nothing to work out)
    let u = 9;
    if (c < 1.5 && (r > 10 || y < -70) && r < 42 && y < 8) {
      u = wallSd(x, y, z);
      if (trab[i] < 9) u = smin(u, trab[i] + 0.22 * noise(x * 0.8, y * 0.55, z * 0.8) + 0.1 * noise(x * 2.0, y * 1.6, z * 2.0), JOIN);
      if (y < FEET_TOP + 1) for (const f of feet) { const d = f.at(x, y, z); if (d < 3) u = smin(u, d, JOIN); }
    }
    uncut[i] = u;
    cut[i] = Math.max(u, c);
  }
  const before = cut.slice();
  dropLoose(cut, nx, ny, nz, i => {
    const x = x0 + (i % nx) * cell, y = y0 + (Math.floor(i / nx) % ny) * cell, z = z0 + Math.floor(i / (nx * ny)) * cell;
    return solidSd(x, y, z) < -0.5;
  });
  for (let i = 0; i < total; i++) if (cut[i] !== before[i]) uncut[i] = cut[i];   // (what was taken out or filled, in both)
  const look = F => (x, y, z) => {
    const fx = clamp((x - x0) / cell, 0, nx - 1.001), fy = clamp((y - y0) / cell, 0, ny - 1.001), fz = clamp((z - z0) / cell, 0, nz - 1.001);
    const I = Math.floor(fx), J = Math.floor(fy), K = Math.floor(fz), a = fx - I, b = fy - J, c = fz - K, i = I + nx * (J + ny * K), Y = nx, Z = nx * ny;
    const l = (p, q, t) => p + (q - p) * t;
    return l(l(l(F[i], F[i + 1], a), l(F[i + Y], F[i + Y + 1], a), b), l(l(F[i + Z], F[i + Z + 1], a), l(F[i + Z + Y], F[i + Z + Y + 1], a), b), c);
  };
  const grid = F => (x, y, z) => F[Math.round((x - x0) / cell) + nx * (Math.round((y - y0) / cell) + ny * Math.round((z - z0) / cell))];
  return { list, feet, roots, n, cell, box: BOX, field: look(cut), uncut: look(uncut), onGrid: grid(uncut) };
}

// ---------- paint ----------
// how shut in the point is (0 deep in a crevice .. 1 open), from the field along the normal
function openness(sd, p, n) {
  let occ = 0;
  for (const [h, w] of [[0.8, 0.24], [1.7, 0.25], [3.2, 0.27], [6, 0.24]]) occ += w * clamp((h - sd(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h);
  return clamp(1 - occ * 1.25);
}
function faceColour(sd, p, n, roots = []) {
  const [x, y, z] = p, t = theta(x, z), h = -y;
  const open = openness(sd, p, n);
  const { out, thick } = wallAt(x, y, z);
  if (out > 0.55 * thick) {
    // the outer face: the thin outer skin over muscle, paler, with fat in the groove
    // (a thin clear skin over red-brown muscle: the muscle's outer bundles run aslant and show through)
    const along = t * 22 + h * 0.75, across = t * 22 - h * 0.75;
    const bundles = noise(along * 0.09, across * 0.55, 3.3) * 0.65 + noise(along * 0.2, across * 1.3, 8.1) * 0.35;
    let c = mixc(C.epicardium, C.wallMuscle, clamp(0.36 + 0.9 * noise.fbm(x * 0.075, y * 0.075, z * 0.075, 3) + 0.55 * bundles));
    c = mulc(c, 1 + 0.06 * noise(x * 0.5, y * 0.28, z * 0.5) + 0.06 * noise(x * 1.6, y * 1.6, z * 1.6));
    const shade = { v: 0.5 }, near = fatSd(x, y, z, shade);
    const thin = 0.6 * smooth(0.2, 0.55, noise.fbm(x * 0.2, y * 0.12, z * 0.2, 3)) * (1 - smooth(10, 45, h));   // thin films of fat lower down
    // two streaks of fat down toward the tip, where the vessels between the two ventricles run (no vessels are drawn)
    let streak = 0;
    for (const [at0, lean, reach] of [[1.75, 0.006, 88], [-1.9, -0.004, 66]]) {
      const off = Math.atan2(Math.sin(t - at0 - lean * h), Math.cos(t - at0 - lean * h)) * Math.hypot(x, z) + 2.2 * noise.fbm(h * 0.08, at0, 0.4, 3);
      const wide = 4.2 * (1 - smooth(16, reach, h)) * (0.55 + 1.3 * noise(h * 0.13, at0 * 3, 2.2));
      if (wide > 0.1 && h > 4) streak = Math.max(streak, (1 - smooth(wide * 0.3, wide * 1.6, Math.abs(off) + 2.4 * noise(x * 0.4, y * 0.3, z * 0.4) + 1.2 * noise(x * 1.1, y * 0.9, z * 1.1))) * (0.45 + 0.45 * smooth(-0.3, 0.4, noise(x * 0.22, y * 0.16, z * 0.22))));
    }
    const fat = Math.max(clamp((0.9 - near) / 1.3) * (0.8 + 0.4 * noise(x * 0.8, y * 0.8, z * 0.8)), thin, streak);
    if (fat > 0) c = mixc(c, mixc(C.fatShade, C.fat, clamp(shade.v + 0.35 * noise(x * 1.6, y * 1.6, z * 1.6))), fat);
    return mulc(c, 0.45 + 0.55 * open);
  }
  // the inner face: a thin, moist lining over red-brown muscle; paler on the ridges' crests and on the smooth way out to the aorta
  const stands = smooth(0.2, 2.2, -out);
  let c = mixc(C.endoDeep, C.endo, 0.35 + 0.65 * stands);
  c = mixc(c, C.endoPale, clamp(0.55 * stands * smooth(-0.05, 0.45, noise.fbm(x * 0.2, y * 0.12, z * 0.2, 3)) + (1 - meshworkThere(t, h)) * 0.65 + 0.7 * (1 - smooth(7, 16, h))));
  c = mulc(c, 1 + 0.09 * noise(x * 0.75, y * 0.3, z * 0.75) + 0.07 * noise.fbm(x * 0.3, y * 0.3, z * 0.3, 3) + 0.04 * noise(x * 2.2, y * 1.1, z * 2.2));
  for (const q of roots) {
    const d = Math.hypot(x - q[0], y - q[1], z - q[2]);
    if (d < 4) c = mixc(c, C.tip, 0.85 * (1 - smooth(1.4, 4, d)) * clamp(0.8 + noise(x * 1.5, y * 0.6, z * 1.5)));
  }
  c = mixc(C.wallShadow, c, smooth(0.0, 0.85, open));
  return mulc(c, 0.62 + 0.38 * open);
}
// the muscles' feet keep the muscle's own colour from the seam and take on the wall's shading lower down
function footColour(sd, foot, p, n) {
  const c = muscleColour(foot.model, p[0], p[1], p[2]), open = openness(sd, p, n), k = clamp((SEAM - OVER - p[1]) / 6);
  return mulc(mixc(c, C.wallShadow, k * (1 - smooth(0, 0.85, open))), 1 - k * (0.38 - 0.38 * open));
}
// the cut face: muscle, the thin pale lining along the inside, fat outside near the ring (the fibres are drawn in the page's shader)
function cutColour(uncut, p) {
  const [x, y, z] = p;
  const u = uncut(x, y, z), at = wallAt(x, y, z), depth = at.out / Math.max(3, at.thick);
  let c = mixc(C.cutMuscle, C.cutDeep, clamp(0.45 + 1.5 * noise.fbm(x * 0.22, y * 0.22, z * 0.22, 3)));
  c = mulc(c, 1 + 0.1 * noise(x * 0.55, y * 0.55, z * 0.55) - 0.1 * clamp(1 - Math.abs(depth - 0.5) * 2.5));
  const lining = clamp((0.5 + u + 0.14 * noise(x * 0.9, y * 0.9, z * 0.9)) / 0.3);
  if (lining > 0) c = mixc(c, depth > 0.75 ? C.epicardium : C.cutLining, lining * 0.5);
  const shade = { v: 0.5 };
  if (fatSd(x, y, z, shade) < 0.35) c = mixc(C.fatShade, C.fat, clamp(shade.v + 0.6 * noise(x * 1.3, y * 1.3, z * 1.3)));
  return c;
}

// ---------- the meshes ----------
// The wall and the meshwork are meshed whole, simplified, and then cut off at the opening's plane, so that the cut's edge is exact; the
// cut face is the cross-section inside that edge. The muscles' feet are behind the plane. -> { wall, meshwork, footAL, footPM, cut, F }
export function ventricle({ cords = null, cell = CELL, budget = { wall: 36000, meshwork: 62000, foot: 6000 } } = {}) {
  const F = ventricleField({ cords, cell });
  const raw = sdfGeometry(F.onGrid, F.box.min, F.box.min.map((v, k) => v + (F.n[k] - 1) * cell), cell);
  const P = raw.attributes.position.array, N = raw.attributes.normal.array, I = raw.index.array;
  const count = P.length / 3;
  const groups = { wall: [], meshwork: [], footAL: [], footPM: [] };
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if ([a, b, c].every(i => cutOut(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) > 0)) continue;
    const m = [0, 1, 2].map(k => (P[a * 3 + k] + P[b * 3 + k] + P[c * 3 + k]) / 3);
    const inside = -wallAt(m[0], m[1], m[2]).out;
    const foot = F.feet.findIndex(f => f.at(m[0], m[1], m[2]) < 0.45);
    groups[foot === 0 ? 'footAL' : foot === 1 ? 'footPM' : inside > 0.55 ? 'meshwork' : 'wall'].push(a, b, c);
  }
  const col = new Float32Array(count * 3), done = new Uint8Array(count);
  const paint = (tris, f) => { for (const i of tris) if (done[i] !== 1) { done[i] = 1; col.set(f(i), i * 3); } };
  const at = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
  // (shaded by the opened shape: what the cut lets the light reach)
  paint(groups.wall, i => faceColour(F.field, at(P, i), at(N, i), F.roots));
  paint(groups.meshwork, i => faceColour(F.field, at(P, i), at(N, i), F.roots));
  paint(groups.footAL, i => footColour(F.field, F.feet[0], at(P, i), at(N, i)));
  paint(groups.footPM, i => footColour(F.field, F.feet[1], at(P, i), at(N, i)));
  const simple = [['wall', 0.07], ['meshwork', 0.065], ['footAL', 0.05], ['footPM', 0.05]].map(([k, e]) => simplifyMesh(P, col, N, groups[k], e, budget[k] ?? budget.foot));
  const opened = clipByPlane(simple, cutOut, CUT.n);
  const face = capOutline(opened, CUT.n, p => cutColour(F.uncut, p));
  const [wall, meshwork, footAL, footPM] = opened.meshes.map(m => geometryOf(m));
  return { wall, meshwork, footAL, footPM, cut: geometryOf(face, CUT.n), loops: face.loops, F };
}
