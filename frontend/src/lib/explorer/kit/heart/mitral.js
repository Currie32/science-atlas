// The mitral valve at true size (step mv-1; plans/heart/PLAN-mitral-valve.md and mv-1-valve.md): the ring, the two leaflets, the cords and
// the two papillary muscles, built at `open` (0 closed .. 1 wide open; the level shows 0.35). Pure and seeded; 1 unit = 1 mm; origin at the
// middle of the ring, +y into the atrium, -x toward the aorta, z along the line between the commissures (+z anterolateral). The pieces:
// mitralRing.js (the saddle), mitralLeaflets.js (leafletPoint(u, v, open)), mitralMuscles.js (one signed distance field each),
// mitralCords.js. This file meshes them and paints them. The numbers and their sources are at the top of each; the colours, the surface
// bumps and the exact shapes are our own, from photographs of human and animal valves and ventricles (no source gives them).
import * as THREE from 'three';
import { tubeGeometry } from '../tube.js';
import { makeNoise3 } from '../noise.js';
import { ringPoint, ringOutward, RING_LENGTH, wallDepth } from './mitralRing.js';
import { LEAFLET, leafletPoint, leafletNormal, leafletThickness, wrapU, smooth } from './mitralLeaflets.js';
import { muscleGeometry, muscleRidge, capSd, plate } from './mitralMuscles.js';
import { buildCords } from './mitralCords.js';
import { meshParts, resample, sweep, webGeometry } from './mitralSweep.js';
import { buildRelief } from './mitralRelief.js';
import { COLORS, C, mixc, mulc, sub, add, scl, cross, unit, dot, insertPoints, density, bumpAt, leafletColour } from './mitralSurface.js';

export { COLORS };

export const OPEN_SHOWN = 0.35;   // "about a third open"
const UC = LEAFLET.uc;
const noise = makeNoise3('mitral-paint');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- the leaflets ----------
const NA = 100, NP = 180, NV = 56;
// the columns round the ring: anterior from -uc to uc, then posterior from uc to 1 - uc
function columns() {
  const u = [];
  for (let i = 0; i <= NA; i++) u.push(-UC + (2 * UC) * i / NA);
  for (let i = 1; i < NP; i++) u.push(UC + (1 - 2 * UC) * i / NP);
  return u;
}
const vRow = j => { const t = j / NV; return t + 0.045 * Math.sin(Math.PI * t) * t; };   // a few more rows toward the edge

// the ventricular face at (u, v), whose middle surface is at m: how far the face stands from it (with the cords' relief) and its colour
function faceShade(u, v, m, points, relief) {
  const rel = relief.at(u, v);
  const h = leafletThickness(u, v) / 2 + bumpAt(u, v, false, density(m, points) * (1 - rel.k)) + rel.h + 0.02 * rel.fib * rel.k;
  const c = mixc(leafletColour(u, v, false), C.cord, 0.82 * rel.k);
  return { h, c: mulc(c, 1 + 0.085 * rel.fib * rel.k) };
}

