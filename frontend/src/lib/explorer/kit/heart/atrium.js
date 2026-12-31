// What is above the ring (steps mv-2, mv-2b; plans/heart/mv-2b-real-surfaces.md): the floor of the left atrium, the curtain (the fibrous
// tissue in which the front leaflet's base runs up to the aortic valve), the root of the aorta with its sinuses, and the ring's own
// fibrous thickening. ONE body: one signed distance field with real thickness and smooth unions, meshed once and then only split by part,
// so that nothing is a sheet touching another and no cord lies on top. Opened as in a dissection: the atrium's floor is cut off by one
// plane, the aortic root by a plane along it and one across it. Pure and seeded; 1 unit = 1 mm, the valve's frame.
//
// Numbers: the aortic ring is 23 ± 5 mm across (Kawel-Boehm 2020, table 42) and lies at about 120 degrees to the mitral ring (112 ± 7 to
// 131 ± 7 over a beat, Bai 2014: 122 drawn). The fibrous corners (trigones) are 25.2 ± 3.5 mm apart (Barry 2023). Our estimate, with no
// source: the walls' thicknesses (atrium 2.4, curtain 1.9, aorta 2 mm), the collar's height, the curtain's length (7 mm), the root's height
// and how far its sinuses swell. The aortic valve's cusps are left out. The shapes are our own, from photographs of opened hearts.
import { sdfGeometry, smin, tubeSd } from '../sdf.js';
import { makeNoise3 } from '../noise.js';
import { ringPoint, ringOutward } from './mitralRing.js';
import { C, mixc, mulc, clamp, add, scl, sub, unit, dot, mix, len } from './mitralSurface.js';
import { simplifyMesh, geometryOf } from './meshTools.js';

const noise = makeNoise3('mitral-atrium');
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const COLLAR = { height: 16, thick: 2.4, top: 12.5 };
export const AORTA = { diameter: 23, angle: 122, curtain: 7, wall: 2.0, height: 15, sinus: 4.2 };
export const TRIGONES = 25.2;

// the u of the fibrous corners: where the front of the ring is half the distance between them to either side
export const UT = (() => {
  let lo = 0, hi = 0.25;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (ringPoint(m)[2] < TRIGONES / 2) lo = m; else hi = m; }
  return lo;
})();

// the aortic ring: its middle, its flow's direction and two directions in its plane (e1 toward the curtain, e2 to +z)
export const AORTIC = (() => {
  const a = (180 - AORTA.angle) * Math.PI / 180, normal = [-Math.sin(a), Math.cos(a), 0];
  const e1 = [Math.cos(a), Math.sin(a), 0], e2 = [0, 0, 1], R = AORTA.diameter / 2;
  const P = add(ringPoint(0), scl(unit([-0.35, 0.94, 0]), AORTA.curtain));   // the top of the curtain at its middle
  const centre = add(P, scl(e1, -R));
  const at = (beta, grow = 0) => add(centre, add(scl(e1, (R + grow) * Math.cos(beta)), scl(e2, (R + grow) * Math.sin(beta))));
  return { centre, normal, e1, e2, radius: R, at };
})();
const BETA0 = 72 * Math.PI / 180;   // how far round the aortic ring the curtain goes, each way

