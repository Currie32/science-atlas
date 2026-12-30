// The leaflets' surface as it is meshed, and its paint (step mv-1b): one definition for the leaflet itself (kit/heart/mitral.js) and for what
// makes its ventricular face, the arriving cords' fibres as relief of it (mitralRelief.js) and the cords' feet (mitralCords.js). Pure and seeded;
// 1 unit = 1 mm. The colours and the low bumps are our own, from photographs of human valves.
import * as THREE from 'three';
import { makeNoise3 } from '../noise.js';
import { RING_LENGTH } from './mitralRing.js';
import { leafletPoint, leafletNormal, leafletThickness, leafletLength, smooth, isAnterior, commissureDistance } from './mitralLeaflets.js';

export const noise = makeNoise3('mitral-paint');
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const COLORS = {
  clear: 0xcfae9b, rough: 0xe2cdb1, hinge: 0xbd8674, ridge: 0xefe4cb, edge: 0xecdcc2, vessel: 0x9d5348,
  cord: 0xe7dabd, cordTip: 0xd9c0ac,
  muscle: 0x8a3b31, groove: 0x5f251f, sheen: 0xab5a4c, tip: 0xdcc3ae,
  fibrous: 0xd9c0a4, endocardium: 0xcda390, cut: 0x935447, wallInner: 0xbc8273, pale: 0xc79a86,
  // the ventricle and the atrium round the valve (step mv-2)
  endo: 0x8c473d, endoDeep: 0x6d332d, endoPale: 0xb98a78, wallShadow: 0x2c1211, wallMuscle: 0x90473b, epicardium: 0xb98474,
  cutMuscle: 0x8e3d32, cutDeep: 0x762e28, cutLining: 0xc99c88, fat: 0xdbbc7a, fatShade: 0xbe9457,
  atrium: 0xc9a092, atriumOuter: 0xa86a5d, curtain: 0xdcc7a9, aorta: 0xd6b39c,
};
export const C = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, lin(v)]));
export const mixc = (a, b, t) => { const k = clamp(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => scl(a, 1 / (len(a) || 1));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix = (a, b, t) => add(a, scl(sub(b, a), t));

// ----- the low bumps: the rough zone is irregular low mounds where cords arrive, the clear zone smooth and taut -----
// where the cords arrive: the 3D points of the insertions (from mitralCords.js), and how near p is to them (0 .. 1)
export function insertPoints(inserts, open) { return inserts.map(i => leafletPoint(i.u, i.v, open)); }
export function density(p, points) {
  let d = 0;
  for (const q of points) {
    const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], r2 = x * x + y * y + z * z;
    if (r2 < 16) d += Math.exp(-r2 / 3.2);
  }
  return Math.min(1, d);
}
export function bumpAt(u, v, atrial, near) {
  const rough = smooth(0.52, 0.74, v), x = u * RING_LENGTH, y = v * 22, side = atrial ? 1.0 : 2.0;
  const low = Math.max(0, noise(x * 0.62, y * 0.58, side * 3.7) + 0.25 * noise(x * 1.0, y * 0.95, side * 7.1));
  const k = atrial ? 0.45 : 1;
  const comm = 0.3 + 0.7 * smooth(0.012, 0.06, commissureDistance(u));   // smooth at the commissures
  return comm * rough * k * (0.05 * noise(x * 0.5, y * 0.55, side * 1.9) + (0.05 + 0.2 * near) * low) + 0.012 * noise(x * 0.3, y * 0.35, side);
}

// half the thickness plus the bumps: how far a face of the leaflet stands from the middle surface at (u, v), at point p
export const faceOffset = (u, v, atrial, p, points) => leafletThickness(u, v) / 2 + bumpAt(u, v, atrial, density(p, points));

// ----- paint -----
export function leafletColour(u, v, atrial) {
  const x = u * RING_LENGTH, y = v * 20, rough = smooth(0.5, 0.72, v), hinge = 1 - smooth(0.02, 0.24, v), post = isAnterior(u) ? 0 : 1;
  let c = mixc(C.clear, C.rough, rough);
  c = mixc(c, C.hinge, hinge * (atrial ? 0.75 : 0.6));
  // faint fibres along the clear zone, mottling, and a few small vessels near the ring
  const fibre = noise(x * 1.4, y * 0.22, 1.3) * 0.6 + noise(x * 3.1, y * 0.35, 4.2) * 0.4;
  c = mulc(c, 1 + 0.085 * noise.fbm(x * 0.35, y * 0.35, 2.1, 3) + 0.018 * fibre * (1 - rough) + 0.05 * noise(x * 1.1, y * 1.1, 6.6) * rough);
  c = mixc(c, C.vessel, hinge * 0.55 * smooth(0.28, 0.5, noise.fbm(x * 0.9, y * 0.8, 9.1, 3)) + 0.18 * post * hinge);
  return mixc(c, C.edge, smooth(0.93, 1.0, v) * 0.7);
}

// ----- the ventricular face round one point (u0, v0): local millimetres, x across the leaflet, y toward the ring -----
export function faceFrame(u0, v0, open, points) {
  const e = 0.002;
  const span = len(sub(leafletPoint(u0 + e, v0, open), leafletPoint(u0 - e, v0, open))) / (2 * e) || 1;
  const L = leafletLength(u0);
  const at = (x, y, lift = 0) => {
    const u = u0 + x / span, v = v0 - y / L, vc = clamp(v, 0.02, 1);
    let m = leafletPoint(u, vc, open);
    const n = scl(leafletNormal(u, vc, open), -1);   // out of the ventricular face
    // beyond the free edge: straight on along the leaflet's own direction
    if (v > 1) m = add(m, scl(unit(sub(leafletPoint(u, 1, open), leafletPoint(u, 0.93, open))), (v - 1) * L));
    const off = faceOffset(u, vc, false, m, points);
    return { p: add(m, scl(n, off + lift)), n, u, v: vc };
  };
  const o = at(0, 0), across = unit(sub(at(0.4, 0).p, at(-0.4, 0).p)), toRing = unit(sub(at(0, 0.4).p, at(0, -0.4).p));
  return { at, origin: o.p, normal: o.n, across, toRing, room: v0 * L, L };
}
