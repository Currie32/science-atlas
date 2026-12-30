// The mitral valve at true size (step mv-1; plans/heart/PLAN-mitral-valve.md and mv-1-valve.md): the ring, the two leaflets, the cords and
// the two papillary muscles, built at `open` (0 closed .. 1 wide open; the level shows 0.35). Pure and seeded; 1 unit = 1 mm; origin at the
// middle of the ring, +y into the atrium, -x toward the aorta, z along the line between the commissures (+z anterolateral). The pieces:
// mitralRing.js (the saddle), mitralLeaflets.js (leafletPoint(u, v, open)), mitralMuscles.js (one signed distance field each),
// mitralCords.js (their lines) and mitralCordMesh.js (each cord tree one surface). This file meshes them and paints them. The numbers and their sources are at the top of each; the colours, the surface
// bumps and the exact shapes are our own, from photographs of human and animal valves and ventricles (no source gives them).
import * as THREE from 'three';
import { tubeGeometry } from '../tube.js';
import { makeNoise3 } from '../noise.js';
import { ringPoint, ringOutward, RING_LENGTH } from './mitralRing.js';
import { LEAFLET, leafletPoint, leafletNormal, leafletThickness, wrapU } from './mitralLeaflets.js';
import { muscleGeometry, muscleRidge, muscleSd, capSd } from './mitralMuscles.js';
import { theta, innerRadius } from './ventricleShape.js';
import { buildCords } from './mitralCords.js';
import { treeMesh, gridField } from './mitralCordMesh.js';
import { buildRelief } from './mitralRelief.js';
import { faceFrame, COLORS, C, mixc, mulc, sub, add, scl, len, cross, unit, dot, insertPoints, density, bumpAt, leafletColour } from './mitralSurface.js';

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

