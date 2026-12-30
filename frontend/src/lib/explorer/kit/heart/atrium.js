// What is above the ring (step mv-2; plans/heart/mv-2-opened-heart.md): a collar of the left atrium's floor, the curtain (the sheet of
// fibrous tissue in which the front leaflet's base runs up to the aortic valve) and the near part of the aortic ring with a little of the
// aorta's wall. Pure and seeded; 1 unit = 1 mm, the valve's frame. The collar and the curtain are one sheet round the whole ring, so that
// the atrium runs into the leaflets without a step; the sheet starts inside the ring's fibrous cord.
//
// Numbers: the aortic ring is 23 ± 5 mm across (Kawel-Boehm 2020, table 42) and lies at about 120 degrees to the mitral ring (112 ± 7 to
// 131 ± 7 over a beat, Bai 2014: 122 drawn). The fibrous corners (trigones) are 25.2 ± 3.5 mm apart (Barry 2023). Our estimate, with no
// source: the collar 12 mm high and 1.6 mm thick, the curtain 6 to 9 mm long, the aorta's wall 7 mm high. The aortic valve's cusps are
// left out.
import * as THREE from 'three';
import { makeNoise3 } from '../noise.js';
import { ringPoint, ringOutward } from './mitralRing.js';
import { C, mixc, mulc, clamp, add, scl, sub, unit, dot, cross, mix, len } from './mitralSurface.js';

const noise = makeNoise3('mitral-atrium');
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const COLLAR = { height: 12, thick: 1.6 };
export const AORTA = { diameter: 23, angle: 122, curtain: 7, wall: 7 };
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

// the sheet's middle surface at (u, s): s from the ring (0) to its top (1). k: how much of the curtain it is (1 between the corners)
function middle(u, s) {
  const w = ((u % 1) + 1.5) % 1 - 0.5, past = Math.abs(w) - UT, k = 1 - smooth(0, 0.085, past);
  const R = ringPoint(u), o = ringOutward(u), thick = thickness(u, s);
  const lateral = Math.abs(R[2]) / 19, flare = 1.8 + 2.4 * lateral * lateral;
  const height = COLLAR.height + 1.3 * noise(u * 14, 2.2, 0.6) + 0.5 * noise(u * 45, 5.2, 1.6);
  const top = add(R, add(scl(o, flare + thick / 2), [0, height, 0]));
  const beta = BETA0 * clamp(w / UT, -1, 1);
  const t = mix(top, AORTIC.at(beta), k);
  let p = mix(add(R, scl(o, (1 - k) * thick * 0.4)), t, s);
  const bulge = Math.sin(Math.PI * s);
  p = add(p, scl(o, (1 - k) * flare * 0.3 * bulge));
  p = add(p, scl([0.9, 0.3, 0], k * 1.1 * bulge));
  // fine folds of the lining
  p = add(p, scl(o, 0.22 * noise(u * 90, s * 3.5, 4.1) * s * (1 - k)));
  return { p, k, o };
}
function thickness(u, s) {
  const w = ((u % 1) + 1.5) % 1 - 0.5, corner = Math.exp(-(((Math.abs(w) - UT) / 0.035) ** 2));
  const k = 1 - smooth(0, 0.085, Math.abs(w) - UT);
  return (1 - k) * COLLAR.thick + k * 1.25 + corner * 1.1 * (1 - s * 0.6);
}

