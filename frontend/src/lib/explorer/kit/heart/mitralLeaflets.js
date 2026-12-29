// The two leaflets as one continuous skirt from the ring (step mv-1). leafletPoint(u, v, open) is the middle surface: u round the ring
// (0 = front middle of the anterior leaflet), v from the ring (0) to the free edge (1), open 0 closed .. 1 wide open. The arc length from
// the ring to the edge is the same for every open: each profile is a curve drawn by its tangent angle and only the angle changes with open
// (mv-3 will move it). Pure and seeded; 1 unit = 1 mm; frame as kit/heart/mitralRing.js.
//
// Numbers (plans/heart/PLAN-mitral-valve.md): leaflet length anterior 27 ± 3 mm, posterior (middle) 16 ± 4 mm; area 7.3 ± 1.8 and
// 6.4 ± 1.8 cm2 up to the closure line; closed, the meeting line 10.1 ± 2.8 mm under the ring (Henry 2022, early systole, 3D echo);
// thickness, ages 20 to 59, 1.60 and 1.13 mm (Sahasakul 1988, abstract). Drawn: 28.5 and 18 mm (inside 1 SD, so that the edges can
// meet over some millimetres with the ring as measured). The anterior leaflet is one rounded sail over 36 % of the ring; the posterior
// has three scallops with clefts, the middle one the largest (Ranganathan 1970); zones: rough near the edge, clear, and a basal zone on
// the posterior leaflet (Ranganathan 1970). The shape of the closed curve, the open angles, the clefts' width and depth, the bumps and the
// fibre ridges are our own, drawn from photographs of human valves (no source gives them).
import { createRng } from '../../rng.js';
import { makeNoise3 } from '../noise.js';
import { RING, ringPoint, ringOutward } from './mitralRing.js';

export const LEAFLET = {
  uc: RING.anteriorShare / 2,   // the commissures are at u = +/- uc
  antLength: 28.5, postLength: 18, commLength: 10,
  thickness: { anterior: 1.6, posterior: 1.13 },
  clefts: [0.30, 0.70],         // where the posterior leaflet is notched (share of its own length of ring)
};
const UC = LEAFLET.uc;
export const DEG = Math.PI / 180;
const noise = makeNoise3('mitral-leaflet');
const rng = createRng('mitral-tabs');
// small tabs on the free edge (where cords go in) and unevenness of it
const TABS = Array.from({ length: 34 }, () => ({ u: rng.next(), a: 0.5 + rng.next() * 0.7, w: 0.008 + rng.next() * 0.008 }));

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapU = u => { const w = ((u % 1) + 1) % 1; return w > 0.5 ? w - 1 : w; };   // -0.5 .. 0.5
export const isAnterior = u => Math.abs(wrapU(u)) <= UC + 1e-9;
// the posterior leaflet's own coordinate: 0 at the anterolateral commissure, 1 at the posteromedial one
export const postP = u => clamp(((((u % 1) + 1) % 1) - UC) / (1 - 2 * UC));
export const uOfP = p => UC + p * (1 - 2 * UC);
// the closure line's own coordinate (-1 .. 1, anterolateral +1) of the profile at u
export const closureS = u => (isAnterior(u) ? wrapU(u) / UC : 1 - 2 * postP(u));
export const uOfS = (s, anterior) => (anterior ? s * UC : uOfP((1 - s) / 2));

// ----- the closure line: a crescent in the x-z plane, from commissure to commissure -----
const CLOSE = { xm: 5.5, k: 12, zc: 15.5, yMid: -3.9, yComm: -6.5 };
export function closureLine(s) {
  return [CLOSE.xm - CLOSE.k * s * s, CLOSE.yMid + (CLOSE.yComm - CLOSE.yMid) * s * s, CLOSE.zc * s];
}
// the horizontal normal of the closure line, toward the posterior side
function closureNormal(s) {
  const dx = -2 * CLOSE.k * s, dz = CLOSE.zc, l = Math.hypot(dx, dz);
  return [dz / l, -dx / l];   // (x, z)
}

