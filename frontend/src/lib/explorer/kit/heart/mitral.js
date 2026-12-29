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
import { LEAFLET, leafletPoint, leafletThickness, wrapU, smooth } from './mitralLeaflets.js';
import { muscleGeometry, muscleRidge, capSd, plate } from './mitralMuscles.js';
import { buildCords } from './mitralCords.js';
import { meshParts, resample, sweep } from './mitralSweep.js';
import { arrivalGeometry, webGeometry } from './mitralArrivals.js';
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

export function leafletGeometry(open, inserts = []) {
  const cols = columns(), nu = cols.length;
  const M = [], H = [], N = [], D = [];   // middle, thickness, atrial normal, how near a cord's arrival
  const points = insertPoints(inserts, open);
  for (let i = 0; i < nu; i++) {
    const u = cols[i], col = [], hcol = [], dcol = [];
    for (let j = 0; j <= NV; j++) {
      const v = vRow(j), p = leafletPoint(u, v, open);
      col.push(p); hcol.push(leafletThickness(u, v)); dcol.push(density(p, points));
    }
    M.push(col); H.push(hcol); D.push(dcol);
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
  const make = (from, to) => {   // the columns from..to (inclusive, taken round the ring)
    const P = [], COL = [], IDX = [], want = [];
    const at = k => ((k % nu) + nu) % nu;
    const push = (p, c, w) => { P.push(...p); COL.push(...c); want.push(w); return P.length / 3 - 1; };
    const face = (sign, atrial) => {
      const ids = [];
      for (let k = from; k <= to; k++) {
        const i = at(k), u = cols[i], col = [];
        for (let j = 0; j <= NV; j++) {
          const v = vRow(j), n = N[i][j];
          const h = H[i][j] / 2 + bumpAt(u, v, atrial, D[i][j]);
          col.push(push(add(M[i][j], scl(n, sign * h)), leafletColour(u, v, atrial), scl(n, sign)));
        }
        ids.push(col);
      }
      for (let a = 0; a < ids.length - 1; a++) for (let j = 0; j < NV; j++) IDX.push([ids[a][j], ids[a + 1][j], ids[a + 1][j + 1]], [ids[a][j], ids[a + 1][j + 1], ids[a][j + 1]]);
      return ids;
    };
    const top = face(1, true), bot = face(-1, false);
    // the edge: a rounded rim from the atrial face round to the ventricular one
    const rim = [];
    for (let a = 0; a < top.length; a++) {
      const i = at(from + a), n = N[i][NV], t = unit(sub(M[i][NV], M[i][NV - 2])), h = H[i][NV] / 2, col = [top[a][NV]];
      for (const ang of [45, 90, 135]) {
        const c = Math.cos(ang * Math.PI / 180), s = Math.sin(ang * Math.PI / 180);
        const off = add(scl(n, c * h), scl(t, s * h * 1.1));
        col.push(push(add(M[i][NV], off), mixc(leafletColour(cols[i], 1, c >= 0), C.edge, 0.6), unit(off)));
      }
      col.push(bot[a][NV]);
      rim.push(col);
    }
    for (let a = 0; a < rim.length - 1; a++) for (let j = 0; j < 4; j++) IDX.push([rim[a][j], rim[a + 1][j], rim[a + 1][j + 1]], [rim[a][j], rim[a + 1][j + 1], rim[a][j + 1]]);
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
    // white only on the tendon caps where the cords leave, running a very little way down as streaks
    const streak = noise(x * 1.1, y * 0.2, z * 1.1);
    c = mixc(c, C.tip, clamp((0.4 + 0.7 * streak - capSd(model, [x, y, z])) / 1.0) * 0.95);
    // the fibres of the muscle, running along it
    c = mulc(c, 1 + 0.08 * noise(x * 0.9, y * 0.13, z * 0.9) + 0.07 * noise.fbm(x * 0.3, y * 0.3, z * 0.3, 3));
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
// the tubes (flattened, swelling and thinning, streaked lengthwise), with the webs at their forks
export function cordGeometry(built) {
  const out = meshParts();
  built.tubes.forEach((t, ti) => {
    const rs = resample(t.pts, { r: t.r, e: t.e, major: t.major, w: t.w }, 0.45);
    const tone = 1 + 0.08 * noise(ti * 7.7, 0.4, 0.9), seed = (ti * 2.399) % 6.283;
    const start = t.pts[0], end = t.pts[t.pts.length - 1];
    const lay = t.ins ? leafletColour(t.end.u, t.end.v, false) : null;
    sweep(out, {
      pts: rs.pts, r: rs.per.r, e: rs.per.e, major: rs.per.major, w: rs.per.w, sides: t.r[0] > 0.45 ? 10 : 8, seed, capEnd: true,
      tint: (i, s, th) => {
        const p = rs.pts[i];
        const streak = noise(Math.cos(th) * 1.7 + seed, Math.sin(th) * 1.7, s * 0.09) + 0.5 * noise(Math.cos(th) * 3.4, Math.sin(th) * 3.4 + seed, s * 0.2);
        let c = mulc(C.cord, tone * (1 + 0.19 * streak + 0.07 * noise(p[0] * 0.7, p[1] * 0.7, p[2] * 0.7)));
        c = mixc(c, C.cordTip, clamp(noise.fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 2) * 1.6));
        // the last of it takes the leaflet's colour; the first, at the muscle, is pinker and whiter
        if (lay) c = mixc(c, lay, Math.exp(-Math.hypot(...sub(p, end)) / 1.9) * 0.92);
        if (t.muscle) c = mixc(c, C.tip, Math.exp(-((Math.hypot(...sub(p, start)) / 2.4) ** 3)));
        return c;
      },
    });
  });
  webGeometry(out, built.webs);
  return toGeometry(out);
}
// its normals come from the surface's own function (not from its triangles), so that where a strand sinks into the leaflet they are the
// leaflet's: no seam
export function arrivalMesh(built, open) {
  const out = { ...meshParts(), NR: [] };
  arrivalGeometry(out, built.arrivals, open);
  const g = toGeometry(out);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.NR, 3));
  return g;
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
  const leaflets = leafletGeometry(open, cords.inserts);
  const ring = ringGeometry();
  const al = paintedMuscle('al', open, cell, cords.caps.al), pm = paintedMuscle('pm', open, cell, cords.caps.pm);
  return {
    open,
    ring: ring.fibrous, rim: ring.rim,
    anterior: leaflets.anterior, posterior: leaflets.posterior,
    cords: cordGeometry(cords), arrivals: arrivalMesh(cords, open), cordList: cords.cords,
    papillaryAL: al.geometry, papillaryPM: pm.geometry,
    models: { al: al.model, pm: pm.model },
    inserts: cords.inserts,
  };
}