// The two faces and the edge between them. The atrial face is the base grid; the ventricular face is the same grid cut finer (2 or, on
// the anterior leaflet, 3 times) where the arriving cords' fibres stand out of it (mitralRelief.js), the cells next to a finer one closed by fans, so that the face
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
      // (the posterior leaflet, whose scallops carry many small arrivals, is cut no finer than 2: room in the package for the cords' trees)
      col.push(n === 2 ? (i < NA ? 3 : 2) : n === 1 ? 2 : 1);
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
// the muscle's colour at a point of its surface (also the colour of a cord's root, where the two surfaces are one)
export function muscleColour(model, x, y, z) {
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
  // the foot takes on the colour of the wall it runs into: the thin lining paler over it, down its ridges and more as they near the wall
  const t = theta(x, z), near = clamp(1 - (innerRadius(t, -y) - Math.hypot(x, z)) / 3.5);
  const foot = y < -44 ? Math.max(clamp((-44 - y) / 14), 1.7 * near * clamp((-44 - y) / 4)) : 0;
  if (foot > 0) c = mixc(c, mulc(mixc(C.endo, C.endoPale, clamp(0.2 + 1.4 * noise.fbm(x * 0.2, y * 0.12, z * 0.2, 3))), 1 + 0.1 * noise(x * 0.75, y * 0.3, z * 0.75)), Math.min(1, 0.55 * foot));
  return c;
}
export function paintedMuscle(which, open, cell, caps) {
  const { geometry, model } = muscleGeometry(which, open, cell, caps);
  const P = geometry.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) col.set(muscleColour(model, P.getX(i), P.getY(i), P.getZ(i)), i * 3);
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
// The ventricular face round an end: a grid of its points (0.17 mm apart) with their normals (out of the face) and colours, and the frame
// they are laid in
export function faceSamples(end, open, points, relief) {
  const frame = faceFrame(end.u, end.v, open, []), N = 17, step = 0.17, u0 = end.u, v0 = end.v;
  const span = len(sub(leafletPoint(u0 + 0.002, v0, open), leafletPoint(u0 - 0.002, v0, open))) / 0.004 || 1;
  const grid = Array.from({ length: 2 * N + 1 }, (_, i) => Array.from({ length: 2 * N + 1 }, (_, j) => {
    const u = u0 + (i - N) * step / span, v = v0 - (j - N) * step / frame.L;
    if (v >= 0.999 || v <= 0.021) return null;   // past the free edge or the ring: no face there
    const m = leafletPoint(u, v, open), shade = faceShade(u, v, m, points, relief);
    return { p: add(m, scl(leafletNormal(u, v, open), -shade.h)), c: shade.c };
  }));
  for (let i = 0; i <= 2 * N; i++) for (let j = 0; j <= 2 * N; j++) {
    const q = grid[i][j];
    if (!q) continue;
    // (over two samples each way: the trees' corners are farther apart than the face's finest relief, which would blotch their shading)
    const a = grid[Math.min(2 * N, i + 2)][j] || q, b = grid[Math.max(0, i - 2)][j] || q, c = grid[i][Math.min(2 * N, j + 2)] || q, d = grid[i][Math.max(0, j - 2)] || q;
    let n = unit(cross(sub(a.p, b.p), sub(c.p, d.p)));
    if (dot(n, frame.normal) < 0) n = scl(n, -1);
    q.n = n;
  }
  const across = unit(sub(frame.across, scl(frame.normal, dot(frame.across, frame.normal))));
  return { origin: frame.origin, across, toRing: unit(cross(frame.normal, across)), normal: frame.normal, grid };
}
// The trees of cords (mitralCordMesh.js): one closed surface each, from inside its muscle's tendon cap (or the wall behind the ring) to
// under the leaflet's ridge. caps: the tendon caps of each muscle, as the muscles are built with them.
export function cordTrees(built, open, relief, muscles) {
  const points = insertPoints(built.arrivals, open);
  const samples = end => faceSamples(end, open, points, relief);
  const fields = Object.fromEntries(Object.entries(muscles).map(([k, m]) => [k, gridField(m.sd, 0.22)]));
  return built.cords.map((cord, i) => {
    const tubes = built.tubes.filter(t => t.tree === i);
    const rooted = tubes.find(t => t.root);
    let root = null;
    if (rooted) {
      const { model } = muscles[rooted.muscle];
      root = { at: rooted.root.at, radius: 1.3 + 1.8 * rooted.root.thick, sd: fields[rooted.muscle], dir: { gx: 0, gy: 1, gz: 0 }, colour: (x, y, z) => muscleColour(model, x, y, z) };
    }
    return { ...treeMesh({ tubes, root }, { samples, index: i }), muscle: cord.muscle, kind: cord.kind, root: root && root.at, tubes };
  });
}
// the trees in one mesh for the package (their normals are sent: they are the field's, and turn into the leaflet's at the ends)
function merge(trees) {
  const P = [], N = [], COL = [], IDX = [];
  for (const t of trees) {
    const first = P.length / 3;
    // (rounded to 1/256 mm and 1/255 of a colour, far under what shows: the package then packs much smaller)
    for (let i = 0; i < t.position.length; i++) { P.push(Math.round(t.position[i] * 256) / 256); N.push(t.normal[i]); COL.push(Math.round(t.color[i] * 255) / 255); }
    for (const k of t.index) IDX.push(k + first);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(COL, 3));
  g.setIndex(IDX);
  return g;
}

// ---------- the ring: the fibrous cord of the hinge ----------
export function ringGeometry() {
  const NS = 260;
  const thick = u => { const front = Math.max(0, Math.cos(wrapU(u) * Math.PI / 0.36 / 2 * 1.6)); return 0.8 + 0.3 * front + 0.14 * noise(u * 40, 1.1, 0.5) + 0.06 * noise(u * 140, 3.3, 0.9); };   // (mostly inside the atrium's floor)
  const pts = [], radius = [];
  for (let i = 0; i <= NS + 2; i++) {
    const u = i / NS, p = ringPoint(u), o = ringOutward(u), r = thick(u);
    pts.push(new THREE.Vector3(...add(p, scl(o, r * 0.7))));
    radius.push(r);
  }
  const fib = outward(tubeGeometry(pts, radius, 12, false));
  fib.deleteAttribute('uv');
  paint(fib, (x, y, z) => mulc(mixc(C.fibrous, C.hinge, 0.3), 1 + 0.08 * noise.fbm(x * 0.5, y * 0.8, z * 0.5, 3) + 0.03 * noise(x * 2.5, y * 2.5, z * 2.5)));

  return fib;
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
  const muscles = {
    al: { model: al.model, sd: muscleSd(al.model) },
    pm: { model: pm.model, sd: muscleSd(pm.model) },
  };
  const trees = cordTrees(cords, open, relief, muscles);
  return {
    open,
    ring,
    anterior: leaflets.anterior, posterior: leaflets.posterior,
    cords: merge(trees), trees, cordList: cords.cords,
    papillaryAL: al.geometry, papillaryPM: pm.geometry,
    models: { al: al.model, pm: pm.model },
    inserts: cords.inserts, built: cords,
  };
}
