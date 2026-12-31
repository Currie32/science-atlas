// The left ventricle's shape in the valve's frame (step mv-2; plans/heart/mv-2-opened-heart.md): the chamber's compact wall, its
// thickness, the meshwork's depth and the planes of the dissection cut. Pure functions, no randomness; 1 unit = 1 mm; origin at the middle
// of the mitral ring, +y into the atrium, -x to the aorta, +z to the anterolateral commissure. Round the long axis an angle is
// theta = atan2(z, -x): 0 to the front (the aorta), +90 degrees to +z, 180 to the back. Depth below the ring's plane is h = -y.
//
// Numbers (the plan's "Numbers checked"): inner width, short axis, 53 ± 5 mm (Kawel-Boehm 2020), taken as the compact wall's inner
// surface; length ring to tip about 100 mm (worked out from the ring's movement, the same paper; drawn 101, step mv-2b); solid wall by segment from its table
// 26; meshwork's depth against the solid wall 0.57 ± 0.11, mean of segments 1 to 16 (10.1111/joa.13559). The bullet shape itself,
// the thinning to 4 mm at the very tip, how the meshwork's depth changes with height, and where the cut goes are our own.
import { ringPoint } from './mitralRing.js';

export const CHAMBER = { radius: 26.5, full: 28, apex: 97 };   // mm: compact inner radius, down to where it is that wide, the inner tip
export const TIP_WALL = 4.0;   // mm: the solid wall at the very tip

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// The opening: one plane, its normal toward the default camera's side (a little toward +z); what lies beyond it is cut away. It leaves both
// papillary muscles their wall.
const PHI = 22 * Math.PI / 180;
export const CUT = { n: [-Math.cos(PHI), 0, Math.sin(PHI)], d: 9 };
export const cutOut = (x, y, z) => CUT.n[0] * x + CUT.n[2] * z - CUT.d;   // above 0: cut away

export const theta = (x, z) => Math.atan2(z, -x);
export const atTheta = (t, r, h) => [-Math.cos(t) * r, -h, Math.sin(t) * r];

// the ring's radius and height seen from the long axis, by angle
const NT = 360;
const RING_TABLE = (() => {
  const r = new Float64Array(NT), y = new Float64Array(NT), pts = [];
  for (let i = 0; i < 1440; i++) { const p = ringPoint(i / 1440); pts.push([theta(p[0], p[2]), Math.hypot(p[0], p[2]), p[1]]); }
  pts.sort((a, b) => a[0] - b[0]);
  for (let i = 0, j = 0; i < NT; i++) {
    const t = -Math.PI + (i + 0.5) / NT * 2 * Math.PI;
    while (j < pts.length - 1 && pts[j + 1][0] < t) j++;
    const a = pts[j], b = pts[(j + 1) % pts.length], f = clamp((t - a[0]) / (b[0] - a[0] || 1));
    r[i] = a[1] + (b[1] - a[1]) * f; y[i] = a[2] + (b[2] - a[2]) * f;
  }
  return { r, y };
})();
function ringTable(t) {
  const x = ((t + Math.PI) / (2 * Math.PI)) * NT - 0.5, i = Math.floor(x), f = x - i, a = ((i % NT) + NT) % NT, b = (a + 1) % NT;
  return [RING_TABLE.r[a] + (RING_TABLE.r[b] - RING_TABLE.r[a]) * f, RING_TABLE.y[a] + (RING_TABLE.y[b] - RING_TABLE.y[a]) * f];
}
// the depth where the wall's muscle ends under the ring, and the ring's radius there
export const ringAt = t => { const [r, y] = ringTable(t); return { r, y, top: -y - 0.6 }; };

// the chamber's radius at depth h (below the shelf under the ring)
export function chamberRadius(h) {
  if (h <= CHAMBER.full) return CHAMBER.radius;
  const k = clamp((h - CHAMBER.full) / (CHAMBER.apex - CHAMBER.full));
  return CHAMBER.radius * Math.pow(Math.max(0, 1 - Math.pow(k, 1.8)), 0.7);   // a rounded cone
}
// the compact wall's inner radius: from just outside the ring it flares out over some 10 mm to the chamber's radius (the wall's shelf)
export function innerRadius(t, h) {
  const { r, top } = ringAt(t), k = clamp((h - top) / 11), flare = 1 - (1 - k) * (1 - k);
  const at = r + 1.2;
  return at + (chamberRadius(h) - at) * flare;
}