// ----- the sheet: the atrium's floor, and at the front the curtain -----
// the sheet's middle surface at (u, s): s from the ring (0) to its top (1). k: how much of the curtain it is (1 between the corners)
export function sheetMiddle(u, s) {
  const w = ((u % 1) + 1.5) % 1 - 0.5, past = Math.abs(w) - UT, k = 1 - smooth(0, 0.11, past);
  const R = ringPoint(u), o = ringOutward(u);
  const lateral = Math.abs(R[2]) / 19, flare = 1.8 + 2.4 * lateral * lateral;
  const top = add(R, add(scl(o, flare + COLLAR.thick / 2), [0, COLLAR.height, 0]));
  const beta = BETA0 * clamp(w / UT, -1, 1);
  const t = mix(top, AORTIC.at(beta, 0.9), k);
  let p = mix(add(R, scl(o, (1 - k) * 0.9 + 0.25 * k)), t, s);
  const bulge = Math.sin(Math.PI * s);
  p = add(p, scl(o, (1 - k) * flare * 0.3 * bulge));
  p = add(p, scl([0.9, 0.3, 0], k * 1.1 * bulge));
  // soft folds of the wall
  p = add(p, scl(o, (0.6 * noise(u * 34, s * 1.6, 4.1) + 0.2 * noise(u * 90, s * 4, 1.1)) * smooth(0.1, 0.5, s) * (1 - 0.6 * k)));
  return { p, k, o };
}
function sheetHalf(u, s) {
  const w = ((u % 1) + 1.5) % 1 - 0.5, corner = Math.exp(-(((Math.abs(w) - UT) / 0.04) ** 2));
  const k = 1 - smooth(0, 0.11, Math.abs(w) - UT);
  return ((1 - k) * COLLAR.thick + k * 1.9 + corner * 1.3 * (1 - s * 0.6) + 0.25 * noise(u * 30, s * 2, 8.8)) / 2;
}
// the collar's cut: one slightly tilted plane, a little uneven
const topCut = (x, y, z) => y - (COLLAR.top - 0.07 * x + 0.3 * noise(x * 0.07, 3.3, z * 0.07));

// ----- the aorta's root -----
const SINUS = [60, -60, 180].map(d => d * Math.PI / 180);
// the middle radius of its wall at angle beta and height t above the ring: it swells into three sinuses and draws in above them
export function rootRadius(beta, t) {
  let lobe = 0;
  for (const s of SINUS) lobe = Math.max(lobe, Math.cos(clamp(Math.abs(Math.atan2(Math.sin(beta - s), Math.cos(beta - s))) * 1.45, 0, Math.PI / 2)));
  const up = Math.sin(Math.PI * clamp((t + 0.5) / 13.5)) ** 0.8;
  return AORTIC.radius + 0.9 + AORTA.sinus * up * (0.25 + 0.75 * lobe) - 0.8 * smooth(9, 13.5, t);
}
export function rootLocal(x, y, z) {
  const { centre, normal, e1 } = AORTIC, qx = x - centre[0], qy = y - centre[1], qz = z - centre[2];
  const t = qx * normal[0] + qy * normal[1], a = qx * e1[0] + qy * e1[1], rho = Math.hypot(a, qz);
  return { t, a, rho, beta: Math.atan2(qz, a) };
}
// the two cuts of the root: across at its top, and along it, which leaves the two sinuses toward the curtain
const rootCut = (t, a, x, z) => -smin(-(t - AORTA.height - 0.25 * noise(x * 0.1, 7.7, z * 0.1)), -(2.6 - a), 2.4);
// a cut face with rounded edges, as soft tissue has: the greater of the two, smoothly
const cutOff = (d, c) => -smin(-d, -c, 0.9);

// Where the three cusps hung (the cusps themselves are left out): a pale raised line in each sinus, shaped like a U, from a low point just
// above the ring up to where it meets the next one (the commissure).
const POST = 10.5;   // mm above the ring: the commissures' height
export const hingeHeight = d => 0.7 + (POST - 0.7) * Math.pow(Math.min(1, Math.abs(d) / (Math.PI / 3)), 2.2);
const HINGES = SINUS.map(s => Array.from({ length: 25 }, (_, i) => {
  const d = (i - 12) / 12 * Math.PI / 3, t = hingeHeight(d), R = rootRadius(s + d, t) - AORTA.wall / 2 + 0.1;
  return AORTIC.at(s + d, R - AORTIC.radius).map((v, k) => v + AORTIC.normal[k] * t);
}).flat());
const HINGE_R = Array.from({ length: 25 }, () => 0.85);
const hingeSd = (x, y, z) => Math.min(...HINGES.map(P => tubeSd(x, y, z, P, HINGE_R)));

