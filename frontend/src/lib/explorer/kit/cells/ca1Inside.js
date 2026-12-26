// What makes the inside of the CA1 pyramidal cell's body that "Inside a neuron" shows: the grown cell the organelles are placed in, the
// layout of everything inside (with each mitochondrion's own shape), the cargo, the extra rough ER and the crowd, and the points the
// place's labels and camera use. It registers no place. The level's bake (levels/neuronCell/bake.js) runs it in Node; so do the bakes and
// tests of the children (mitochondrion, nucleus, transport) and the cell kit's tests. The browser never runs it: the page shows the baked
// package (levels/neuronCell/runtime.js). Moved unchanged from places/neuronCell.js (perf-8): the seeded streams are the same, in the same order.
import { nucDist, nucOuterPoint } from '../nucleus.js';
import { ca1, DS, frames } from '../pyramidal.js';
import { nucleusPoint } from '../neuronMesh.js';
import { mitoModel, cutPlaneOf } from '../mitochondrion.js';
import { layoutCell } from '../cell/layout.js';
import { layoutHelpers } from '../cell/geom.js';
import { makeNissl as makeNissl_ } from '../cell/organelles/nissl.js';
import { makeCrowd as makeCrowd_ } from '../cell/organelles/crowd.js';
import { vesicleStartY, transportAnchor } from '../../levels/transport/anchorMath.js';
import { CA1_SOMA as SPEC } from './ca1Soma.js';
import { cargoPoser } from './ca1Cargo.js';
import { REF_SPOTS } from './ca1Materials.js';

const SO = SPEC.organelles, NEAR = SPEC.shape.near;   // organelles, the cut line and the inner lining are limited to this box around the cell body (µm)
const inNear = p => Math.abs(p[0]) < NEAR.x && Math.abs(p[1]) < NEAR.y && Math.abs(p[2]) < NEAR.z;

// ---------- the nucleus: the whole neuron's own (slightly lumpy ellipsoid, true size about 10 µm); its layout is kit/nucleus.js, shared with "Inside the nucleus" ----------
const nucPoint = nucleusPoint;   // the point of the outer nuclear membrane in direction d (unit vector)
// (nucDist: signed distance from the nuclear surface, negative inside; nucOuterPoint: the point of the drawn envelope in a direction; GAP: the 30 nm between the membranes)
export { nucOuterPoint };

// ---------- the cell body's surface: the whole neuron's own signed distance function (negative inside) ----------
export const cellSd = SPEC.shape.sd;

// ---------- the branches: the cell's own, from kit/pyramidal.js ----------
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// A point, tangent, radius and cross-section frame at distance s (µm) along a branch: linear between the cell's own points (one every
// DS µm), so everything that follows a branch lies on its grown centreline. n is sideways in the picture, w points away from the viewer.
function frameAt(b, s) {
  frames(b);
  const f = Math.min(b.n - 1.0001, Math.max(0, s / DS)), i = Math.floor(f), w = f - i, L = (a, k) => a[i * 3 + k] + (a[i * 3 + 3 + k] - a[i * 3 + k]) * w;
  const p = [L(b.P, 0), L(b.P, 1), L(b.P, 2)], t = nrm([L(b.T, 0), L(b.T, 1), L(b.T, 2)]), r = b.R[i] + (b.R[i + 1] - b.R[i]) * w;
  let n = [t[1], -t[0], 0]; if (Math.hypot(n[0], n[1]) < 0.25) n = [-t[2], 0, t[0]];   // sideways in the picture (along the view direction for a branch running towards the viewer)
  n = nrm(n);
  let back = crs(n, t); if (back[2] > 0) back = back.map(x => -x);
  return { p, t, r, n, w: back };
}
// the part of a branch's first 60 µm that lies in the far half (z <= 2): branches that leave towards the viewer are cut away with the front half
const behind = b => { let s = 0, m = 0; for (let i = 0; i < b.n && i * DS < 60; i++) { s += b.P[i * 3 + 2]; m++; } return s / m <= 2; };