// The solid wall by segment (table 26): basal (segments 1 to 6), middle (7 to 12), near the tip (13 to 16), each by angle. The segments'
// middles: anterior 60 degrees, anteroseptal 0, inferoseptal -60, inferior -120, inferolateral 180, anterolateral 120; near the tip
// anterior 45, septal -45, inferior -135, lateral 135.
export const SEGMENTS = [
  { h: 16, at: [[60, 7.8], [0, 9.0], [-60, 8.8], [-120, 7.9], [180, 7.7], [120, 7.5]] },
  { h: 49, at: [[60, 6.7], [0, 7.4], [-60, 7.9], [-120, 7.0], [180, 6.5], [120, 6.6]] },
  { h: 76, at: [[45, 6.5], [-45, 6.8], [-135, 6.1], [135, 6.2]] },
];
function aroundAt(list, t) {
  const deg = (t * 180 / Math.PI + 720) % 360;
  const pts = list.map(([a, v]) => [(a + 360) % 360, v]).sort((a, b) => a[0] - b[0]);
  let j = pts.findIndex(p => p[0] > deg);
  if (j < 0) j = 0;
  const b = pts[j], a = pts[(j + pts.length - 1) % pts.length];
  const span = (b[0] - a[0] + 360) % 360 || 360, f = ((deg - a[0] + 360) % 360) / span;
  const s = f * f * (3 - 2 * f);
  return a[1] + (b[1] - a[1]) * s;
}
export function solidThickness(t, h) {
  const k = step(82, CHAMBER.apex, h);
  return k ? segmentThickness(t, h) * (1 - k) + TIP_WALL * k : segmentThickness(t, h);
}
function segmentThickness(t, h) {
  const [B, M, A] = SEGMENTS;
  if (h <= B.h) return aroundAt(B.at, t);
  if (h <= M.h) { const f = step(B.h, M.h, h); return aroundAt(B.at, t) * (1 - f) + aroundAt(M.at, t) * f; }
  if (h <= A.h) { const f = step(M.h, A.h, h); return aroundAt(M.at, t) * (1 - f) + aroundAt(A.at, t) * f; }
  return aroundAt(A.at, t);
}

// the compact wall's outer radius: near the ring it draws in with a round shoulder (the groove where the atrium meets the ventricle)
export function outerRadius(t, h) {
  const { r, top } = ringAt(t);
  const full = innerRadius(t, Math.max(h, top + 11)) + solidThickness(t, h);
  const k = clamp((h - top) / 11), round = Math.sqrt(1 - (1 - k) * (1 - k));
  return r + 3.6 + (full - r - 3.6) * round;
}

// the meshwork's depth against the solid wall, by depth below the ring: little near the ring, deep low down
const DEPTH = [[4, 0.15], [10, 0.55], [20, 0.75], [34, 0.8], [50, 0.9], [64, 0.95], [90, 0.95]];
export function depthRatio(h) {
  if (h <= DEPTH[0][0]) return DEPTH[0][1];
  for (let i = 1; i < DEPTH.length; i++) if (h <= DEPTH[i][0]) {
    const [a, x] = DEPTH[i - 1], [b, y] = DEPTH[i];
    return x + (y - x) * (h - a) / (b - a);
  }
  return DEPTH[DEPTH.length - 1][1];
}
// The upper septum and the way out to the aorta are smooth: how much of the meshwork is there (0 .. 1) at angle t and depth h
export function meshworkThere(t, h) {
  const deg = t * 180 / Math.PI;
  const septal = step(-105, -75, deg) * (1 - step(40, 75, deg));
  return 1 - 0.85 * septal * (1 - step(26, 46, h));
}
// (never more than the room near the tip leaves)
export const meshworkDepth = (t, h) => Math.min(solidThickness(t, h) * depthRatio(h) * meshworkThere(t, h), 0.7 * chamberRadius(h));

// a point on the compact wall's inner surface (+ into the wall, - into the chamber)
export const wallPoint = (t, h, into = 0) => atTheta(t, innerRadius(t, h) + into, h);