// a mesh from a grid of points with their colours; flip: which way round its triangles go
function grid(nu, nv, f, wrap) {
  const P = [], COL = [], IDX = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(wrap ? (i % nu) / nu : i / nu, j / nv); P.push(...q.p); COL.push(...q.c); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    IDX.push(a, b, b + 1, a, b + 1, a + 1);
  }
  return { P, COL, IDX };
}
// joins pieces into one geometry; each is turned so that its faces look along want(centroid)
function join(pieces) {
  const P = [], COL = [], IDX = [];
  for (const [g, want] of pieces) {
    const first = P.length / 3, pt = i => [g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]];
    P.push(...g.P); COL.push(...g.COL);
    for (let t = 0; t < g.IDX.length; t += 3) {
      const [a, b, c] = [g.IDX[t], g.IDX[t + 1], g.IDX[t + 2]], A = pt(a), B = pt(b), D = pt(c);
      const f = cross(sub(B, A), sub(D, A));
      if (len(f) < 1e-9) continue;
      const w = want(scl(add(add(A, B), D), 1 / 3));
      if (dot(f, w) >= 0) IDX.push(first + a, first + b, first + c); else IDX.push(first + a, first + c, first + b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P.map(v => Math.round(v * 256) / 256), 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(COL.map(v => Math.round(clamp(v) * 255) / 255), 3));
  out.setIndex(IDX);
  out.computeVertexNormals();
  return out;
}

// ----- colours -----
const mottle = (p, k = 0.08) => 1 + k * noise.fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 3) + 0.5 * k * noise(p[0] * 1.4, p[1] * 1.4, p[2] * 1.4);
function sheetColour(u, s, p, atrial, k) {
  // the collar: the atrium's pale lining inside, redder muscle showing through outside
  let c = atrial ? mixc(C.atrium, C.endocardium, 0.35 + 1.2 * noise.fbm(p[0] * 0.2, p[1] * 0.2, p[2] * 0.2, 3))
    : mixc(C.atriumOuter, C.cutMuscle, clamp(0.3 + 2 * noise.fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 3)));
  if (k > 0) {
    // the curtain: pale, glistening fibres running from the ring up to the aorta
    const strands = noise(u * 260, s * 2.2, 1.7) * 0.6 + noise(u * 700, s * 4, 3.3) * 0.4;
    let f = mulc(C.curtain, 1 + 0.12 * strands + 0.06 * noise.fbm(p[0] * 0.35, p[1] * 0.35, p[2] * 0.35, 3));
    f = mixc(f, C.atriumOuter, 0.35 * smooth(0.1, 0.5, noise.fbm(p[0] * 0.18, p[1] * 0.18, p[2] * 0.18, 3)) * (atrial ? 0.6 : 1));
    c = mixc(c, f, k);
  }
  // next to the ring both take on the leaflet's colour at its hinge, so that no edge shows
  c = mixc(c, C.hinge, (1 - smooth(0.0, 0.3, s)) * 0.75);
  return mulc(c, mottle(p));
}

// the collar and the curtain, as two meshes of one sheet
export function atriumSheet() {
  const NS = 22, make = (from, to, nu) => {
    const at = x => from + (to - from) * x;
    const face = side => grid(nu, NS, (x, s) => {
      const u = at(x), m = middle(u, s), e = 0.002;
      const du = sub(middle(u + e, s).p, middle(u - e, s).p), ds = sub(middle(u, Math.min(1, s + 0.01)).p, middle(u, Math.max(0, s - 0.01)).p);
      let n = unit(cross(du, ds));
      if (dot(n, scl(m.o, -1)) + 0.3 * n[1] < 0) n = scl(n, -1);
      const p = add(m.p, scl(n, side * thickness(u, s) / 2));
      return { p, c: sheetColour(u, s, p, side > 0, m.k), n };
    });
    // the cut edge along the top: rounded from one face to the other
    const rim = grid(nu, 6, (x, v) => {
      const u = at(x), m = middle(u, 1), below = middle(u, 0.98), e = 0.002;
      const du = sub(middle(u + e, 1).p, middle(u - e, 1).p), up = unit(sub(m.p, below.p));
      let n = unit(cross(du, up));
      if (dot(n, scl(m.o, -1)) + 0.3 * n[1] < 0) n = scl(n, -1);
      const a = Math.PI * v, th = thickness(u, 1) / 2;
      const p = add(m.p, add(scl(n, th * Math.cos(a)), scl(up, th * 0.55 * Math.sin(a))));
      const edge = Math.abs(v - 0.5) * 2;
      let c = mixc(C.cutMuscle, C.cutDeep, 0.4 + 1.6 * noise(p[0] * 0.8, p[1] * 0.8, p[2] * 0.8));
      c = mixc(c, C.cutLining, smooth(0.55, 0.95, edge));
      c = mixc(c, mulc(C.curtain, 0.95), m.k);
      return { p, c: mulc(c, mottle(p, 0.14)) };
    });
    const centreline = p => {   // out of the sheet: from the middle surface to the point
      const u = (Math.atan2(p[2], -p[0]) / (2 * Math.PI) + 1) % 1;
      return ringOutward(u);
    };
    const inner = face(1), outer = face(-1);
    const out = q => scl(centreline(q), -1), upward = () => [0, 1, 0];
    return join([[inner, out], [outer, centreline], [rim, upward]]);
  };
  return { atrium: make(UT, 1 - UT, 190), curtain: make(-UT, UT, 60) };
}