// ---------- everything that takes work is made on first use and kept (perf-3): importing this file grows no cell and lays nothing out ----------
let geom = null;
// The cell's own geometry that the organelles are placed in: { sd, nucPoint, nucDist, frameAt, BR, trunk, obliques, prims, axon }.
export function cellGeom() {
  if (geom) return geom;
  const cell = ca1(), trunk = cell.trunk, axon = cell.axon;
  const obliques = cell.branches.filter(b => b.kind === 'oblique' && b.parent === trunk.id && b.P[1] < 90 && behind(b));
  const prims = cell.branches.filter(b => b.kind === 'basal' && b.parent === null && behind(b));
  const forks = cell.branches.filter(b => b.kind === 'basal' && prims.some(q => q.id === b.parent) && behind(b) && inNear([b.P[0], b.P[1], b.P[2]]));
  // what lives in each branch: [microtubules, neurofilaments], mitochondria, smooth-ER tubes, and where along it (µm) mitochondria may sit
  const BR = [
    { key: 'apical', b: trunk, ...SPEC.shape.branchContent.apical },
    ...obliques.map(b => ({ key: 'oblique', b, ...SPEC.shape.branchContent.oblique })),
    ...prims.map(b => ({ key: 'basal', b, ...SPEC.shape.branchContent.basal })),
    ...forks.map(b => ({ key: 'fork', b, ...SPEC.shape.branchContent.fork })),
    { key: 'axon', b: axon, ...SPEC.shape.branchContent.axon },
  ];
  return (geom = { sd: cellSd, nucPoint, nucDist, frameAt, BR, trunk, obliques, prims, axon });
}

// the cell's own branches that carry organelles and filaments
export const contentBranches = () => cellGeom().BR.map(x => x.b);

// ---------- layout of everything inside (pure, seeded; kit/cell/layout.js and its organelle modules) ----------
// Each mitochondrion has its own shape and its own cristae (kit/mitochondrion.js), made from its seed name 'mito-<index>' and its width and
// length. "Inside a mitochondrion" calls the same function with the same names, so the child shows exactly the parent's mitochondrion.
const modelOf = (L, i) => mitoModel('mito-' + i, { w: L.mitos[i].w, L: L.mitos[i].L }, { cut: cutPlaneOf(L.mitos[i]) });
export const mitoModelOf = i => modelOf(neuronCellData().LAYOUT, i);