// The two faces and the edge between them. The atrial face is the base grid; the ventricular face is the same grid cut finer (2 or 3
// times) where the arriving cords' fibres stand out of it (mitralRelief.js), the cells next to a finer one closed by fans, so that the face
// has no gap. A point of the fine grid is named by (I, J) in 1/U of a cell.
const U = 12;
export function leafletGeometry(open, inserts = [], relief = buildRelief(inserts, open)) {
  const cols = columns(), nu = cols.length;
  const M = [], H = [], N = [];   // middle, thickness, atrial normal
  const points = insertPoints(inserts, open);
  for (let i = 0; i < nu; i++) {
    const u = cols[i], col = [], hcol = [];
    for (let j = 0; j <= NV; j++) { const v = vRow(j); col.push(leafletPoint(u, v, open)); hcol.push(leafletThickness(u, v)); }
    M.push(col); H.push(hcol);
  }
  for (let i = 0; i < nu; i++) {
    const col = [];
    for (let j = 0; j <= NV; j++) {
      const tu = sub(M[(i + 1) % nu][j], M[(i + nu - 1) % nu][j]);
      const tv = sub(M[i][Math.min(NV, j + 1)], M[i][Math.max(0, j - 1)]);
      col.push(unit(cross(tu, tv)));
    }
    N.push(col);
  }
  const at = k => ((k % nu) + nu) % nu;
  const du = i => (i === nu - 1 ? cols[0] + 1 : cols[i + 1]) - cols[i];
  const uAt = I => { const i = at(Math.floor(I / U)); return cols[i] + du(i) * ((I % U + U) % U) / U; };
  const vAt = J => { const j = Math.min(NV - 1, Math.floor(J / U)); return vRow(j) + (vRow(j + 1) - vRow(j)) * (J - j * U) / U; };
  // how finely each cell of the base grid is cut
  const level = [];
  for (let i = 0; i < nu; i++) {
    const col = [];
    for (let j = 0; j < NV; j++) {
      let n = 0;
      for (const [a, b] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) {
        const near = relief.near(uAt((i + a) * U), vAt((j + b) * U), 0.2);
        n = Math.max(n, near);
        if (n === 2) break;
      }
      col.push(n === 2 ? 3 : n === 1 ? 2 : 1);
    }
    level.push(col);
  }
  const cellLevel = (i, j) => (j < 0 || j >= NV ? 1 : level[at(i)][j]);
  // the points along the edge between two cells: those of both
  const edgePoints = (n1, n2) => { const out = new Set(); for (const n of [n1, n2]) for (let k = 0; k <= n; k++) out.add(k * U / n); return [...out].sort((a, b) => a - b); };

  const make = (from, to) => {   // the columns from..to (inclusive, taken round the ring)
    const P = [], COL = [], IDX = [], want = [];
    const push = (p, c, w) => { P.push(...p); COL.push(...c); want.push(w); return P.length / 3 - 1; };
    // the atrial face
    const top = [];
    for (let k = from; k <= to; k++) {
      const i = at(k), u = cols[i], col = [];
      for (let j = 0; j <= NV; j++) {
        const v = vRow(j), n = N[i][j];
        const h = H[i][j] / 2 + bumpAt(u, v, true, density(M[i][j], points));
        col.push(push(add(M[i][j], scl(n, h)), leafletColour(u, v, true), n));
      }
      top.push(col);
    }
    for (let a = 0; a < top.length - 1; a++) for (let j = 0; j < NV; j++) IDX.push([top[a][j], top[a + 1][j], top[a + 1][j + 1]], [top[a][j], top[a + 1][j + 1], top[a][j + 1]]);
    // the ventricular face, on the fine grid
    const ids = new Map();
    const vert = (I, J) => {
      const key = I * 100000 + J;
      let id = ids.get(key);
      if (id !== undefined) return id;
      const u = uAt(I), v = vAt(J), i = Math.floor(I / U), j = Math.min(NV - 1, Math.floor(J / U)), a = I / U - i, b = J / U - j;
      const n = unit(add(add(scl(N[at(i)][j], (1 - a) * (1 - b)), scl(N[at(i + 1)][j], a * (1 - b))), add(scl(N[at(i)][j + 1], (1 - a) * b), scl(N[at(i + 1)][j + 1], a * b))));
      const m = I % U === 0 && J % U === 0 ? M[at(I / U)][J / U] : leafletPoint(u, v, open);
      const s = faceShade(u, v, m, points, relief);
      id = push(add(m, scl(n, -s.h)), s.c, scl(n, -1));
      ids.set(key, id);
      return id;
    };
    for (let k = from; k < to; k++) for (let j = 0; j < NV; j++) {
      const n = cellLevel(k, j), step = U / n, I0 = k * U, J0 = j * U;
      const sides = {
        bottom: edgePoints(n, cellLevel(k, j - 1)), top: edgePoints(n, cellLevel(k, j + 1)),
        left: edgePoints(n, cellLevel(k - 1, j)), right: edgePoints(n, cellLevel(k + 1, j)),
      };
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const x0 = a * step, x1 = x0 + step, y0 = b * step, y1 = y0 + step;
        const ring = [];
        const along = (list, lo, hi) => list.filter(t => t > lo && t < hi);
        ring.push([x0, y0]);
        if (b === 0) for (const t of along(sides.bottom, x0, x1)) ring.push([t, y0]);
        ring.push([x1, y0]);
        if (a === n - 1) for (const t of along(sides.right, y0, y1)) ring.push([x1, t]);
        ring.push([x1, y1]);
        if (b === n - 1) for (const t of along(sides.top, x0, x1).reverse()) ring.push([t, y1]);
        ring.push([x0, y1]);
        if (a === 0) for (const t of along(sides.left, y0, y1).reverse()) ring.push([x0, t]);
        const at2 = ring.map(([x, y]) => vert(I0 + x, J0 + y));
        if (at2.length === 4) IDX.push([at2[0], at2[1], at2[2]], [at2[0], at2[2], at2[3]]);
        else {
          const c = vert(I0 + x0 + step / 2, J0 + y0 + step / 2);
          for (let q = 0; q < at2.length; q++) IDX.push([c, at2[q], at2[(q + 1) % at2.length]]);
        }
      }
    }
    // the edge: a rounded rim from the atrial face round to the ventricular one
    const rim = [];
    for (let a = 0; a < top.length; a++) {
      const i = at(from + a), n = N[i][NV], t = unit(sub(M[i][NV], M[i][NV - 2]));
      const ht = H[i][NV] / 2 + bumpAt(cols[i], 1, true, density(M[i][NV], points)), hb = faceShade(cols[i], 1, M[i][NV], points, relief);
      const col = [top[a][NV]];
      for (const ang of [45, 90, 135]) {
        const c = Math.cos(ang * Math.PI / 180), s = Math.sin(ang * Math.PI / 180);
        const h = c > 0.01 ? ht : c < -0.01 ? hb.h : (ht + hb.h) / 2;
        const off = add(scl(n, c * h), scl(t, s * (ht + hb.h) / 2 * 1.1));
        col.push(push(add(M[i][NV], off), mixc(c >= 0 ? leafletColour(cols[i], 1, true) : hb.c, C.edge, c >= 0 ? 0.6 : 0.3), unit(off)));
      }
      rim.push(col);
    }
    for (let a = 0; a < rim.length - 1; a++) {
      for (let j = 0; j < 3; j++) IDX.push([rim[a][j], rim[a + 1][j], rim[a + 1][j + 1]], [rim[a][j], rim[a + 1][j + 1], rim[a][j + 1]]);
      // the last strip meets the ventricular face's finer edge
      const k = from + a, fine = edgePoints(cellLevel(k, NV - 1), 1).map(x => ids.get((k * U + x) * 100000 + NV * U));
      const half = Math.floor(fine.length / 2);
      for (let q = 0; q + 1 < fine.length; q++) IDX.push([rim[q < half ? a : a + 1][3], fine[q], fine[q + 1]]);
      IDX.push([rim[a][3], fine[half], rim[a + 1][3]]);
    }
    const idx = [];
    for (const [a, b, c] of IDX) {
      const pa = P.slice(a * 3, a * 3 + 3), pb = P.slice(b * 3, b * 3 + 3), pc = P.slice(c * 3, c * 3 + 3);
      const f = cross(sub(pb, pa), sub(pc, pa));
      if (Math.hypot(...f) < 1e-9) continue;
      const w = add(add(want[a], want[b]), want[c]);
      if (dot(f, w) >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(COL, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  return { anterior: make(0, NA), posterior: make(NA, nu), columns: cols };
}

// ---------- the muscles ----------
export function paintedMuscle(which, open, cell, caps) {
  const { geometry, model } = muscleGeometry(which, open, cell, caps);
  const P = geometry.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const r = muscleRidge(model, x, y, z);
    let c = mixc(C.muscle, C.groove, clamp(-r * 0.6 - 0.08));
    c = mixc(c, C.sheen, 0.7 * clamp(r * 0.5 - 0.15) + 0.3 * clamp(noise.fbm(x * 0.16, y * 0.1, z * 0.16, 3) * 2));
    // the tendon comes up out of the muscle where the cords leave: first pale flecks and strands running down with the muscle's fibres,
    // then all pale toward the top
    const reach = capSd(model, [x, y, z]);
    const strands = noise(x * 1.3, y * 0.28, z * 1.3) + 0.5 * noise(x * 3.0, y * 0.8, z * 3.0), patches = noise.fbm(x * 0.55, y * 0.45, z * 0.55, 3);
    c = mixc(c, C.sheen, 0.35 * clamp(1 - (reach - 0.3) / 2.5));
    c = mixc(c, C.tip, clamp((0.95 + 1.0 * strands + 0.9 * patches - reach) / 1.5) * 0.93);
    c = mixc(c, C.cord, clamp((0.55 + 0.5 * strands - reach) / 0.9) * 0.75);   // as pale as the cord right where it leaves
    // the fibres of the muscle, running along it, broken into short bundles
    c = mulc(c, 1 + 0.06 * noise(x * 0.9, y * 0.3, z * 0.9) + 0.05 * noise(x * 2.1, y * 0.85, z * 2.1) + 0.07 * noise.fbm(x * 0.35, y * 0.35, z * 0.35, 3));
    // the plate of wall: pale lining on its inner face, the muscle's layers on its cut edge
    const onPlate = clamp(1 - (plate(model.patch, [x, y, z]) - 0.2) / 2.5);
    if (onPlate > 0) {
      const q = sub([x, y, z], model.patch.c), inner = -(q[0] * model.patch.n[0] + q[2] * model.patch.n[2]);
      c = mixc(c, C.endocardium, onPlate * clamp(inner * 0.5) * clamp(0.15 + noise.fbm(x * 0.22, y * 0.22, z * 0.22, 3) * 2.2) * 0.7);
      const layers = mulc(C.cut, 1 + 0.22 * noise(x * 0.5, y * 0.8, z * 0.5) + 0.16 * noise(x * 1.5, y * 1.5, z * 1.5));
      c = mixc(c, mixc(layers, C.pale, clamp(noise.fbm(x * 0.3, y * 0.35, z * 0.3, 3) * 4 - 0.6) * 0.6), onPlate * clamp(1 - inner / 1.6));
    }
    col.set(c, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return { geometry, model };
}

// kit/tube.js winds its triangles against its normals: turn them round, so that the tubes show their outside
function outward(g) {
  const I = g.index.array;
  for (let t = 0; t < I.length; t += 3) { const s = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = s; }
  return g;
}

// ---------- the cords ----------
const toGeometry = m => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(m.COL, 3));
  g.setIndex(m.IDX);
  g.computeVertexNormals();
  return g;
};
// The leaflet face under the point p, near (u0, v0): its normal (out of the ventricular face) and how far p stands off it.
function faceNormalUnder(p, u0, v0, open, points, relief) {
  let u = u0, v = v0;
  const e = 0.003, M = (a, b) => leafletPoint(a, b, open);
  for (let i = 0; i < 6; i++) {
    const r = sub(p, M(u, v)), a = scl(sub(M(u + e, v), M(u - e, v)), 1 / (2 * e)), b = scl(sub(M(u, v + e), M(u, v - e)), 1 / (2 * e));
    const aa = dot(a, a) || 1, ab = dot(a, b), bb = dot(b, b) || 1, det = aa * bb - ab * ab || 1;
    u += clamp((bb * dot(a, r) - ab * dot(b, r)) / det, -0.02, 0.02);
    v = clamp(v + clamp((aa * dot(b, r) - ab * dot(a, r)) / det, -0.08, 0.08), 0.02, 0.985);
  }
  const at = (a, b) => { const m = M(a, b); return add(m, scl(leafletNormal(a, b, open), -faceShade(a, b, m, points, relief).h)); };
  const du = 0.0016, dv = 0.008;
  let n = unit(cross(sub(at(u + du, v), at(u - du, v)), sub(at(u, v + dv), at(u, v - dv))));
  if (dot(n, leafletNormal(u, v, open)) > 0) n = scl(n, -1);
  return { n, above: dot(sub(p, at(u, v)), n) };
}
// the tubes (flattened, swelling and thinning, streaked lengthwise), with the webs at their forks
export function cordGeometry(built, open, relief) {
  const out = meshParts(), points = insertPoints(built.arrivals, open);
  const lean = [];   // [vertex, weight, tube]: whose normal turns toward the leaflet's where the cord goes into it
  built.tubes.forEach((t, ti) => {
    const rs = resample(t.pts, { r: t.r, e: t.e, major: t.major, w: t.w }, 0.55, t.ins ? 2.6 : 0, 0.3);
    const total = rs.s[rs.s.length - 1];
    const tone = 1 + 0.08 * noise(ti * 7.7, 0.4, 0.9), seed = (ti * 2.399) % 6.283;
    const start = t.pts[0];
    const sides = t.r[0] > 0.45 ? 10 : 7, first = out.P.length / 3;
    sweep(out, {
      pts: rs.pts, r: rs.per.r, e: rs.per.e, major: rs.per.major, w: rs.per.w, sides, seed, capEnd: true,
      calm: t.ins ? rs.s.map(s => smooth(total - 3.5, total - 1.5, s)) : null,
      tint: (i, s, th) => {
        const p = rs.pts[i];
        const streak = noise(Math.cos(th) * 1.7 + seed, Math.sin(th) * 1.7, s * 0.09) + 0.5 * noise(Math.cos(th) * 3.4, Math.sin(th) * 3.4 + seed, s * 0.2);
        let c = mulc(C.cord, tone * (1 + 0.19 * streak + 0.07 * noise(p[0] * 0.7, p[1] * 0.7, p[2] * 0.7)));
        c = mixc(c, C.cordTip, clamp(noise.fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 2) * 1.6));
        // the first of it, at the muscle, is pinker and whiter
        if (t.muscle) c = mixc(c, mixc(C.cord, C.tip, 0.6), Math.exp(-((Math.hypot(...sub(p, start)) / 3.0) ** 2)));
        return c;
      },
    });
    if (t.ins) for (let k = first; k < out.P.length / 3; k++) {
      const w = smooth(total - 2.6, total - 0.9, rs.s[Math.min(rs.s.length - 1, Math.floor((k - first) / sides))]);
      if (w > 0) lean.push([k, w, t]);
    }
  });
  webGeometry(out, built.webs);
  const g = toGeometry(out), N = g.attributes.normal;
  // where a cord has come down onto the leaflet it takes the face's normal and colour there, so that no edge shows where it goes in
  const lay = new Map();
  for (const [k, w, t] of lean) {
    const p = [out.P[k * 3], out.P[k * 3 + 1], out.P[k * 3 + 2]], f = faceNormalUnder(p, t.end.u, t.end.v, open, points, relief);
    const near = w * (1 - smooth(0.6, 1.8, f.above));
    if (near <= 0) continue;
    const n = unit(add(scl([N.getX(k), N.getY(k), N.getZ(k)], 1 - near), scl(f.n, near)));
    N.setXYZ(k, n[0], n[1], n[2]);
    if (!lay.has(t)) lay.set(t, faceShade(t.end.u, t.end.v, leafletPoint(t.end.u, t.end.v, open), points, relief).c);
    const col = g.attributes.color, c = mixc([col.getX(k), col.getY(k), col.getZ(k)], lay.get(t), near * 0.8);
    col.setXYZ(k, c[0], c[1], c[2]);
  }
  // the free cords, and their ends on their own: only the ends need their normals sent to the page
  const turned = new Set(lean.map(([k]) => k));
  return { free: subset(g, t => !t.some(k => turned.has(k))), ends: subset(g, t => t.some(k => turned.has(k))) };
}
// the triangles of g that `take` picks, with only the vertices they use
function subset(g, take) {
  const I = g.index.array, ids = new Map(), at = { position: [], normal: [], color: [] }, idx = [];
  for (let i = 0; i < I.length; i += 3) {
    const tri = [I[i], I[i + 1], I[i + 2]];
    if (!take(tri)) continue;
    for (const k of tri) {
      if (!ids.has(k)) {
        ids.set(k, ids.size);
        for (const name of Object.keys(at)) { const a = g.attributes[name]; at[name].push(a.getX(k), a.getY(k), a.getZ(k)); }
      }
      idx.push(ids.get(k));
    }
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(at)) out.setAttribute(name, new THREE.Float32BufferAttribute(at[name], 3));
  out.setIndex(idx);
  return out;
}
// ---------- the ring: the fibrous cord of the hinge, and the rim of cut tissue round it ----------
export function ringGeometry() {
  const NS = 260;
  const thick = u => { const front = Math.max(0, Math.cos(wrapU(u) * Math.PI / 0.36 / 2 * 1.6)); return 1.0 + 0.55 * front + 0.28 * noise(u * 40, 1.1, 0.5) + 0.12 * noise(u * 140, 3.3, 0.9); };
  const pts = [], radius = [];
  for (let i = 0; i <= NS + 2; i++) {
    const u = i / NS, p = ringPoint(u), o = ringOutward(u), r = thick(u);
    pts.push(new THREE.Vector3(...add(p, scl(o, r * 0.55))));
    radius.push(r);
  }
  const fib = outward(tubeGeometry(pts, radius, 12, false));
  fib.deleteAttribute('uv');
  paint(fib, (x, y, z) => mulc(C.fibrous, 1 + 0.1 * noise.fbm(x * 0.5, y * 0.8, z * 0.5, 3) + 0.06 * noise(x * 2.5, y * 2.5, z * 2.5)));

  // the rim: a cross-section (outward, up) swept round the ring; behind it the cut wall of the ventricle hangs down a little
  const section = u => {
    const back = smooth(0.14, 0.36, Math.abs(wrapU(u)));
    const c = 3.2 + 0.5 * back + 1.1 * noise(u * 26, 6.2, 0.3) + 0.5 * noise(u * 90, 2.2, 0.8);
    const d = wallDepth(u);
    const top = 0.75 + 0.3 * noise(u * 45, 0.8, 2.2);
    return [
      [0.9, 0.3, 'atrial'], [1.9, top, 'atrial'], [c * 0.82, top * 0.7, 'atrial'], [c, 0.15 + 0.3 * noise(u * 130, 1.4, 5), 'cut'],
      [c + 0.2, -0.45, 'cut'], [c - 0.2, -1.2, 'cut'], [c - 0.5, -d * 0.55, 'cut'], [c - 1.1, -d + 0.35 * noise(u * 45, 9, 1), 'cut'],
      [2.0, -d - 0.7 + 0.45 * noise(u * 40, 5.5, 3), 'cut'], [1.2, -d + 0.4, 'wall'], [1.0, -d * 0.5, 'wall'], [0.8, -0.8, 'wall'],
    ];
  };
  const NC = section(0).length;
  const P = [], COL = [], IDX = [];
  for (let i = 0; i < NS; i++) {
    const u = i / NS, p = ringPoint(u), o = ringOutward(u);
    for (const [rho, up, kind] of section(u)) {
      const q = [p[0] + o[0] * rho, p[1] + up, p[2] + o[2] * rho];
      const j = [noise(q[0] * 0.9, q[1] * 0.9, q[2] * 0.9), noise(q[2] * 0.9, q[0] * 0.9, q[1] * 0.9 + 5)];
      if (kind !== 'atrial') { q[0] += o[0] * 0.45 * j[0]; q[2] += o[2] * 0.45 * j[0]; q[1] += 0.35 * j[1]; }
      P.push(...q);
      const base = kind === 'atrial' ? C.endocardium : kind === 'wall' ? C.wallInner : C.cut;
      const front = 1 - smooth(0.1, 0.24, Math.abs(wrapU(u)));
      let c = mixc(base, C.fibrous, kind === 'atrial' ? 0.55 * front : 0);
      c = mulc(c, 1 + 0.22 * noise.fbm(q[0] * 0.55, q[1] * 0.55, q[2] * 0.55, 3) + 0.14 * noise(q[0] * 2.2, q[1] * 2.2, q[2] * 2.2));
      // the cut face shows the muscle's layers and, here and there, pale connective tissue
      if (kind === 'cut') c = mixc(mixc(c, C.sheen, 0.3 * clamp(noise.fbm(q[0] * 0.3, q[1] * 1.6, q[2] * 0.3, 3) * 3)), C.pale, clamp(noise.fbm(q[0] * 0.25, q[1] * 0.7, q[2] * 0.25, 3) * 4 - 0.3) * 0.85);
      COL.push(...c);
    }
  }
  for (let i = 0; i < NS; i++) for (let k = 0; k < NC; k++) {
    const a = i * NC + k, b = ((i + 1) % NS) * NC + k, c = ((i + 1) % NS) * NC + (k + 1) % NC, d = i * NC + (k + 1) % NC;
    IDX.push(a, b, c, a, c, d);
  }
  const rim = new THREE.BufferGeometry();
  rim.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  rim.setAttribute('color', new THREE.Float32BufferAttribute(COL, 3));
  rim.setIndex(IDX);
  // turned outward: the signed volume must be positive
  let vol = 0;
  for (let t = 0; t < IDX.length; t += 3) {
    const g = k => [P[IDX[t + k] * 3], P[IDX[t + k] * 3 + 1], P[IDX[t + k] * 3 + 2]];
    vol += dot(g(0), cross(g(1), g(2)));
  }
  if (vol < 0) for (let t = 0; t < IDX.length; t += 3) { const s = IDX[t + 1]; IDX[t + 1] = IDX[t + 2]; IDX[t + 2] = s; }
  if (vol < 0) rim.setIndex(IDX);
  rim.computeVertexNormals();
  return { fibrous: fib, rim };
}
function paint(g, f) {
  const P = g.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) col.set(f(P.getX(i), P.getY(i), P.getZ(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

// ---------- the whole valve ----------
export function mitralValve({ open = OPEN_SHOWN, cell = 0.6 } = {}) {
  const cords = buildCords(open);
  const relief = buildRelief(cords.inserts, open);
  const leaflets = leafletGeometry(open, cords.inserts, relief);
  const ring = ringGeometry();
  const al = paintedMuscle('al', open, cell, cords.caps.al), pm = paintedMuscle('pm', open, cell, cords.caps.pm);
  const drawn = cordGeometry(cords, open, relief);
  return {
    open,
    ring: ring.fibrous, rim: ring.rim,
    anterior: leaflets.anterior, posterior: leaflets.posterior,
    cords: drawn.free, cordEnds: drawn.ends, cordList: cords.cords,
    papillaryAL: al.geometry, papillaryPM: pm.geometry,
    models: { al: al.model, pm: pm.model },
    inserts: cords.inserts,
  };
}