// the lesser of the two, with a rounded corner
const rounded = (a, b) => { const h = Math.max(0, 0.3 - Math.abs(a - b)) / 0.3; return Math.max(0, Math.min(a, b) - h * h * 0.075); };

// ----- the free edge: how long the leaflet is at u, from the ring to the edge, along the leaflet -----
export function leafletLength(u) {
  const irregular = 0.8 * noise(u * 45, 2.3, 0.7) + 0.55 * noise(u * 110, 5.1, 1.9) + TABS.reduce((s, t) => s + t.a * Math.exp(-(((wrapU(u - t.u)) / t.w) ** 2)), 0) * 1.0 - 0.45;
  const edgeFade = smooth(0, 0.03, Math.abs(Math.abs(wrapU(u)) - UC));   // no jump at the commissures
  return smoothLength(u) + irregular * edgeFade;
}

// the length without the small unevenness of the free edge: the leaflet's SHAPE goes by this one (the edge's unevenness only cuts or adds at
// the end), so that the columns next to each other do not fold into pleats
export function smoothLength(u) {
  let L;
  if (isAnterior(u)) {
    const p = wrapU(u) / UC;   // -1 .. 1
    // rising from the commissure as a rounded wedge, not a sharp notch
    L = LEAFLET.commLength + (LEAFLET.antLength - LEAFLET.commLength) * rounded(Math.max(0, Math.cos(p * Math.PI / 2)) ** 0.55, (1 - Math.abs(p)) * 3);
  } else {
    const p = postP(u), [c1, c2] = LEAFLET.clefts, C = LEAFLET.commLength;
    const lobe = (a, b, lo0, lo1, hi) => { const t = clamp((p - a) / (b - a)), base = lo0 + (lo1 - lo0) * t; return base + (hi - base) * rounded(Math.sin(Math.PI * t) ** 0.55, Math.min(a === 0 ? t * 3 : 9, b === 1 ? (1 - t) * 3 : 9)); };
    if (p < c1) L = lobe(0, c1, C, 10.8, 15.2);
    else if (p < c2) L = lobe(c1, c2, 10.8, 10.8, LEAFLET.postLength);
    else L = lobe(c2, 1, 10.8, C, 15.0);
    for (const c of LEAFLET.clefts) L -= 1.6 * Math.exp(-(((p - c) / 0.018) ** 2));   // the deepest of each notch
  }
  return L;
}

// ----- thickness, mm: zones (hinge, clear, rough), each leaflet's mean about its sourced value -----
export function leafletThickness(u, v) {
  const a = smooth(UC - 0.04, UC + 0.04, Math.abs(wrapU(u)));   // 0 anterior .. 1 posterior, blended over the commissure
  const zone = (hinge, clear, rough, vr) => {
    const h = 1 - smooth(0.0, 0.2, v), r = smooth(vr - 0.1, vr + 0.1, v);
    return clear + (hinge - clear) * h + (rough - clear) * r;
  };
  const ant = zone(1.9, 1.15, 2.15, 0.63), post = zone(1.35, 0.8, 1.33, 0.5);
  let t = ant + (post - ant) * a;
  const rough = smooth(0.55, 0.75, v);
  t *= 1 + rough * 0.14 * noise(u * 75, v * 12, 3.1) + 0.06 * noise(u * 30, v * 6, 4.4);
  t *= 1 - 0.2 * smooth(0.93, 1.0, v);   // the edge itself is a little thinner
  t *= 0.55 + 0.45 * smooth(0.008, 0.055, commissureDistance(u));   // the small fan of tissue at each commissure is thin
  return t;
}

// ----- the profile: the curve from the ring to the edge, in the vertical plane through the ring point and the closure line -----
const N = 96;
const bez = (P, t) => { const m = 1 - t; return [0, 1].map(k => m * m * m * P[0][k] + 3 * m * m * t * P[1][k] + 3 * m * t * t * P[2][k] + t * t * t * P[3][k]); };
const cache = new Map();

