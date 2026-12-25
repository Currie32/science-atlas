// Meshes for the whole-neuron place, built from the grown cell (kit/pyramidal.js): one smooth soma surface,
// merged tubes for the dendrites and the axon, and ~25,000 instanced spines with levels of detail. These are the GENERATORS: "Inside a
// neuron" runs them in the page, the whole-neuron level package (levels/neuron/bake.js) in Node. The half the browser needs without them
// (materials, looks, the spine meshes from arrays, picking) is kit/neuronView.js; it is re-exported here.
import * as THREE from 'three';
import { sdfGeometry, tubeSd, smin } from './sdf.js';
import { smooth } from './membrane.js';
import { makeNoise3 } from './noise.js';
import { frames, DS, SOMA } from './pyramidal.js';
import { spineSet } from './neuronView.js';

export * from './neuronView.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- tubes ----------
class Acc {
  constructor() { this.pos = []; this.nor = []; this.r = []; this.sh = []; this.fa = []; this.idx = []; }
  vert(x, y, z, nx, ny, nz, r, sh, fa) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.r.push(r); this.sh.push(sh); this.fa.push(fa); return this.pos.length / 3 - 1; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(this.r, 1));
    g.setAttribute('aShade', new THREE.Float32BufferAttribute(this.sh, 1));
    g.setAttribute('aFade', new THREE.Float32BufferAttribute(this.fa, 1));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
const shadeOf = r => Math.pow(clamp((r - 0.2) / 1.8), 0.65);
const radialFor = r => (r > 1.2 ? 14 : r > 0.55 ? 10 : 8);

// rings i0..i1 of branch b into the accumulator. o: { sdfEnd (rings before it are drawn slightly narrower, hidden inside the
// soma surface), cap (close the far end), fade: (i) -> 0..1, radialMin }
function addTube(acc, b, i0, i1, o = {}) {
  frames(b);
  const radial = Math.max(o.radialMin ?? 0, radialFor(b.R[Math.min(b.n - 1, Math.max(i0, 0))]));
  const ring = radial + 1, base = acc.pos.length / 3;
  const rings = [];
  for (let i = i0; i <= i1; i++) rings.push(i);
  let tip = null;
  if (o.cap) { tip = { i: i1, extra: 0.35 }; }
  const emit = (P, T, N, B, r, rr, fade) => {
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const nx = N[0] * c + B[0] * s, ny = N[1] * c + B[1] * s, nz = N[2] * c + B[2] * s;
      acc.vert(P[0] + nx * r, P[1] + ny * r, P[2] + nz * r, nx, ny, nz, rr, shadeOf(rr), fade);
    }
  };
  for (const i of rings) {
    const P = [b.P[i * 3], b.P[i * 3 + 1], b.P[i * 3 + 2]], N = [b.N[i * 3], b.N[i * 3 + 1], b.N[i * 3 + 2]], B = [b.B[i * 3], b.B[i * 3 + 1], b.B[i * 3 + 2]];
    let r = b.R[i];
    if (o.sdfEnd !== undefined && i < o.sdfEnd) r *= 0.8;
    emit(P, null, N, B, r, r, o.fade ? o.fade(i) : 1);
  }
  let n = rings.length;
  if (tip) {   // a short tapering end so a thin branch is closed
    const i = tip.i, T = [b.T[i * 3], b.T[i * 3 + 1], b.T[i * 3 + 2]], r = b.R[i];
    for (const [f, k] of [[0.25, 0.7], [0.5, 0.0]]) {
      const P = [b.P[i * 3] + T[0] * r * f * 2, b.P[i * 3 + 1] + T[1] * r * f * 2, b.P[i * 3 + 2] + T[2] * r * f * 2], rr = Math.max(0.001, r * k);
      emit(P, T, [b.N[i * 3], b.N[i * 3 + 1], b.N[i * 3 + 2]], [b.B[i * 3], b.B[i * 3 + 1], b.B[i * 3 + 2]], rr, r, 1);
      n++;
    }
  }
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < radial; j++) {
    const a = base + k * ring + j, c = a + ring;
    acc.idx.push(a, a + 1, c, c, a + 1, c + 1);
  }
}
function addSphere(acc, c, r, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, base = acc.pos.length / 3;
  for (let i = 0; i < p.count; i++) acc.vert(c[0] + p.getX(i) * r, c[1] + p.getY(i) * r, c[2] + p.getZ(i) * r, p.getX(i), p.getY(i), p.getZ(i), r, shadeOf(r), 1);
  for (let i = 0; i < p.count; i += 3) acc.idx.push(base + i, base + i + 1, base + i + 2);
  g.dispose();
}