// ----- the one field -----
const CELL = 0.45, BOX = { min: [-36, -9, -30], max: [26, 32, 30] };
function field() {
  const n = BOX.max.map((v, k) => Math.ceil((v - BOX.min[k]) / CELL) + 1), [nx, ny, nz] = n, total = nx * ny * nz;
  const sheet = new Float32Array(total).fill(9), near = new Int32Array(total).fill(-1), samples = [];
  const stamp = (p, half, id) => {
    const pad = half + 1.3;
    const lo = p.map((v, k) => Math.max(0, Math.floor((v - pad - BOX.min[k]) / CELL))), hi = p.map((v, k) => Math.min(n[k] - 1, Math.ceil((v + pad - BOX.min[k]) / CELL)));
    for (let K = lo[2]; K <= hi[2]; K++) for (let J = lo[1]; J <= hi[1]; J++) for (let I = lo[0]; I <= hi[0]; I++) {
      const i = I + nx * (J + ny * K), d = Math.hypot(BOX.min[0] + I * CELL - p[0], BOX.min[1] + J * CELL - p[1], BOX.min[2] + K * CELL - p[2]) - half;
      if (d < sheet[i]) { sheet[i] = d; near[i] = id; }
    }
  };
  const NU = 420, NS = 52;
  for (let i = 0; i < NU; i++) {
    const u = i / NU;
    for (let j = 0; j <= NS; j++) { const m = sheetMiddle(u, j / NS); samples.push({ u, s: j / NS, k: m.k, p: m.p }); stamp(m.p, sheetHalf(u, j / NS), samples.length - 1); }
  }
  // the ring's fibrous thickening, inside the foot of the sheet; and, behind and at the sides, a short skirt down to the ventricle's wall
  for (let i = 0; i < NU; i++) {
    const u = i / NU, R = ringPoint(u), o = ringOutward(u), w = Math.abs(((u + 0.5) % 1) - 0.5), front = 1 - smooth(UT, UT + 0.08, w);
    const hinge = add(R, scl(o, 0.75 + 0.15 * (1 - front)));
    samples.push({ u, s: 0, k: front, p: hinge });
    stamp(hinge, 1.05 + 0.35 * front + 0.12 * noise(u * 40, 1.1, 0.5), samples.length - 1);
    for (let j = 1; j <= 8 && front < 1; j++) {
      const f = j / 8, p = add(add(hinge, scl(o, 1.9 * f)), [0, -1.9 * f * (1 - front), 0]);
      samples.push({ u, s: 0, k: front, p });
      stamp(p, 1.0 * (1 - front) + 0.2, samples.length - 1);
    }
  }
  // the root, the atrium kept out of the aorta, and the cuts
  const value = new Float32Array(total), cuts = new Float32Array(total).fill(-9), H = AORTA.wall / 2;
  for (let K = 0; K < nz; K++) for (let J = 0; J < ny; J++) for (let I = 0; I < nx; I++) {
    const i = I + nx * (J + ny * K), x = BOX.min[0] + I * CELL, y = BOX.min[1] + J * CELL, z = BOX.min[2] + K * CELL;
    const L = rootLocal(x, y, z);
    let a = sheet[i], cutA = topCut(x, y, z);
    let r = 9, cutR = -9;
    if (L.t > -2 && L.t < AORTA.height + 2 && L.rho < 22 && L.rho > 6) {
      const Rm = rootRadius(L.beta, L.t);
      r = Math.max(Math.abs(L.rho - Rm) - H - 0.12 * noise(x * 0.4, y * 0.4, z * 0.4), -0.9 - L.t);
      if (r < 2 && L.t < POST + 2) r = smin(r, hingeSd(x, y, z), 0.7);
      cutR = rootCut(L.t, L.a, x, z);
    }
    // nothing of the atrium's wall stands inside the aorta
    if (L.t > 0.3 && L.rho < 22) a = Math.max(a, rootRadius(L.beta, L.t) - H * 0.6 - L.rho);
    const d1 = cutOff(a, cutA), d2 = cutOff(r, cutR);
    value[i] = smin(d1, d2, 1.5);
    cuts[i] = d1 < d2 ? cutA : cutR;
  }
  const at = A => (x, y, z) => A[Math.round((x - BOX.min[0]) / CELL) + nx * (Math.round((y - BOX.min[1]) / CELL) + ny * Math.round((z - BOX.min[2]) / CELL))];
  return { n, samples, near: at(near), cuts: at(cuts), onGrid: at(value) };
}