// The closed curve, then the angles (below the horizontal, toward the middle of the orifice) along the arc length, for closed and open.
function makeProfile(u) {
  const R = ringPoint(u), s = closureS(u), C = closureLine(s), n = closureNormal(s), ant = isAnterior(u);
  // the two atrial faces meet: each leaflet's middle stands half its thickness to its own side of the closure line
  const off = (leafletThickness(u, 0.85) / 2 + 0.06) * smooth(1.0, 0.75, Math.abs(s)) * (ant ? -1 : 1);
  const T = [C[0] + n[0] * off, C[1], C[2] + n[1] * off];
  let ex = T[0] - R[0], ez = T[2] - R[2];
  let H = Math.hypot(ex, ez);
  const out = ringOutward(u);
  if (H < 0.6) { ex = -out[0]; ez = -out[2]; H = 0.6; }
  const l = Math.hypot(ex, ez);
  const e = [ex / l, ez / l];
  const L = leafletLength(u);
  const a0 = (ant ? 24 : 16) * DEG, m0 = 0.36 * H, m1 = Math.min(4.5, 0.35 * H + 1);
  const P = [[0, R[1]], [m0 * Math.cos(a0), R[1] - m0 * Math.sin(a0)], [H, T[1] + m1], [H, T[1]]];
  const pts = [];
  for (let i = 0; i <= 80; i++) pts.push(bez(P, i / 80));
  // the tail: straight down from the closure line, a little curved toward the other leaflet (the edges curl into each other)
  for (let i = 1; i <= 60; i++) pts.push([H, T[1] - i * 0.3]);
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let j = 0;
  const closed = [], Ls = smoothLength(u);
  for (let i = 0; i < N; i++) {
    const sm = (i + 0.5) / N * L;
    while (j < pts.length - 2 && acc[j + 1] < sm) j++;
    closed.push(Math.atan2(-(pts[j + 1][1] - pts[j][1]), pts[j + 1][0] - pts[j][0]));
  }
  // open: the leaflets hang down into the ventricle, the edges turned back toward the wall
  const open = [];
  for (let i = 0; i < N; i++) {
    const v = (i + 0.5) / N * L / Ls, w = smooth(0, 0.7, v);
    open.push(ant ? (60 + (94 - 60) * w) * DEG : (82 + (97 - 82) * w) * DEG);
  }
  const vClose = Math.min(1, acc[80] / L);
  return { R, e, L, T, closed, open, vClose, ant, s };
}
export function profile(u) {
  const key = Math.round((((u % 1) + 1) % 1) * 100000);
  let p = cache.get(key);
  if (!p) { p = makeProfile(key / 100000); cache.set(key, p); }
  return p;
}

// The curve for one profile at `open`: N+1 points [x, y, z], evenly spaced in arc length.
const curves = new Map();
export function profileCurve(u, open) {
  const key = Math.round((((u % 1) + 1) % 1) * 100000) + ':' + open;
  let c = curves.get(key);
  if (c) return c;
  const p = profile(u), h = p.L / N, out = [[p.R[0], p.R[1], p.R[2]]];
  let d = 0, y = p.R[1];
  for (let i = 0; i < N; i++) {
    const th = p.closed[i] + (p.open[i] - p.closed[i]) * open;
    d += Math.cos(th) * h; y -= Math.sin(th) * h;
    out.push([p.R[0] + p.e[0] * d, y, p.R[2] + p.e[1] * d]);
  }
  curves.set(key, out);
  return out;
}