// ---------- more rough ER and the crowd (appendices to the layout above: their own random streams, computed after it, so nothing above moves) ----------
// More rough ER and the crowd: kit/cell/organelles/nissl.js and crowd.js (same names and streams as before; thin wrappers here).
const addonHelpers = L => ({ ...layoutHelpers(L, SPEC, cellGeom()), transportAnchor });
export const makeNissl = L => makeNissl_(L, SPEC, cellGeom(), addonHelpers(L));
export const CROWD_N = SO.crowd.ribosomes;   // free ribosomes drawn (a sample, fewer than in life; each costs 20 triangles)
export const makeCrowd = L => makeCrowd_(L, SPEC, cellGeom(), addonHelpers(L));
// The cargo the zoom into "Transport on a microtubule" continues: one more vesicle, appended after all the others (their indexes and the
// random draws are unchanged), on the microtubule the child is anchored on, where the child's kinesin carries its vesicle when its
// timeline starts. Same radius, colour and distance off the microtubule as the child's. It hangs along the child's x axis and moves very
// slowly (under 60 nm during the "cytoskeleton" step, t = 24 to 30 s, where the link to the child is), so it is where the child shows it.
export const TRANSPORT_T = 27;
function addTransportCargo(L) {
  const A = transportAnchor(L), pts = L.mts[A.mt].pts;
  let s = 0; for (let i = 1; i <= A.seg; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  const seg = Math.hypot(pts[A.seg + 1][0] - pts[A.seg][0], pts[A.seg + 1][1] - pts[A.seg][1], pts[A.seg + 1][2] - pts[A.seg][2]);
  const c = { mt: A.mt, s0: s + seg / 2 + vesicleStartY(A.radius * 1000) / 1000, amp: 0.5, cycles: 1, ph: 0, psi: A.cargoPsi, side: A.cargoSide, r: A.radius, extra: true, up: A.frame[0], T0: TRANSPORT_T };
  L.cargo.push(c);
  return { index: L.cargo.length - 1, anchor: A };
}

// The layout of everything inside the cell, made once and kept. Returns { CELL, LAYOUT, MITO_MODELS, TRANSPORT_CARGO, cargoPose }.
let made = null;
export function neuronCellData() {
  if (made) return made;
  const CELL = cellGeom();   // grows the cell
  const LAYOUT = layoutCell(SPEC, CELL);
  const MITO_MODELS = LAYOUT.mitos.map((m, i) => modelOf(LAYOUT, i));
  const TRANSPORT_CARGO = addTransportCargo(LAYOUT);
  // After the transport cargo above, so the sheets and the crowd see it and its microtubule as obstacles.
  LAYOUT.er2 = makeNissl(LAYOUT);   // before the crowd, which keeps clear of these sheets and bridges
  LAYOUT.crowd = makeCrowd(LAYOUT);
  return (made = { CELL, LAYOUT, MITO_MODELS, TRANSPORT_CARGO, cargoPose: cargoPoser(LAYOUT) });
}

// ---------- the points the labels and the camera use (the bake puts them in levels.json) ----------
export function computePoints() {
  const { CELL, LAYOUT, cargoPose } = neuronCellData(), cell = ca1(), { trunk, axon, prims } = CELL;
  // The marked spine: one of the cell's own spines (the instanced ones the whole-neuron place draws), a mushroom spine on a basal dendrite, in
  // the far half and facing sideways, so it shows whole beside its dendrite. It stands for the spine whose membrane the Cell membrane place shows.
  const marked = (() => {
    const S = cell.spines;
    let best = -1, score = Infinity;
    for (let i = 0; i < S.n; i++) {
      const b = cell.branches[S.branch[i]];
      if (S.kind[i] !== 0 || b.kind !== 'basal' || b.parent !== null || !behind(b)) continue;
      const k = S.scale[i], h = [0, 1, 2].map(a => S.pos[i * 3 + a] + S.dir[i * 3 + a] * 0.98 * k), dz = S.dir[i * 3 + 2];
      if (h[2] > -0.3 || h[2] < -1.5 || dz > -0.3 || dz < -0.75 || Math.abs(S.dir[i * 3]) < 0.5 || Math.hypot(h[0], h[1]) < 20 || Math.abs(h[0]) > 45) continue;
      const sc = Math.abs(h[2] + 0.8) + 0.02 * Math.hypot(h[0], h[1]);
      if (sc < score) { score = sc; best = i; }
    }
    if (best < 0) throw new Error('no spine for the marked spine');
    const k = S.scale[best];
    return { index: best, branch: S.branch[best], at: [0, 1, 2].map(a => Math.round((S.pos[best * 3 + a] + S.dir[best * 3 + a] * 0.98 * k) * 100) / 100) };
  })();
  // the middle of the busiest group of mitochondria, framed by step 4
  const mitoHot = (() => {
    let best = null, bn = -1;
    for (const m of LAYOUT.mitos) { const n = LAYOUT.mitos.filter(o => Math.hypot(o.p[0] - m.p[0], o.p[1] - m.p[1]) < 3).length; if (n > bn) { bn = n; best = m; } }
    const near = LAYOUT.mitos.filter(o => Math.hypot(o.p[0] - best.p[0], o.p[1] - best.p[1]) < 3);
    return [near.reduce((s, o) => s + o.p[0], 0) / near.length, near.reduce((s, o) => s + o.p[1], 0) / near.length, -0.6];
  })();
  // a mitochondrion wholly behind the cut plane (drawn whole, as an orange rod) near the busiest group: where step 4's label "mitochondrion" points
  const mitoLabel = (() => {
    let best = null, bd = Infinity;
    for (const m of LAYOUT.mitos) {
      const zhi = m.p[2] + m.w / 2 + m.L / 2 * Math.abs(m.dir[2]);
      if (zhi > -0.08) continue;
      const d = Math.hypot(m.p[0] - mitoHot[0], m.p[1] - mitoHot[1]);
      if (d < bd) { bd = d; best = m; }
    }
    return [best.p[0], best.p[1], best.p[2] + best.w / 2 * 0.5].map(x => Math.round(x * 100) / 100);
  })();
  // the middle of the busiest few micrometres of the apical dendrite, halfway through step 5 (t = 27 s)
  const cargoHot = (() => {
    const P = LAYOUT.cargo.map((c, i) => cargoPose(i, 27).at).filter(p => Math.abs(p[0]) < 4 && p[1] > 8 && p[1] < 40);
    let best = [0.3, 14, -0.8], bn = -1;
    for (const p of P) { const near = P.filter(q => Math.abs(q[1] - p[1]) < 3.2); if (near.length > bn) { bn = near.length; best = [near.reduce((s, q) => s + q[0], 0) / near.length, near.reduce((s, q) => s + q[1], 0) / near.length, -0.7]; } }
    return best;
  })();
  // points on the cell's own branches, for the labels: on the cut edge of the branch (where the cut plane meets its membrane), not in the
  // lumen, where filaments would hide them (rounded to 0.1 µm)
  const r1 = p => p.map(x => Math.round(x * 10) / 10);
  const edgeOf = (b, s, side = 1) => { const f = frameAt(b, s); return r1([f.p[0] + side * f.n[0] * f.r * 0.9, f.p[1] + side * f.n[1] * f.r * 0.9, 0]); };
  const labelAt = { apical: edgeOf(trunk, 14, -1), basal: edgeOf(prims[0], 14, 1), axon: edgeOf(axon, 11, 1) };
  return { marked, mitoHot, mitoLabel, cargoHot, labelAt };
}


// computePoints() once and kept
let points = null;
export const cellPoints = () => points || (points = computePoints());
// where each step's labels should ring (the label ring prefers copies of a part near these points)
export const refPoints = () => { const { mitoHot } = cellPoints(); return { ...REF_SPOTS, mito: mitoHot, crista: mitoHot }; };