// Which ring of a stem is where the soma surface (a marching-cubes mesh, see somaGeometry) ends. Rings before it are hidden inside it.
export const SOMA_BOX = { min: [-17, -24, -13], max: [17, 24, 13] };
export function stemEnd(b, cap = Infinity) {
  for (let i = 0; i < b.n; i++) {
    const x = b.P[i * 3], y = b.P[i * 3 + 1], z = b.P[i * 3 + 2];
    if (Math.abs(x) > 8.5 || Math.abs(y) > 12.5 || Math.abs(z) > 6.5 || i * DS >= cap) return i;
  }
  return b.n - 1;
}
export const isStem = b => b.parent === null && ['apical', 'basal', 'axon'].includes(b.kind);
const AXON_SOMA_S = 11;   // the hillock is drawn as part of the soma surface

// the ring ranges of each branch kind that are drawn as tubes (used for the meshes and for picking)
export function spansOf(cell, kinds) {
  return cell.branches.filter(b => kinds.includes(b.kind)).map(b => {
    const stem = isStem(b), end = stem ? (b.kind === 'axon' ? Math.round(AXON_SOMA_S / DS) : stemEnd(b)) : 0;
    return { b, i0: stem ? Math.max(0, end - 2) : 0, i1: b.n - 1 };
  });
}

// Dendrite tubes (apical trunk, oblique, tuft, basal): returns one geometry and the geometry of the trunk-and-obliques,
// tuft and basal parts separately, so each can be tinted on its own.
// o.trim: the tubes start exactly where the soma surface ends (no short stub inside the cell body), for the cut-open view
export function dendriteGeometries(cell, o = {}) {
  const by = { apical: new Acc(), oblique: new Acc(), tuft: new Acc(), basal: new Acc() };
  const key = k => (k === 'apical' ? 'apical' : k);
  for (const b of cell.branches) {
    if (!by[key(b.kind)]) continue;
    const acc = by[key(b.kind)];
    const stem = isStem(b), end = stem ? stemEnd(b) : 0, i0 = stem ? (o.trim ? end : Math.max(0, end - 2)) : 0;
    addTube(acc, b, i0, b.n - 1, { sdfEnd: stem && !o.trim ? end : undefined, cap: !b.forked });
    if (b.forked) addSphere(acc, [b.P[(b.n - 1) * 3], b.P[(b.n - 1) * 3 + 1], b.P[(b.n - 1) * 3 + 2]], b.R[b.n - 1] * 1.02, b.R[b.n - 1] > 0.5 ? 2 : 1);
  }
  return Object.fromEntries(Object.entries(by).map(([k, a]) => [k, a.geometry()]));
}
// The axon: the initial segment (a part of its own), the axon proper with its collaterals and swellings, fading out at the cut end.
export function axonGeometries(cell, o = {}) {
  const ais = new Acc(), rest = new Acc();
  const ax = cell.axon, a0 = o.trim ? Math.round(AXON_SOMA_S / DS) : Math.max(0, Math.round(AXON_SOMA_S / DS) - 2), a1 = Math.round(cell.AIS.s1 / DS);
  addTube(ais, ax, a0, a1, { sdfEnd: o.trim ? undefined : Math.round(AXON_SOMA_S / DS), radialMin: 12 });
  const fadeFrom = ax.n - 80;
  addTube(rest, ax, a1, ax.n - 1, { radialMin: 8, fade: i => (i < fadeFrom ? 1 : clamp(1 - (i - fadeFrom) / 70)), cap: false });
  for (const b of cell.branches) if (b.kind === 'collateral') {
    addTube(rest, b, 0, b.n - 1, { radialMin: 8, cap: true });
  }
  return { ais: ais.geometry(), axon: rest.geometry() };
}