// the near part of the aortic ring (a fibrous cord) and a little of the aorta's wall above it, cut at the top and at both sides
export function aorticRoot() {
  const { at, normal } = AORTIC, B = 95 * Math.PI / 180, W = 80 * Math.PI / 180;
  const radial = b => unit(sub(at(b), AORTIC.centre));
  const cord = grid(80, 10, (x, y) => {
    const b = -B + 2 * B * x, a = y * 2 * Math.PI, r = 1.15 + 0.25 * noise(x * 40, 3.3, 0.2) + 0.45 * Math.exp(-(((Math.abs(b) - BETA0) / 0.25) ** 2));
    const end = Math.min(1, 0.15 + 4 * Math.min(x, 1 - x));
    const p = add(at(b), add(scl(radial(b), r * end * Math.cos(a)), scl(normal, r * end * Math.sin(a))));
    return { p, c: mulc(C.fibrous, mottle(p, 0.14)) };
  });
  const TH = 1.7, height = (b) => AORTA.wall + 0.6 * noise(b * 6, 1.1, 7.7);
  // the wall bulges outward above the ring (the sinus behind a cusp)
  const wallAt = (b, t, side) => add(at(b, 1.9 * Math.sin(Math.PI * Math.min(1, t * 0.95)) + side * TH / 2), scl(normal, height(b) * t));
  const face = side => grid(70, 14, (x, t) => {
    const b = -W + 2 * W * x, p = wallAt(b, t, side);
    const inside = side < 0;
    let c = inside ? mixc(C.aorta, C.curtain, 0.4 + noise.fbm(p[0] * 0.25, p[1] * 0.25, p[2] * 0.25, 3)) : mixc(C.aorta, C.atriumOuter, clamp(0.45 + 1.6 * noise.fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 3)));
    c = mixc(c, C.curtain, 1 - smooth(0, 0.25, t));
    return { p, c: mulc(c, mottle(p)) };
  });
  const cut = (p, v) => { let c = mixc(C.aorta, C.cutLining, 0.5); c = mixc(c, C.curtain, smooth(0.6, 0.95, Math.abs(v - 0.5) * 2)); return mulc(c, mottle(p, 0.18)); };
  const top = grid(70, 4, (x, v) => { const b = -W + 2 * W * x, p = wallAt(b, 1, 2 * v - 1); return { p, c: cut(p, v) }; });
  const sides = [-1, 1].map(s => grid(14, 4, (t, v) => { const p = wallAt(s * W, t, 2 * v - 1); return { p, c: cut(p, v) }; }));
  const axis = p => { const d = sub(p, AORTIC.centre), h = dot(d, normal); return unit(sub(d, scl(normal, h))); };
  return join([
    [cord, p => { const q = axis(p), b = Math.atan2(dot(q, AORTIC.e2), dot(q, AORTIC.e1)); return sub(p, at(b)); }],
    [face(1), axis], [face(-1), p => scl(axis(p), -1)], [top, () => normal],
    ...sides.map((g, i) => [g, () => { const s = i ? 1 : -1; return add(scl(AORTIC.e2, s * Math.cos(W)), scl(AORTIC.e1, -Math.sin(W))); }]),
  ]);
}

export const sheetMiddle = middle;
export const curtainLength = () => len(sub(AORTIC.at(0), ringPoint(0)));