// the middle surface of the leaflets. At the commissures the two leaflets' curves turn a corner tighter than the leaflet is thick (its two
// faces would pass through each other), so the surface is rounded there over about a millimetre of the ring
export function leafletPoint(u, v, open = 0) {
  // over about 7 mm of ring on each side the corner is turned as a broad thin fan, more broadly toward the free edge
  const d = commissureDistance(u), w = (0.026 + 0.026 * smooth(0.25, 0.85, v)) * (1 - smooth(0.012, 0.075, d));
  if (w < 1e-5) return rawPoint(u, v, open);
  const out = [0, 0, 0];
  [[-1, 1], [-0.75, 2], [-0.5, 3], [-0.25, 4], [0, 5], [0.25, 4], [0.5, 3], [0.75, 2], [1, 1]].forEach(([k, weight]) => rawPoint(u + k * w, v, open).forEach((x, i) => { out[i] += x * weight / 25; }));
  return out;
}
// how far (in u) from the nearer commissure
export const commissureDistance = u => Math.abs(Math.abs(wrapU(u)) - UC);
function rawPoint(u, v, open) {
  const c = profileCurve(u, open), t = clamp(v) * N, i = Math.min(N - 1, Math.floor(t)), f = t - i, a = c[i], b = c[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// the atrial normal (toward the atrium side of the leaflet) at (u, v)
export function leafletNormal(u, v, open = 0) {
  const du = 0.004, dv = 0.015;
  const a = leafletPoint(u - du, v, open), b = leafletPoint(u + du, v, open);
  const c = leafletPoint(u, Math.max(0, v - dv), open), d = leafletPoint(u, Math.min(1, v + dv), open);
  const tu = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], tv = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
  const n = [tu[1] * tv[2] - tu[2] * tv[1], tu[2] * tv[0] - tu[0] * tv[2], tu[0] * tv[1] - tu[1] * tv[0]];
  const l = Math.hypot(...n) || 1;
  return n.map(x => x / l);
}

// The measures of the leaflets (closed): length in the middle of each, area up to the closure line, depth of the contact under the ring line.
export function leafletMeasures() {
  const area = sel => {
    const NU = 240, NV = 24;
    let A = 0;
    for (let i = 0; i < NU; i++) {
      const u0 = i / NU, u1 = (i + 1) / NU, um = (u0 + u1) / 2;
      if (sel !== (isAnterior(um))) continue;
      for (let j = 0; j < NV; j++) {
        const q = [leafletPoint(u0, (j / NV) * profile(u0).vClose, 0), leafletPoint(u1, (j / NV) * profile(u1).vClose, 0), leafletPoint(u1, ((j + 1) / NV) * profile(u1).vClose, 0), leafletPoint(u0, ((j + 1) / NV) * profile(u0).vClose, 0)];
        const tri = (a, b, c) => { const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return 0.5 * Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]); };
        A += tri(q[0], q[1], q[2]) + tri(q[0], q[2], q[3]);
      }
    }
    return A / 100;   // cm2
  };
  return { antLength: leafletLength(0), postLength: leafletLength(0.5), antArea: area(true), postArea: area(false) };
}
export function ringLineY(x) {
  const front = ringPoint(0), back = ringPoint(0.5);
  return front[1] + (back[1] - front[1]) * clamp((x - front[0]) / (back[0] - front[0]));
}

// Where the two leaflets meet, at `open`, in the middle (the front-to-back plane, z = 0): the points of the anterior leaflet's middle surface
// that are within the two half thicknesses (and `slack`) of the posterior one. depth: the lowest of them below the line from the ring's
// front to its back; length: how far up that contact runs.
export function coaptation(open = 0, slack = 0.35) {
  const N2 = 400, post = [];
  for (let i = 0; i <= N2; i++) post.push([leafletPoint(0.5, i / N2, open), leafletThickness(0.5, i / N2)]);
  const touch = [];
  for (let i = 0; i <= N2; i++) {
    const v = i / N2, a = leafletPoint(0, v, open), t = leafletThickness(0, v);
    for (const [p, tp] of post) if (Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) <= (t + tp) / 2 + slack) { touch.push(a); break; }
  }
  if (!touch.length) return { depth: null, length: 0 };
  const low = touch.reduce((m, p) => (p[1] < m[1] ? p : m)), high = touch.reduce((m, p) => (p[1] > m[1] ? p : m));
  return { depth: ringLineY(low[0]) - low[1], length: high[1] - low[1] };
}