// ---------- the soma: one smooth surface, from a signed distance function ----------
const ellSd = (x, y, z) => { const { c, r } = SOMA.ell; return (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * Math.min(...r); };
const CONE = { P: new Float32Array([...SOMA.cone.a, ...SOMA.cone.b]), R: new Float32Array([SOMA.cone.ra, SOMA.cone.rb]) };
export function somaSd(cell) {
  const noise = makeNoise3('neuron-soma');
  const stems = cell.branches.filter(isStem).map(b => ({ P: b.P, R: b.R, end: b.kind === 'axon' ? Math.round(AXON_SOMA_S / DS) : stemEnd(b) }));
  return (x, y, z) => {
    const e = ellSd(x, y, z);
    let d = smin(e, tubeSd(x, y, z, CONE.P, CONE.R, 0, 1), 3);
    for (const s of stems) d = smin(d, tubeSd(x, y, z, s.P, s.R, 0, s.end), 1.5);
    const w = clamp((3 - e) / 3);
    return d + (w > 0 ? w * (0.32 * noise(x * 0.17, y * 0.17, z * 0.17) + 0.07 * noise(x * 0.6 + 4, y * 0.6, z * 0.6)) : 0);
  };
}
// the marching-cubes mesh takes about a second, so it is computed once per cell and every caller gets its own copy
const somaMemo = new WeakMap();
const somaOf = cell => { let m = somaMemo.get(cell); if (!m) somaMemo.set(cell, m = new Map()); return m; };
export function somaGeometry(cell, cellSize = 0.45) {
  const m = somaOf(cell);
  if (!m.has(cellSize)) m.set(cellSize, buildSomaGeometry(cell, cellSize, somaSd(cell)));
  return m.get(cellSize).clone();
}
// The same mesh, made a part at a time so that a page can make it in idle moments (nearly all the time goes into sampling the
// signed-distance field): each step samples a quarter of the grid's layers, the last one meshes the samples. The grid is the one
// sdfGeometry walks, and the samples are kept at the precision it keeps them, so the mesh is the same to the bit.
export function* somaStages(cell, cellSize = 0.45, parts = 4) {
  const m = somaOf(cell);
  if (m.has(cellSize)) return;
  const sd = somaSd(cell), { min, max } = SOMA_BOX;
  const [nx, ny, nz] = [0, 1, 2].map(k => Math.ceil((max[k] - min[k]) / cellSize) + 1);
  const F = new Float32Array(nx * ny * nz), layers = Math.ceil(nz / parts);
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) F[x + y * nx + z * nx * ny] = sd(min[0] + x * cellSize, min[1] + y * cellSize, min[2] + z * cellSize);
    if (z % layers === layers - 1 || z === nz - 1) yield;
  }
  const i = (v, k) => Math.round((v - min[k]) / cellSize);
  if (!m.has(cellSize)) m.set(cellSize, buildSomaGeometry(cell, cellSize, (x, y, z) => F[i(x, 0) + i(y, 1) * nx + i(z, 2) * nx * ny]));
}
function buildSomaGeometry(cell, cellSize, sd) {
  const g = sdfGeometry(sd, SOMA_BOX.min, SOMA_BOX.max, cellSize);
  const P = g.attributes.position, n = P.count, noise = makeNoise3('neuron-soma-shade');
  const R = new Float32Array(n).fill(100), S = new Float32Array(n), F = new Float32Array(n).fill(1);
  const sm = t => t * t * (3 - 2 * t);
  for (let i = 0; i < n; i++) R[i] = 100 + 1 - sm(clamp((Math.hypot(P.getX(i), P.getY(i) + 2, P.getZ(i)) - 7.5) / 3.5));   // the cell body is the translucent part; the stems fade to solid
  for (let i = 0; i < n; i++) S[i] = clamp(0.86 + 0.16 * noise(P.getX(i) * 0.22, P.getY(i) * 0.22, P.getZ(i) * 0.22) + 0.06 * noise(P.getX(i) * 0.9, P.getY(i) * 0.9, P.getZ(i) * 0.9));
  g.setAttribute('aR', new THREE.BufferAttribute(R, 1)); g.setAttribute('aShade', new THREE.BufferAttribute(S, 1)); g.setAttribute('aFade', new THREE.BufferAttribute(F, 1));
  return g;
}
// The nucleus: a slightly lumpy ellipsoid (about 10 µm). nucleusPoint maps a direction on the unit sphere to the point of the
// nuclear surface in that direction, so the faint nucleus of the whole-neuron place and the envelope of "Inside a neuron" coincide.
const nucNoise = makeNoise3('neuron-nucleus');
export const nucleusScale = (x, y, z) => 1 + 0.045 * nucNoise(x * 1.8 + 5, y * 1.8, z * 1.8) + 0.02 * nucNoise(x * 4 + 9, y * 4, z * 4 - 3);
export function nucleusPoint(x, y, z) {
  const k = nucleusScale(x, y, z), { c, r } = SOMA.nucleus;
  return [c[0] + x * r[0] * k, c[1] + y * r[1] * k, c[2] + z * r[2] * k];
}
// The soma mesh is the union of the cell body and the first stretch of every stem, so each stem ends in a rounded dome just inside the
// branch tube. Seen from outside the dome is hidden; in a cut-open view it would close the branch off from the cell body. This returns
// a geometry that shares the soma's own vertices but leaves out the triangles of those domes (the branch tube carries on from the
// ring where each stem ends, see the `trim` option of dendriteGeometries and axonGeometries).
export function stripStemCaps(geometry, cell) {
  const stems = cell.branches.filter(isStem).map(b => {
    const e = b.kind === 'axon' ? Math.round(AXON_SOMA_S / DS) : stemEnd(b), a = Math.max(0, e - 1), c = Math.min(b.n - 1, e + 1);
    let tx = b.P[c * 3] - b.P[a * 3], ty = b.P[c * 3 + 1] - b.P[a * 3 + 1], tz = b.P[c * 3 + 2] - b.P[a * 3 + 2]; const l = Math.hypot(tx, ty, tz) || 1;
    return { p: [b.P[e * 3], b.P[e * 3 + 1], b.P[e * 3 + 2]], t: [tx / l, ty / l, tz / l], r: b.R[e] };
  });
  const P = geometry.attributes.position, I = geometry.index.array, keep = [];
  for (let t = 0; t < I.length; t += 3) {
    const cx = (P.getX(I[t]) + P.getX(I[t + 1]) + P.getX(I[t + 2])) / 3, cy = (P.getY(I[t]) + P.getY(I[t + 1]) + P.getY(I[t + 2])) / 3, cz = (P.getZ(I[t]) + P.getZ(I[t + 1]) + P.getZ(I[t + 2])) / 3;
    let dome = false;
    for (const s of stems) {
      const dx = cx - s.p[0], dy = cy - s.p[1], dz = cz - s.p[2], ax = dx * s.t[0] + dy * s.t[1] + dz * s.t[2];
      if (ax >= 0.2 && Math.hypot(dx - ax * s.t[0], dy - ax * s.t[1], dz - ax * s.t[2]) <= s.r + 0.15) { dome = true; break; }
    }
    if (!dome) keep.push(I[t], I[t + 1], I[t + 2]);
  }
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(geometry.attributes)) g.setAttribute(k, geometry.attributes[k]);
  g.setIndex(keep);
  g.computeBoundingSphere();
  return g;
}