// ----- paint -----
const mottle = (p, k = 0.08) => 1 + k * noise.fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 3) + 0.5 * k * noise(p[0] * 1.4, p[1] * 1.4, p[2] * 1.4);
// a point of the body: its colour, and which part it belongs to
function describe(F, p, n) {
  const [x, y, z] = p, L = rootLocal(x, y, z);
  const id = F.near(x, y, z), q = id >= 0 ? F.samples[id] : null;
  const Rm = L.t > -2 && L.t < 19 ? rootRadius(L.beta, L.t) : -99;
  const isRoot = L.t > 0.4 && Math.abs(L.rho - Rm) < AORTA.wall / 2 + 0.7 && L.a > 1.5;
  const onCut = smooth(-0.75, -0.2, F.cuts(x, y, z));
  // near the ring, within the fibrous thickening
  let ring = 1e9, ru = 0;
  if (y < 6.5) for (let i = 0; i < 360; i++) { const R = ringPoint(i / 360), d = Math.hypot(x - R[0], y - R[1], z - R[2]); if (d < ring) { ring = d; ru = i / 360; } }
  const part = ring < 2.3 ? 'ring' : isRoot ? 'aorta' : q && q.k > 0.5 ? 'curtain' : 'atrium';
  const inward = q ? sub(q.p, p) : [0, 0, 0];
  const atrial = q ? dot(sub(p, q.p), unit([-ringOutward(q.u)[0], 0.35, -ringOutward(q.u)[2]])) > 0 : len(inward) === 0;
  let c = atrial ? mixc(C.atrium, C.endocardium, 0.35 + 1.2 * noise.fbm(x * 0.2, y * 0.2, z * 0.2, 3))
    : mixc(C.epicardium, C.atriumOuter, clamp(0.45 + 1.6 * noise.fbm(x * 0.16, y * 0.3, z * 0.16, 3)));
  const k = q ? q.k : 0;
  if (k > 0) {
    // the curtain: pale, glistening fibres running from the ring up to the aorta
    const strands = noise(q.u * 260, q.s * 2.2, 1.7) * 0.6 + noise(q.u * 700, q.s * 4, 3.3) * 0.4;
    let f = mulc(C.curtain, 1 + 0.2 * strands);
    f = mixc(f, C.atriumOuter, 0.45 * smooth(0.0, 0.45, noise.fbm(x * 0.18, y * 0.18, z * 0.18, 3)));
    c = mixc(c, f, k);
  }
  // the aorta: a pale yellowish lining, deeper colour in the sinuses; pinker outside with a little fat
  const lining = L.rho < Math.max(0, Rm);
  const rootness = smooth(-0.6, 2.2, L.t) * (L.a > 0 ? 1 : 0) * clamp(1 - (Math.abs(L.rho - Rm) - 1.2) / 1.6);
  if (rootness > 0) {
    let a = lining ? mixc(C.aorta, C.curtain, clamp(0.45 + 1.5 * noise.fbm(x * 0.25, y * 0.25, z * 0.25, 3))) : mixc(C.aorta, C.atriumOuter, clamp(0.4 + 1.8 * noise.fbm(x * 0.3, y * 0.3, z * 0.3, 3)));
    if (lining) {
      // the pocket behind each cusp is shaded; the hinge line stands pale above it
      let under = 0;
      for (const s of SINUS) {
        const d = Math.atan2(Math.sin(L.beta - s), Math.cos(L.beta - s));
        if (Math.abs(d) < Math.PI / 3) under = Math.max(under, smooth(0.2, 2.0, hingeHeight(d) - L.t));
      }
      a = mulc(a, 1 - 0.3 * under - 0.12 * clamp((Rm - AORTIC.radius - 1.6) / 2.8));
      const line = hingeSd(x, y, z);
      if (line < 0.8) a = mixc(a, C.tip, 0.8 * (1 - smooth(0.1, 0.8, line)));
    }
    else a = mixc(mixc(a, C.atriumOuter, 0.2), C.fat, smooth(0.25, 0.55, noise.fbm(x * 0.3, y * 0.3, z * 0.3, 3)) * 0.5);
    c = mixc(c, a, rootness);
  }
  // next to the ring both take on the leaflet's colour at its hinge
  if (ring < 4) c = mixc(c, mixc(C.hinge, C.fibrous, atrial ? 0.25 : 0.45), (1 - smooth(1.2, 4, ring)) * (atrial ? 0.8 : 0.6) * (1 + 0.2 * noise(ru * 60, 2.2, 1.2)));
  c = mulc(c, mottle(p, 0.06) * (1 + 0.04 * noise(x * 0.9, y * 0.35, z * 0.9)));
  // the cut faces: the wall seen through, paler at its two faces
  if (onCut > 0) {
    const wall = isRoot ? mixc(C.aorta, C.cutLining, 0.55 + noise(x * 0.9, y * 0.9, z * 0.9)) : mixc(mixc(C.cutMuscle, C.cutDeep, 0.4 + 1.6 * noise(x * 0.8, y * 0.8, z * 0.8)), C.curtain, k);
    c = mixc(c, mulc(wall, mottle(p, 0.14)), onCut);
  }
  // (a little shade where the wall turns away from the cavity's light)
  return { c: mulc(c, 0.94 + 0.06 * clamp(n[1] + 0.5)), part };
}