export function nucleusGeometry() {
  const g = new THREE.SphereGeometry(1, 40, 28), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const q = nucleusPoint(P.getX(i), P.getY(i), P.getZ(i));
    P.setXYZ(i, q[0], q[1], q[2]);
  }
  g.computeVertexNormals();
  const n = P.count;
  g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(n).fill(99), 1)); g.setAttribute('aShade', new THREE.BufferAttribute(new Float32Array(n).fill(0.5), 1)); g.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  return g;
}

// ---------- spines ----------
// Profiles (radius, height) in µm along the spine axis; the base is sunk a little into the shaft. 0 mushroom, 1 thin, 2 stubby.
const PROFILE = {
  0: [[0.0, -0.1], [0.17, -0.1], [0.11, 0.1], [0.085, 0.4], [0.09, 0.7], [0.2, 0.78], [0.27, 0.9], [0.26, 1.08], [0.15, 1.19], [0.0, 1.2]],
  1: [[0.0, -0.1], [0.14, -0.1], [0.08, 0.15], [0.055, 0.6], [0.05, 1.0], [0.1, 1.1], [0.15, 1.2], [0.14, 1.32], [0.07, 1.4], [0.0, 1.4]],
  2: [[0.0, -0.1], [0.3, -0.1], [0.24, 0.1], [0.2, 0.3], [0.19, 0.46], [0.12, 0.57], [0.0, 0.6]],
};
const MID = {
  0: [[0, -0.1], [0.17, -0.1], [0.09, 0.4], [0.1, 0.72], [0.27, 0.95], [0.18, 1.14], [0, 1.2]],
  1: [[0, -0.1], [0.14, -0.1], [0.06, 0.5], [0.05, 1.0], [0.15, 1.2], [0.08, 1.38], [0, 1.4]],
  2: [[0, -0.1], [0.3, -0.1], [0.2, 0.3], [0.17, 0.52], [0, 0.6]],
};
function lathe(prof, radial, n) {
  const pts = n ? smooth(prof, n) : prof;
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), radial);
  const c = g.attributes.position.count;
  g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(c).fill(99), 1));
  g.setAttribute('aShade', new THREE.BufferAttribute(new Float32Array(c).fill(0.35), 1));
  g.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(c).fill(1), 1));
  g.deleteAttribute('uv');
  return g;
}
export function spineGeometries() {
  const high = {}, mid = {};
  for (const k of [0, 1, 2]) { high[k] = lathe(PROFILE[k], 9, 9); mid[k] = lathe(MID[k], 5, 0); }
  const low = lathe([[0, -0.1], [0.14, -0.1], [0.2, 0.9], [0, 1.2]], 3, 0);
  return { high, mid, low };
}
export const buildSpines = (cell, material) => spineSet(cell.spines, spineGeometries(), material);