export const PARTS = ['ring', 'atrium', 'curtain', 'aorta'];
// the triangles of the largest connected piece, and of any other that is not tiny
function largest(index) {
  const parent = new Map(), find = i => { if (!parent.has(i)) parent.set(i, i); while (parent.get(i) !== i) { parent.set(i, parent.get(parent.get(i))); i = parent.get(i); } return i; };
  for (let t = 0; t < index.length; t += 3) for (let k = 1; k < 3; k++) parent.set(find(index[t + k]), find(index[t]));
  const size = new Map();
  for (let t = 0; t < index.length; t += 3) size.set(find(index[t]), (size.get(find(index[t])) || 0) + 1);
  return index.filter((_, i) => size.get(find(index[i - (i % 3)])) >= 100);
}
// the body, meshed once; -> { ring, atrium, curtain, aorta } (one surface, split by part)
export function atriumBody({ budget = 26000 } = {}) {
  const F = field();
  const raw = sdfGeometry(F.onGrid, BOX.min, BOX.min.map((v, k) => v + (F.n[k] - 1) * CELL), CELL);
  const P = raw.attributes.position.array, N = raw.attributes.normal.array, I = raw.index.array, count = P.length / 3;
  const col = new Float32Array(count * 3), of = new Array(count);
  for (let i = 0; i < count; i++) {
    const d = describe(F, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]);
    col.set(d.c, i * 3); of[i] = d.part;
  }
  // simplified as one surface, then split, so that the parts share their edges
  const whole = simplifyMesh(P, col, N, Array.from(I), 0.04, budget, 0.8);
  const source = new Map();
  for (let i = 0; i < count; i++) source.set(P[i * 3] + ',' + P[i * 3 + 1] + ',' + P[i * 3 + 2], of[i]);
  const partOf = i => source.get(whole.positions[i * 3] + ',' + whole.positions[i * 3 + 1] + ',' + whole.positions[i * 3 + 2]);
  // (the grid leaves a fleck or two of a few triangles at the fibrous corners, floating free: they are taken out)
  const index = largest(whole.index);
  const tris = Object.fromEntries(PARTS.map(k => [k, []]));
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]], pa = partOf(a), pb = partOf(b), pc = partOf(c);
    tris[pa === pb || pa === pc ? pa : pb].push(a, b, c);
  }
  return Object.fromEntries(PARTS.map(k => [k, geometryOf({ ...whole, index: tris[k] })]));
}

