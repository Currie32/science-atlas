// The brain's shape and geometry as pure data (step 6b): the brain level (levels/brain/) and, from step 6c, the body level both build the
// brain from this module, so zooming from the body into the brain shows the same object. It makes typed arrays only, no Mesh and no
// material. 1 unit is 1.2196 cm (HEMI_CM_PER_UNIT).
// The cortex's smooth shape, the two drawn sulci and the lobe borders (step 6s38) are measured from the atlas volumes (TemplateFlow), 22 Dec 2026:
// the Harvard-Oxford cortex (desikan-2006, max-probability at 25 %) on MNI152 NLin6 (ciric-2022), the MNI cerebrum's box mapped onto our cortex's
// box. They are our own reading of the volumes, not quoted from any article's text.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeNoise3 } from './noise.js';
import { smoothPoints } from './tube.js';
import { mulberry32 } from '../rng.js';
import { buildOrgan, buildFimbria } from './hippoOrgan.js';
import { UNIT as ORGAN_UNIT } from './hippoSection.js';

// Size (steps 6-0 and 6-0c): an adult cerebrum is 136 to 144 mm wide, 172 to 180 mm long and 118 to 132 mm high (Lancaster et al.
// 2007, Table I, "cerebral dimensions": Talairach 1988 atlas to ICBM-152 average), so a hemisphere reaches 68 to 72 mm from the
// midline. The sulci and the folds are written in the old frame (SX front-back, SY top-bottom, step 6-0c);
// the smooth shape itself is SHAPE below, in built units (step 6s38). The hippocampus is the hippocampus level's own solid (HIPPO below, step 6s40). Built cortex only (no cerebellum, no brainstem): the folds
// take a little off the smooth shape, so the constants of SHAPE below are set to give the built cortex the box of kit/body.js BRAIN_UNITS: 17.2 cm long
// (frontal pole to occipital pole), 12.0 cm high (vertex to the lowest point of the temporal lobe), 6.4 cm from the midline. With
// the cerebellum and brainstem the whole built brain is about 17.2 x 14.0 cm. The cerebellum's form, size and place (step 6s37) are measured from
// atlas volumes: see "the cerebellum" below.
// Step 6s34 (plans/whole-body/6s34-brain-width.md): the width is narrowed from 13.71 cm (xiang-2019's mean) to 12.8 cm, the mean minus about 2 of its
// SD (4.6 mm), so that the head built round the brain can be as wide as the survey's head (15.43 cm, gordon-2014) with the sourced coverings; Cz 5.7 -> 5.3335.
// Only the width changes: the length (17.2 cm) and the height (12.0 cm) stay inside xiang's 1 SD. HEMI_CM_PER_UNIT does not change.
const CZ_OLD = 3.0;
export const SX = 1.21, SY = 1.27;   // front-back and top-bottom stretch of the old frame: the sulci and the folds are written in it
export const Cz = 5.3335;   // the width the old frame's z was stretched by (only K below uses it: the fold noise must not move)

// The smooth hemisphere (step 6s38). The shape is a radius from one middle point, C0, low in the brain, at about the level of the two poles (they are at
// about 41 % of the height above the temporal lobe's lowest point, the widest level is low too). Across the middle point (x = C0[0]) the cross-section is a
// superellipse in y and z (half axes bu up, bdf / bdb down in front and behind, c to the side; exponents mu up, md down). From it the surface runs to the
// frontal pole (af in front of the middle) and the occipital pole (ab behind) along a superellipse in the meridian, with its own exponent in front and
// behind, above (nt), at the side (ns) and below (nb); the large ones below give the flat undersides of the frontal and occipital lobes. Two soft changes:
// the temporal lobe, a bulge down and out (hT) in the direction t whose pole, in front, ends steeply (width sf, sharpness pf: the soft notch under the
// frontal lobe) and whose back runs out (sb); and the medial
// underside of the back half, lifted (hM, the tentorium's side) so that the cerebellum has room. All smooth (C1): a superellipse's term has no slope on
// its own axis and the two halves meet with the same cross-section. The constants are fitted to the atlas silhouette (top, bottom, half width at 31
// values of x), its half widths at 150 points and its medial underside, then the extremes set so that the built (folded) cortex has BRAIN_UNITS' box.
const SHAPE = {
  xm: 1.0782, yc: -1.4411,
  af: 8.3088, ab: 6.0319, bu: 5.9652, bdf: 2.9877, bdb: 2.1093, bw: 1.2609, c: 5.3119,
  mu: 1.9389, md: 2.8009, ntf: 1.714, nsf: 2.0231, nbf: 2.6194, ntb: 1.6293, nsb: 1.8867, nbb: 3.6079,
  hT: 0.4366, t: [-0.5334, -0.7752, 0.3356], sf: 0.33, sb: 0.4041, sa: 0.4914,
  pf: 3.9654, hM: 0.5916, wco: 0.8211, m0: 0.32, m1: 0.4, m2: 0.6674, m4: 0.8444,
};
export const C0 = [SHAPE.xm, SHAPE.yc, 0];
export const K = Cz / CZ_OLD;   // the fold noise's z scales with this
// The scale (step 6s6): the built cortex was 11.24 units wide (both hemispheres), and a man's brain is 137.1 mm wide (xiang-2019: in vivo MRI of 52 men,
// the smooth outer surface of the cerebrum, Table 1), so one unit is 137.1 mm / 11.24 units = 12.196 mm. The length (17.2 cm) and the height (12.0 cm) then
// come out within one standard deviation of the same table's 178 +- 7 mm and 119.5 +- 4.7 mm. Since 6s34 the cortex is 10.50 units (12.8 cm) wide at the same unit (see Cz above);
// the unit is not rescaled, because that would shorten the brain to under xiang's 1 SD. The same number is BRAIN_CM_PER_UNIT of kit/body.js
// and VIEWS.brain.unit * 100 of places/layout.js: the brain is the same size at the brain level and inside the body.
export const HEMI_CM_PER_UNIT = 1.2196;
// The sulci and borders in the lateral (x, y) plane, in built units, measured from the atlas volumes (see the top of the file); the _0 versions are the
// same lines in the old frame, where the folds are sampled. The lateral sulcus runs from the temporal pole back and up to about x 1.8; the central sulcus
// from the top margin down to just above it; the parieto-occipital sulcus meets the top margin near x 4.75 and the occipital lobe's front border runs
// from there straight down to the notch at the lower edge near x 3.6.
export const LATERAL = [[-3.40, -3.39], [-2.24, -1.92], [-1.31, -1.62], [-0.38, -1.03], [0.56, -0.52], [1.80, 0.00]];
export const CENTRAL = [[1.18, 4.28], [0.56, 3.69], [0.09, 2.95], [-0.22, 2.07], [-0.76, 1.48], [-1.07, 0.59], [-1.15, -0.74]];
export const OCCIP = [[4.75, 2.80], [3.60, -3.10]];
const toOld = poly => poly.map(([x, y]) => [x / SX, y / SY]);
const OCCIP_0 = toOld(OCCIP);
// The temporal lobe's upper border: the lateral sulcus, carried a little down and forward to the temporal pole's front, and behind its end back to the
// middle of the occipital border (the usual line).
const TEMPORAL_FRONT = -3.6;
export const TEMPORAL = [[TEMPORAL_FRONT, -3.64], ...LATERAL, [(OCCIP[0][0] + OCCIP[1][0]) / 2, (OCCIP[0][1] + OCCIP[1][1]) / 2]];

export function distToPoly(x, y, poly) {
  let best = 1e9;
  for (let i = 0; i < poly.length - 1; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[i + 1];
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2));
    best = Math.min(best, Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)));
  }
  return best;
}
// y of a polyline at x (clamped at the ends), for polylines that run along x
export function polyY(poly, x) {
  if (x <= poly[0][0]) return poly[0][1];
  for (let i = 0; i < poly.length - 1; i++) {
    if (x <= poly[i + 1][0]) { const u = (x - poly[i][0]) / (poly[i + 1][0] - poly[i][0]); return poly[i][1] + u * (poly[i + 1][1] - poly[i][1]); }
  }
  return poly[poly.length - 1][1];
}
// x of a polyline at y (for lines that run mostly along y; poly is listed from high y to low y); the slopes past the ends are the old frame's 0.15 and 0.25
export function polyX(poly, y) {
  if (y >= poly[0][1]) return poly[0][0] + (poly[0][1] - y) * 0.15 * SX / SY;
  for (let i = 0; i < poly.length - 1; i++) {
    if (y >= poly[i + 1][1]) { const u = (poly[i][1] - y) / (poly[i][1] - poly[i + 1][1]); return poly[i][0] + u * (poly[i + 1][0] - poly[i][0]); }
  }
  const n = poly.length; return poly[n - 1][0] + (poly[n - 1][1] - y) * 0.25 * SX / SY;
}

export function lobeAt(x, y) {
  if (fT(x, y) < 0) return 'temporal';
  if (fO(x, y) < 0) return 'occipital';
  if (fF(x, y) < 0) return 'frontal';
  return 'parietal';
}

// the temporal bulge's direction and the two directions across it (along x, and the third)
const T_AXIS = (() => {
  const t = new THREE.Vector3(...SHAPE.t).normalize();
  const e1 = new THREE.Vector3(1, 0, 0).addScaledVector(t, -t.x).normalize(), e2 = new THREE.Vector3().crossVectors(t, e1);
  return [t.toArray(), e1.toArray(), e2.toArray()];
})();
const smooth01 = t => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

// radius of the smooth hemisphere from C0 in the unit direction (dx, dy, dz) (no folds); the same on both sides of z = 0
export function baseRadiusOf(dx, dy, dz) {
  const S = SHAPE, az = Math.abs(dz), r = Math.hypot(dy, az);
  const s = r > 1e-9 ? dy / r : 0, co = r > 1e-9 ? az / r : 1;   // the angle round the x axis: sine up, cosine to the side
  const tent = s < 0 ? S.hM * Math.exp(-((co / S.wco) ** 2)) * smooth01(-2 * s) * smooth01((dx - S.m0) / S.m1) * (1 - S.m4 * smooth01((dx - S.m2) / 0.3)) : 0;
  const b = s > 0 ? S.bu : (S.bdf + (S.bdb - S.bdf) * smooth01((dx + S.bw) / (2 * S.bw))) * (1 - tent), m = s > 0 ? S.mu : S.md;
  const rho = Math.pow(Math.pow(co / S.c, m) + Math.pow(Math.abs(s) / b, m), -1 / m);   // the cross-section's radius
  const front = dx < 0, a = front ? S.af : S.ab, ns = front ? S.nsf : S.nsb, nv = s > 0 ? (front ? S.ntf : S.ntb) : (front ? S.nbf : S.nbb), n = ns + (nv - ns) * s * s;
  let R = Math.pow(Math.pow(Math.abs(dx) / a, n) + Math.pow(r / rho, n), -1 / n);
  // the temporal lobe
  const [t, e1, e2] = T_AXIS, u = dx * e1[0] + dy * e1[1] + az * e1[2], v = dx * e2[0] + dy * e2[1] + az * e2[2], h = u * u + v * v;
  if (h > 1e-12) {
    const ang = Math.acos(Math.max(-1, Math.min(1, dx * t[0] + dy * t[1] + az * t[2]))), su = u < 0 ? S.sf : S.sb;
    const p = 2 + (S.pf - 2) * smooth01(-u / Math.sqrt(h));   // toward the front the bulge ends more sharply (the temporal pole), with the soft notch under the frontal lobe
    R *= 1 + S.hT * Math.exp(-Math.pow((ang * ang) * (u * u / (su * su) + v * v / (S.sa * S.sa)) / h, p / 2));
  } else if (dx * t[0] + dy * t[1] + az * t[2] > 0) R *= 1 + S.hT;
  return R;
}

// Colours (step brain-realism). A fresh brain's cortex is one colour all over, a pinkish grey-beige; the folds carry the look: the
// crowns of the gyri are a little lighter, the sulci deeper and more grey-brown. The four lobes share it (told apart by their
// borders and, when picked, by the highlight). The cerebellum is a little darker and greyer; the brainstem a paler, creamier beige (its vertex colours only darken it in the grooves)
// (white matter shows on its surface). levels/brain/bake.js and levels/body/runtime.js use these same constants.
export const CORTEX_COLOUR = { crown: 0xdac4b8, mid: 0xcdb3a6, sulcus: 0x7d6256 };
export const CEREBELLUM_COLOUR = 0xb39d90;
export const BRAINSTEM_COLOUR = 0xe2d2bb;
export const GROOVE_COLOUR = CORTEX_COLOUR.sulcus;   // the floor of the lateral and central sulci (parts of their own): the colour of a sulcus

// ---- the hippocampus (step 6s40) ----
// It is the hippocampus level's own solid (kit/hippoOrgan.js, its section kit/hippoSection.js), so zooming from the brain into it shows the same
// object, at its true size (4.26 cm along its curved axis, 3.5 units here). Where it lies is measured from the atlas volumes (TemplateFlow),
// 22 Dec 2026: the Harvard-Oxford subcortical atlas (max-probability at 25 and 50 %) on MNI152 NLin6 (ciric-2022), mapped onto our cortex's box as the
// cortex is (see the top of the file): the head low and in front (x -1, y -3.6), the tail up and behind (x 1.9, y -1.5), 1.4 to 2.8 units from the
// midline. It was fitted as a rigid body: its own frame has the tail at +z, up +y and the medial side +x, so it is turned a quarter turn about y (organ
// +z to the back, +x to the midline), then tilted `pitch` radians (tail up) about z and turned `yaw` about y (head a little to the midline); no roll
// (the data do not fix it: the section stays upright). `origin` is the organ's (0, 0, 0), in brain units: the hippocampus level's anchor.
export const HIPPO = { scale: ORGAN_UNIT * 100 / HEMI_CM_PER_UNIT, pitch: 0.52, yaw: -0.04, origin: [0.7, -2.48, 1.84] };
// a direction of the organ's frame turned into the brain's (no scale, no move)
function turned(x, y, z) {
  const c = Math.cos(HIPPO.pitch), s = Math.sin(HIPPO.pitch), cy = Math.cos(HIPPO.yaw), sy = Math.sin(HIPPO.yaw);
  const bx = z * c - y * s, by = z * s + y * c, bz = -x;
  return [bx * cy + bz * sy, by, -bx * sy + bz * cy];
}
// a point of the organ (its units, 1.2 mm) in brain units
export function hippoToBrain(x, y, z) {
  const [a, b, c] = turned(x, y, z), k = HIPPO.scale;
  return [HIPPO.origin[0] + a * k, HIPPO.origin[1] + b * k, HIPPO.origin[2] + c * k];
}
// is a point inside the smooth (unfolded) hemisphere?
export function insideSmooth(x, y, z) {
  const dx = x - C0[0], dy = y - C0[1], dz = z - C0[2], l = Math.hypot(dx, dy, dz);
  return l < baseRadiusOf(dx / l, dy / l, dz / l);
}

// How finely each part is built. 'high' is the brain level's own mesh. 'low' is for the body level (1 body unit = 1 cm, so 1 mm is
// 0.08 brain units): the cortex outline is held within 1 mm by the mesh chosen below (see kit/brain.test.js, which measures it).
// The high cortex is an icosphere (`cortex` subdivisions). The low one (step 6s46) is its own mesh (`rings`, lowCortexMesh below), with
// hardly any triangles on the flat medial face, so that about 16,000 lie on the outer side, where the folds are. It has the brain level's
// own sulci without the short side branches, each at least `groove.width` wide (the half width at 1/e), so that the mesh can hold it.
// `box` is kit/body.js BRAIN_UNITS, which the head is built round (body.test.js checks the built extent to 0.001 unit): the built low cortex
// is fitted to it, axis by axis, a change of at most 0.015 units (0.2 mm), since where exactly the extremes fall depends on the mesh.
const DETAIL = {
  high: { cortex: 76, lean: 0.3, snap: [0.03, 0.11], strip: { width: 0.055, lift: 0.09, every: 1 }, cere: [100, 128], folia: { spacing: 0.36, depth: 0.085 }, stem: [150, 112, 0.0065], hip: { organ: { ringStep: 4, pointStep: 2 }, fimbria: { ringStep: 4, angleStep: 2 } }, ento: [20, 40] },
  low: { rings: 15, snap: [0.065, 0.2], apart: 0.07, groove: { width: 0.14, scale: 1.2, depth: 1 }, box: [[-7.1215, -5.386, 0], [6.9915, 4.4282, 5.2494]], strip: { width: 0.11, lift: 0.1, every: 2 }, cere: [44, 52], folia: { spacing: 0.72, depth: 0.07 }, stem: [34, 30, 0], hip: { organ: { ringStep: 14, pointStep: 5 }, fimbria: { ringStep: 16, angleStep: 4 } }, ento: [7, 16] },
};

// the plain data of a BufferGeometry
function data(g) {
  const o = { position: g.attributes.position.array, normal: g.attributes.normal.array };
  if (g.attributes.uv) o.uv = g.attributes.uv.array;
  if (g.attributes.color) o.color = g.attributes.color.array;
  if (g.index) o.index = g.index.array;
  return o;
}

// The icosphere the cortex starts from, merged, with no uv or normal.
function cortexSphere(subdivision) {
  let g = new THREE.IcosahedronGeometry(1, subdivision);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return mergeVertices(g, 1e-4);
}

// The low cortex's mesh (step 6s46), as unit directions from C0 (brainGeometry's loop puts them on the folded surface). The outer side is the
// half of the sphere at z >= 0: rings round the side's pole (+z) down to the rim at z 0, zipped together, then twice split in four. At each size it is
// evened out on the smooth surface (each vertex moved toward the middle of its triangles, by their areas, and edges flipped to the shorter pair),
// since directions evenly spread from C0 are far from evenly spread on a surface 2 to 8 units from it. The flat medial face is a few coarse rings of
// the other half (the loop lays that half out on z 0, inside the outer side's rim), so the two share the rim and the mesh is closed.
// userData.outer is the number of the outer side's indices.
function lowCortexMesh(rings) {
  const step = Math.PI / 2 / rings, V = [];
  let index = [];
  // a ring of n directions of radius q round the z axis at height z (the medial face's are under the rim, q its radius on the disc)
  const ring = (n, q, z, turn) => Array.from({ length: n }, (_, j) => {
    const a = (j + turn) / n * Math.PI * 2;
    V.push([q * Math.cos(a), q * Math.sin(a), z]);
    return { id: V.length - 1, a };
  });
  // the triangles between an inner ring and an outer one, anticlockwise seen from +z (or, with `under`, from -z)
  const zip = (A, B, under) => {
    const tri = (a, b, c) => (under ? index.push(a, c, b) : index.push(a, b, c));
    const na = A.length, nb = B.length, at = (R, i) => R[i % R.length].a + Math.floor(i / R.length) * Math.PI * 2;
    let i = 0, j = 0;
    while (j < nb || (na > 1 && i < na)) {
      if (j < nb && (na === 1 || i >= na || at(B, j + 1) <= at(A, i + 1))) { tri(A[i % na].id, B[j % nb].id, B[(j + 1) % nb].id); j++; }
      else { tri(A[i % na].id, B[j % nb].id, A[(i + 1) % na].id); i++; }
    }
  };
  let last = ring(1, 0, 1, 0);
  for (let k = 1; k <= rings; k++) {
    const t = k * step, next = ring(Math.max(6, Math.round(Math.PI * 2 * Math.sin(t) / (1.1547 * step))), k === rings ? 1 : Math.sin(t), k === rings ? 0 : Math.cos(t), (k % 2) / 2);
    zip(last, next); last = next;
  }
  // the rim (the section at z 0) by its own length: its points stand at equal steps along it, since the radius changes fast with the angle under
  // the back half (the medial underside's lift) and equal angles would leave long edges there
  const M = 4000, table = [0], at = a => onSmooth(Math.cos(a), Math.sin(a), 0);
  for (let k = 1; k <= M; k++) table.push(table[k - 1] + dist(at(k / M * Math.PI * 2), at((k - 1) / M * Math.PI * 2)));
  const onCurve = t => {   // the rim's point at the share t of its length
    const want = (t % 1) * table[M];
    let lo = 0, hi = M;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m] <= want) lo = m; else hi = m; }
    const a = (lo + (want - table[lo]) / (table[hi] - table[lo])) / M * Math.PI * 2;
    return [Math.cos(a), Math.sin(a), 0];
  };
  let rim = last.map(r => r.id);
  const share = new Map(rim.map((v, j) => [v, j / rim.length]));
  rim.forEach(v => { V[v] = onCurve(share.get(v)); });
  const P = V.map(d => onSmooth(...d));
  // evening out, on the smooth surface: `times` moves of every vertex inside the rim
  const even = times => {
    const onRim = new Uint8Array(V.length); rim.forEach(v => { onRim[v] = 1; });
    for (let it = 0; it < times; it++) {
      const sum = new Float64Array(V.length * 3), weight = new Float64Array(V.length);
      for (let f = 0; f < index.length; f += 3) {
        const a = P[index[f]], b = P[index[f + 1]], c = P[index[f + 2]], w = Math.hypot(...cross(sub(b, a), sub(c, a)));
        for (let k = 0; k < 3; k++) { const v = index[f + k]; weight[v] += w; for (let e = 0; e < 3; e++) sum[v * 3 + e] += w * (a[e] + b[e] + c[e]) / 3; }
      }
      for (let v = 0; v < V.length; v++) if (!onRim[v]) { V[v] = unit([0, 1, 2].map(e => sum[v * 3 + e] / weight[v] - C0[e])); P[v] = onSmooth(...V[v]); }
      if (it % 4 === 3) flip();
    }
  };
  // flip every inner edge whose other diagonal is shorter (by a margin), one flip a triangle a pass
  const flip = () => {
    const edges = new Map(), used = new Uint8Array(index.length / 3), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), has = new Set();
    for (let f = 0; f < index.length; f += 3) for (let k = 0; k < 3; k++) {
      const a = index[f + k], b = index[f + (k + 1) % 3], e = key(a, b), other = edges.get(e);
      if (other === undefined) edges.set(e, [f, k]); else has.add(e), other.push(f, k);
    }
    for (const [, [f, k, h, l]] of edges) {
      if (h === undefined || used[f / 3] || used[h / 3]) continue;
      const a = index[f + k], b = index[f + (k + 1) % 3], c = index[f + (k + 2) % 3], d = index[h + (l + 2) % 3];
      if (c === d || edges.has(key(c, d)) || dist(P[c], P[d]) > 0.92 * dist(P[a], P[b])) continue;
      index.splice(f, 3, c, a, d); index.splice(h, 3, d, b, c);
      used[f / 3] = used[h / 3] = 1;
      edges.set(key(c, d), [f, 0]);
    }
  };
  // every triangle into four, the new points on the smooth surface (between two rim points, on the rim)
  const split = () => {
    const mids = new Map(), next = [], onRim = new Map(rim.map((v, j) => [v, j]));
    const after = new Map();   // the rim's new points, by the point before them
    const mid = (a, b) => {
      const e = a < b ? a * 1e6 + b : b * 1e6 + a;
      let m = mids.get(e);
      if (m === undefined) {
        const i = onRim.get(a), j = onRim.get(b), n = rim.length;
        let d = unit([0, 1, 2].map(c => (P[a][c] + P[b][c]) / 2 - C0[c]));
        if (i !== undefined && j !== undefined && ((i + 1) % n === j || (j + 1) % n === i)) {
          const from = (i + 1) % n === j ? a : b, to = from === a ? b : a, t = share.get(from) + ((share.get(to) - share.get(from) + 1) % 1) / 2;
          d = onCurve(t); share.set(V.length, t % 1); after.set(from, V.length);
        }
        m = V.length; V.push(d); P.push(onSmooth(...d)); mids.set(e, m);
      }
      return m;
    };
    for (let f = 0; f < index.length; f += 3) {
      const [a, b, c] = [index[f], index[f + 1], index[f + 2]], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    index = next;
    rim = rim.flatMap(v => [v, after.get(v)]);
  };
  even(200); split(); even(40); split(); even(12);
  const outer = index.length;
  // the medial face: from the rim inward, at these radii, each ring with a share of the rim's points
  let above = rim.map(v => ({ id: v, a: Math.atan2(V[v][1], V[v][0]) })).sort((u, v) => u.a - v.a);
  for (const [q, part] of [[0.94, 0.5], [0.76, 0.2], [0.45, 0.08]]) {
    const inner = ring(Math.round(rim.length * part), q, -Math.sqrt(1 - q * q), 0);
    for (const r of inner) if (r.a > Math.PI) r.a -= Math.PI * 2;
    inner.sort((u, v) => u.a - v.a);
    zip(inner, above, true); above = inner;
  }
  zip(ring(1, 0, -1, 0), above, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(V.flat()), 3));
  g.setIndex(index);
  g.userData.outer = outer;
  return g;
}

// the largest gap between the unfolded hemisphere's surface and the triangles of the cortex mesh (an icosphere's subdivision, or 'low'), in brain units
// (the vertices lie on the surface; each triangle's middle sags inside it), over `n` directions spread over the sphere (its half for 'low', whose
// other half is the flat medial face)
export function cortexSag(subdivision, n = 200) {
  const low = subdivision === 'low', g = low ? lowCortexMesh(DETAIL.low.rings) : cortexSphere(subdivision), P = g.attributes.position;
  if (low) g.setIndex(Array.from(g.index.array.subarray(0, g.userData.outer)));
  for (let i = 0; i < P.count; i++) {
    const R = baseRadiusOf(P.getX(i), P.getY(i), P.getZ(i));
    P.setXYZ(i, C0[0] + P.getX(i) * R, C0[1] + P.getY(i) * R, C0[2] + P.getZ(i) * R);
  }
  const ray = new THREE.Ray(), o = new THREE.Vector3(C0[0], C0[1], C0[2]), d = new THREE.Vector3(), hit = new THREE.Vector3();
  const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), C3 = new THREE.Vector3(), I = g.index.array;
  let worst = 0;
  for (let i = 0; i < n; i++) {   // a Fibonacci spiral
    const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
    d.set(r * Math.cos(a), y, low ? Math.abs(r * Math.sin(a)) : r * Math.sin(a));
    ray.set(o, d);
    for (let f = 0; f < I.length; f += 3) {
      if (ray.intersectTriangle(A3.fromBufferAttribute(P, I[f]), B3.fromBufferAttribute(P, I[f + 1]), C3.fromBufferAttribute(P, I[f + 2]), false, hit)) {
        worst = Math.max(worst, baseRadiusOf(d.x, d.y, d.z) - hit.distanceTo(o));
        break;
      }
    }
  }
  g.dispose();
  return worst;
}

// Signed border functions of (x, y), negative inside the lobe; lobeAt tries the lobes in this order (temporal, occipital, frontal, rest).
export const fT = (x, y) => Math.max(y - polyY(TEMPORAL, x), x - polyX(OCCIP, y), TEMPORAL_FRONT - x);
export const fO = (x, y) => polyX(OCCIP, y) - x;
export const fF = (x, y) => x - polyX(CENTRAL, y);
const CLIPS = [['temporal', fT], ['occipital', fO], ['frontal', fF]];

// The cortex's colour at a fold value s (-1 a gyrus crown ... 0 the open surface ... 1 the bottom of a sulcus), in the colours above.
const CROWN = new THREE.Color(CORTEX_COLOUR.crown), MID = new THREE.Color(CORTEX_COLOUR.mid), SULCUS = new THREE.Color(CORTEX_COLOUR.sulcus);
const tone = new THREE.Color();
function cortexTone(s) {
  return s < 0 ? tone.copy(MID).lerp(CROWN, Math.min(1, -s)) : tone.copy(MID).lerp(SULCUS, Math.min(1, s));
}

// Sort the cortex triangles into the four lobes by clipping along the borders. A triangle that crosses a border is cut where the border
// function is zero (bisection along the straight edge), so the cut lies on the flat triangle and neighbours share cut points (no cracks).
function clipLobes(P, N, shade, index) {
  const px = Array.from(P.array), nx = Array.from(N.array), sh = Array.from(shade);
  const cache = new Map();
  const cut = (a, b, fi, f) => {
    const key = (a < b ? a + '_' + b : b + '_' + a) + '_' + fi;
    let id = cache.get(key);
    if (id !== undefined) return id;
    const lo = a < b ? a : b, hi = a < b ? b : a;   // fixed direction so both neighbours get the same point
    const at = t => [px[lo * 3] + t * (px[hi * 3] - px[lo * 3]), px[lo * 3 + 1] + t * (px[hi * 3 + 1] - px[lo * 3 + 1])];
    const neg = f(...at(0)) < 0;
    let t0 = 0, t1 = 1;
    for (let i = 0; i < 24; i++) { const m = (t0 + t1) / 2; if ((f(...at(m)) < 0) === neg) t0 = m; else t1 = m; }
    const t = (t0 + t1) / 2;
    id = sh.length;
    for (let k = 0; k < 3; k++) px.push(px[lo * 3 + k] + t * (px[hi * 3 + k] - px[lo * 3 + k]));
    const v = [0, 1, 2].map(k => nx[lo * 3 + k] + t * (nx[hi * 3 + k] - nx[lo * 3 + k])), l = Math.hypot(...v) || 1;
    nx.push(v[0] / l, v[1] / l, v[2] / l);
    sh.push(sh[lo] + t * (sh[hi] - sh[lo]));
    cache.set(key, id);
    return id;
  };
  const buckets = { frontal: [], parietal: [], temporal: [], occipital: [] };
  let rest = Array.from(index);
  CLIPS.forEach(([name, f], fi) => {
    const next = [], inside = buckets[name], isIn = v => f(px[v * 3], px[v * 3 + 1]) < 0;
    for (let i = 0; i < rest.length; i += 3) {
      const c = [rest[i], rest[i + 1], rest[i + 2]], s = c.map(isIn), n = s[0] + s[1] + s[2];
      if (n === 3) { inside.push(...c); continue; }
      if (n === 0) { next.push(...c); continue; }
      const pin = [], pout = [];
      for (let k = 0; k < 3; k++) {
        const a = c[k], b = c[(k + 1) % 3];
        (s[k] ? pin : pout).push(a);
        if (s[k] !== s[(k + 1) % 3]) { const m = cut(a, b, fi, f); pin.push(m); pout.push(m); }
      }
      for (let k = 1; k < pin.length - 1; k++) inside.push(pin[0], pin[k], pin[k + 1]);
      for (let k = 1; k < pout.length - 1; k++) next.push(pout[0], pout[k], pout[k + 1]);
    }
    rest = next;
  });
  buckets.parietal = rest;
  const lobes = {};
  for (const [name, tri] of Object.entries(buckets)) {
    const pos = new Float32Array(tri.length * 3), nor = new Float32Array(tri.length * 3), col = new Float32Array(tri.length * 3);
    tri.forEach((vi, k) => {
      for (let j = 0; j < 3; j++) { pos[k * 3 + j] = px[vi * 3 + j]; nor[k * 3 + j] = nx[vi * 3 + j]; }
      const s = sh[vi];
      const c = cortexTone(s);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    });
    lobes[name] = { position: pos, normal: nor, color: col };
  }
  return lobes;
}

// ---- the cerebellum (step 6s37) ----
// Its side outline and widths are MEASURED from published atlas volumes (TemplateFlow, 21 Dec 2026), not quoted from any article's text:
// the Diedrichsen cerebellum atlas (diedrichsen-2009) with the Harvard-Oxford cortex (desikan-2006) on MNI152 NLin6 (ciric-2022), cross-checked
// on MNI152 2009c with the aseg segmentation (fonov-2011, fischl-2002): its back 14 mm in front of the occipital pole, its bottom 69 mm below the
// pole and 15 mm below the temporal lobe's lowest point, 112 x 64 x 66 mm (width, front-back, height). Scaled to this cerebrum (width 0.89, length
// 0.94, height 0.90 of the MNI 144 x 183 x 134 mm): about 99 x 60 x 59 mm. The heights are anchored on the vertex and the temporal lobe (the
// model's occipital pole sits higher in the brain than the atlas one: 52 % against 41 % of the height, so anchoring on the pole would put the
// bottom 13 mm higher). Rows: [mm in front of the occipital pole, top and bottom of the hemisphere below the pole's height, half width]. The
// first and the last rows close the surface.
// The midline (the vermis) is not taken row by row. In the atlas its bottom is 9 to 14 mm above the hemisphere's 20 to 40 mm in front of the
// pole, only 2 to 4 mm at 45 to 55 mm and 14 mm at 60 mm, which drawn point by point gave a jagged underside; here the vallecula is one smooth
// groove 7 to 11 mm deep between two rounded hemispheres (VALLECULA_MM: [mm in front of the pole, mm the midline lies above the hemisphere]).
const CERE_MM = [
  [14.0, -35, -35, 14],
  [14.8, -32, -38, 20],
  [16, -27, -43, 29],
  [20, -23, -49, 36],
  [25, -21, -55, 43],
  [30, -17, -60, 48],
  [35, -14, -63, 52],
  [40, -9, -65, 54],
  [45, -6, -66, 56],
  [50, -5, -68, 56],
  [55, -4, -69, 55],
  [60, -8, -67, 53],
  [65, -14, -61, 47],
  [70, -19, -52, 39],
  [75, -27, -38, 31],
  [77.0, -32, -34, 22],
];
const VALLECULA_MM = [[14, 5], [24, 10], [36, 11], [55, 7], [66, 7], [77, 0]];
const FOLIA_AT = [2.0, 0.0];   // [x, z] in brain units: the point the folia's arcs on top and underneath go round (shape)
// atlas mm to brain units: x = the occipital pole (7.00) less the distance in front of it, y from the vertex (4.43; the pole is 79 mm below it there)
const cereX = fwd => 7.00 - fwd * 0.94 / (10 * HEMI_CM_PER_UNIT);
const cereY = h => 4.43 + (h - 79) * 0.896 / (10 * HEMI_CM_PER_UNIT);
const cereW = w => w * 0.89 / (10 * HEMI_CM_PER_UNIT);

// a monotone cubic (Fritsch-Carlson) through points with rising x
function monotone(pts) {
  const n = pts.length, X = pts.map(p => p[0]), Y = pts.map(p => p[1]), d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => {
    if (x <= X[0]) return Y[0];
    if (x >= X[n - 1]) return Y[n - 1];
    let i = 0; while (x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return Y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + Y[i + 1] * (-2 * t3 + 3 * t2) + m[i + 1] * h * (t3 - t2);
  };
}

// straight lines through points [angle, distance] sorted by angle (equal angles: the farther one counts)
function byAngle(pts) {
  const P = [];
  for (const p of pts) { const q = P[P.length - 1]; if (q && p[0] - q[0] < 1e-3) q[1] = Math.max(q[1], p[1]); else P.push([p[0], p[1]]); }
  return x => {
    if (x <= P[0][0]) return P[0][1];
    let lo = 0, hi = P.length - 1;
    if (x >= P[hi][0]) return P[hi][1];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][0] <= x) lo = m; else hi = m; }
    return P[lo][1] + (P[hi][1] - P[lo][1]) * (x - P[lo][0]) / (P[hi][0] - P[lo][0]);
  };
}
const softMin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// The lowest y of the smooth cerebrum above the point (x, z): the underside of the occipital and temporal lobes, the tentorium's side of them.
// Infinity where the hemisphere is not above (x, z) at all.
function cerebrumUnderside(x, z) {
  let lo = -9, hi = null;
  for (let y = -9; y <= 0.5; y += 0.25) { if (insideSmooth(x, y, z)) { hi = y; break; } lo = y; }
  if (hi === null) return Infinity;
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (insideSmooth(x, m, z)) hi = m; else lo = m; }
  return lo;
}

// The cerebellum's left half (z >= 0; the runtime mirrors it for the right one), about CEREBELLUM_AT: rows along x, each a closed cross-section
// from the midline at the top, out round the side to the midline at the bottom, and a flat medial face at z = 0. It is the real form, not an
// ellipsoid: two hemispheres with the vermis between (higher underneath and notched at the back and at the front, where the brainstem and the
// fourth ventricle sit), a top that follows the underside of the occipital and temporal lobes (the tentorium: high in the front middle, sloping
// down to the back), a rounded back under the occipital lobe, and fine folia. On the outer surface the folia are transverse, as on a real one:
// close, roughly parallel curved lines that run round the hemisphere, following its margin (the horizontal fissure along the side and round the
// back). (Folds that fan out from one point are what a midline CUT shows, the arbor vitae, not the surface.) Their spacing (about 4 mm) and
// depth are shape; no source figure is used for them.
function cerebellumData(D, noise) {
  const [rows, cols] = D.cere, half = cols / 2;
  const mm = CERE_MM, fwd0 = mm[0][0], fwd1 = mm[mm.length - 1][0];
  const col = k => monotone(mm.map(r => [r[0], r[k]]));
  const topF = col(1), botF = col(2), wF = col(3), valleculaF = monotone(VALLECULA_MM);
  const xb = cereX(fwd0), xf = cereX(fwd1);
  const at = CEREBELLUM_AT;

  const outer = [];   // [x, y, z] rows of cols + 1
  const medial = [];  // [top, bottom] of each row, on z = 0
  for (let i = 0; i <= rows; i++) {
    const t = (1 - Math.cos(Math.PI * i / rows)) / 2;   // dense rows at the two ends
    const fwd = fwd0 + (fwd1 - fwd0) * t, x0 = cereX(fwd);
    const w = cereW(wF(fwd));
    // the point of the section at the midline distance z and the direction s (-1 the bottom, 0 the outer edge, 1 the top)
    const point = (z, s) => {
      // the midline is notched out at both ends: the rows' x is squeezed toward the middle (behind the brainstem at the front, the vallecula at the back)
      const back = xb - 0.46 * Math.exp(-((z / 0.7) ** 2)), front = xf + 1.0 * Math.exp(-((z / 1.0) ** 2));
      const x = front + (x0 - xf) / (xb - xf) * (back - front);
      // the hemisphere's underside, rising to the vermis near the midline
      let bot = cereY(botF(fwd) + valleculaF(fwd) * (1 - smooth01(z / 1.5)));
      // the top: the underside of the cerebrum above (the tentorium), and never higher than the atlas top at its highest
      const under = cerebrumUnderside(x, z);
      let top = softMin(under - 0.05, cereY(-4), 0.3);
      // where the lobes press down (at the front) the cerebellum keeps a thickness, tucked a little up into them (about 0.4 units at most)
      const thick = Math.max(0, cereY(topF(fwd)) - cereY(botF(fwd)));
      top = -softMin(-top, -softMin(bot + Math.min(thick, 1.7), under + 0.35, 0.3), 0.3);
      bot = Math.min(bot, top - 0.05);   // where the lobes press the top down below the atlas bottom (the front tip), the bottom gives way, so the surface does not cross itself
      // the two ends close as rounded edges: the back toward its rearmost point, the front toward its own middle
      const sb = Math.min(1, (fwd - fwd0) / 12), sf = Math.min(1, (fwd1 - fwd) / 10);
      const eb = Math.sqrt(sb * (2 - sb)), ef = Math.sqrt(sf * (2 - sf));
      const rear = cereY(-35), mean = (top + bot) / 2;
      top = rear + (top - rear) * eb; bot = rear + (bot - rear) * eb;
      top = mean + (top - mean) * ef; bot = mean + (bot - mean) * ef;
      const c = (top + bot) / 2, h = (top - bot) / 2;
      return [x, c + s * h, z];
    };
    // the section's outline (a full, rounded superellipse) from the top (phi 90 degrees) round the side (0) to the bottom (-90), then taken
    // again at equal steps of arc length, so that the folds, which run along x, have the same number of points each
    const section = phi => {
      const cs = Math.max(0, Math.cos(phi)), sn = Math.sin(phi), z = Math.abs(phi) > 1.5707 ? 0 : w * Math.pow(cs, 2 / 2.6);
      return point(z, Math.sign(sn) * Math.pow(Math.abs(sn), 2 / 2.3));
    };
    const even = (from, to) => {
      const n = 40, pts = [], len = [0];
      for (let k = 0; k <= n; k++) pts.push(section(from + (to - from) * k / n));
      for (let k = 1; k <= n; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]));
      const out = [];
      for (let q = 0, k = 1; q <= half; q++) {
        const want = len[n] * q / half;
        while (k < n && len[k] < want) k++;
        const u = len[k] > len[k - 1] ? Math.max(0, Math.min(1, (want - len[k - 1]) / (len[k] - len[k - 1]))) : 0;
        out.push([0, 1, 2].map(c => pts[k - 1][c] + u * (pts[k][c] - pts[k - 1][c])));
      }
      return out;
    };
    const ring = even(Math.PI / 2, 0).concat(even(0, -Math.PI / 2).slice(1));
    outer.push(ring);
    medial.push([ring[0], ring[cols]]);
  }

  // indexed mesh: the outer surface and the medial face (its own vertices, a hard edge)
  const nO = (rows + 1) * (cols + 1), position = new Float32Array((nO + (rows + 1) * 2) * 3);
  const put = (k, p) => { position[k * 3] = p[0] - at[0]; position[k * 3 + 1] = p[1] - at[1]; position[k * 3 + 2] = p[2] - at[2]; };
  for (let i = 0; i <= rows; i++) { for (let j = 0; j <= cols; j++) put(i * (cols + 1) + j, outer[i][j]); put(nO + i * 2, medial[i][0]); put(nO + i * 2 + 1, medial[i][1]); }
  const index = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
      index.push(a, c, b, b, c, d);
    }
    const a = nO + i * 2, b = a + 1, c = a + 2, d = a + 3;
    index.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setIndex(index);
  const normals = () => {
    g.computeVertexNormals();
    const N = g.attributes.normal;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const k = i * (cols + 1) + j;
      if (i === 0 || i === rows) { N.setXYZ(k, i === 0 ? 1 : -1, 0, 0); continue; }
      if (j === 0 || j === cols) { const nx = N.getX(k), ny = N.getY(k), l = Math.hypot(nx, ny) || 1; N.setXYZ(k, nx / l, ny / l, 0); }   // the two halves meet smoothly on the midline
    }
    return N;
  };
  // the folia: grooves cut inward along the smooth surface's normal (nothing sticks out of the outline). Each lies at one value of d, the sum of two
  // distances, both zero on the margin and growing inward: in plan (x and z), how far inside the margin the point lies on its ray from FOLIA_AT, a
  // point at the front of the midline behind the brainstem; and the distance along the surface from the side's outline (column `half`), up to 1.2
  // units. So on the side and from behind the folds run parallel to the margin (the horizontal fissure), and on top and underneath they are arcs
  // round the front, concentric with the back margin, crossing the vermis from side to side. d rises only toward FOLIA_AT, so no folds close into
  // rings on a hemisphere.
  const N = normals(), P = g.attributes.position;
  const gap = (a, b) => Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b));
  const side = new Float32Array(nO), cuts = new Float32Array(nO);
  for (let i = 0; i <= rows; i++) {
    for (let j = half + 1; j <= cols; j++) { const k = i * (cols + 1) + j; side[k] = side[k - 1] + gap(k, k - 1); }
    for (let j = half - 1; j >= 0; j--) { const k = i * (cols + 1) + j; side[k] = side[k + 1] + gap(k, k + 1); }
  }
  const { spacing, depth } = D.folia;
  // the margin in plan seen from FOLIA_AT: [angle, distance] of the side's outline and the back's edge, then by angle
  const polar = k => { const x = P.getX(k) + at[0] - FOLIA_AT[0], z = P.getZ(k) + at[2] - FOLIA_AT[1]; return [Math.atan2(z, x), Math.hypot(x, z)]; };
  const margin = [];
  for (let i = 1; i <= rows; i++) margin.push(polar(i * (cols + 1) + half));
  for (let j = 0; j <= half; j++) margin.push(polar(j));
  margin.sort((a, b) => a[0] - b[0]);
  const reach = byAngle(margin);
  for (let i = 1; i < rows; i++) for (let j = 0; j <= cols; j++) {
    const k = i * (cols + 1) + j, x = P.getX(k) + at[0], y = P.getY(k) + at[1], z = P.getZ(k) + at[2];
    const [angle, r] = polar(k);
    const inside = -softMin(0, -(reach(angle) - r), 0.4);   // 0 at the margin
    const d = inside + softMin(side[k], 1.2, 0.6) + 0.07 * noise(x * 0.8 + 3, y * 0.8, z * 0.8) + 0.025 * noise(x * 2.3, y * 2.3 + 5, z * 2.3);
    const folia = Math.pow(1 - Math.abs(Math.sin(Math.PI * d / spacing)), 2.2);
    // the fissures: the horizontal one along the margin, the primary one on the top, and one underneath
    const fissure = (from, deep) => deep * Math.exp(-(((d - from) / 0.11) ** 2));
    const thin = smooth01((P.getY(i * (cols + 1)) - P.getY(i * (cols + 1) + cols)) / 1.2);   // no cuts into the thin ends, which would tear them
    cuts[k] = (depth * folia + fissure(0, 0.16) + (j < half ? fissure(5 * 0.36, 0.1) : fissure(4 * 0.36, 0.08))) * thin;
  }
  for (let i = 1; i < rows; i++) for (let j = 0; j <= cols; j++) {
    const k = i * (cols + 1) + j, c = cuts[k] * (0.35 + 0.65 * smooth01(Math.abs(P.getZ(k) + at[2]) / 0.6));   // shallow on the midline, where the edge of the half would read as notches
    P.setXYZ(k, P.getX(k) - c * N.getX(k), P.getY(k) - c * N.getY(k), P.getZ(k) - c * N.getZ(k));
    if (j === 0 || j === cols) P.setZ(k, 0);
  }
  for (let i = 1; i < rows; i++) {   // the medial face follows the outer surface's edge
    for (const [s, j] of [[0, 0], [1, cols]]) { const k = i * (cols + 1) + j, m = nO + i * 2 + s; P.setXYZ(m, P.getX(k), P.getY(k), 0); }
  }
  normals();
  const out = data(g);
  g.dispose();
  return out;
}

// The hippocampus: the organ's solid and its fimbria with the drawn start of the crus of the fornix, as one surface in brain units, in the hippocampus
// level's own vertex colours (cream alveus, pinkish grey dentate and parahippocampal side; the fimbria its white).
function hippocampusData(D) {
  const off = { clone: () => undefined };   // (the generator wants materials for its meshes; with a detail parameter it makes none)
  const organ = buildOrgan(off, off, D.hip.organ), fim = buildFimbria(organ, off, D.hip.fimbria);
  const parts = [organ.surface, fim.surface], nv = parts.reduce((n, p) => n + p.position.length / 3, 0), ni = parts.reduce((n, p) => n + p.index.length, 0);
  const position = new Float32Array(nv * 3), color = new Float32Array(nv * 3), index = new Uint32Array(ni), white = new THREE.Color(0xf2ece0);
  let v = 0, f = 0;
  for (const p of parts) {
    const n = p.position.length / 3;
    for (let i = 0; i < n; i++) {
      position.set(hippoToBrain(p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]), (v + i) * 3);
      color.set(p.color ? p.color.subarray(i * 3, i * 3 + 3) : white.toArray(), (v + i) * 3);
    }
    for (let i = 0; i < p.index.length; i++) index[f + i] = p.index[i] + v;
    v += n; f += p.index.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  const out = data(g);
  g.dispose();
  return out;
}

// ---- the entorhinal cortex (step 6s40) ----
// A soft patch of cortex on the medial and under side of the front of the parahippocampal gyrus, below, in front of and medial to the hippocampus's
// head, which lies on it. Its place is the anterior parahippocampal gyrus of the cortical atlas (Harvard-Oxford, 25 % max-probability, TemplateFlow,
// 22 Dec 2026, mapped as above): x -1.6 to 0.5, y -4.7 to -3.0, z 0.7 to 2.5. Its exact outline and thickness are schematic. It is a curved cushion:
// round an axis along x above and lateral to it (the gyrus), from its medial side (angle 180 degrees) to under it (270), thick in the middle and thinning
// to nothing at an irregular rim, with small warts on its outer face. Plain data, in brain units.
export const ENTORHINAL_AT = [-0.55, -3.77, 1.6];   // the middle of the patch (for the labels and tests)
const ENTO = { x: -0.55, halfX: 1.05, y: -2.97, z: 2.3, r: 1.25, from: 180, to: 268, thick: 0.62 };
function entorhinalData(D, noise) {
  const [rings, around] = D.ento, deg = Math.PI / 180;
  const n = 1 + rings * around, position = new Float32Array((2 * n - around) * 3), color = new Float32Array((2 * n - around) * 3);
  const tone = new THREE.Color(), base = new THREE.Color(0xc0998b), dark = new THREE.Color(0x93695c);
  // the point of the disc (rho 0..1, phi) on the outer (side 1) or inner (side -1) face
  const put = (k, rho, phi, side) => {
    const wob = 1 + 0.24 * noise(Math.cos(phi) * 1.7 + 3, Math.sin(phi) * 1.7, 11) * rho, u = rho * wob * Math.cos(phi), w = rho * wob * Math.sin(phi);
    const x = ENTO.x + ENTO.halfX * u, a = ((ENTO.from + ENTO.to) / 2 + w * (ENTO.to - ENTO.from) / 2) * deg;
    // the outer face: shallow grooves and the small warts of the entorhinal surface (none on the inner face, which lies on the gyrus)
    const groove = side > 0 ? Math.pow(noise.ridged(x * 1.7 + 5, a * ENTO.r * 1.7, 4.2, 2), 3) : 0, wart = side > 0 ? noise.fbm(x * 5 + 1, a * ENTO.r * 5, 2.5, 2) : 0;
    const h = ENTO.thick * Math.sqrt(Math.max(0, 1 - rho ** 3)) * (0.6 + 0.4 * (1 - u * u)) + (0.07 * wart - 0.2 * groove) * (1 - rho * rho), r = ENTO.r + side * h / 2;
    position.set([x, ENTO.y + r * Math.sin(a), ENTO.z + r * Math.cos(a)], k * 3);
    tone.copy(base).lerp(dark, Math.min(1, groove * 1.1)).multiplyScalar(0.95 + 0.1 * noise.fbm(x * 3, a * 4, 7.5, 2) + 0.06 * wart);
    color.set(tone.toArray(), k * 3);
  };
  // the outer face (vertices 0..n-1), then the inner one without the rim, which the two share
  const at = (side, i, j) => (i === 0 ? (side > 0 ? 0 : n) : side > 0 || i === rings ? 1 + (i - 1) * around + j : n + 1 + (i - 1) * around + j);
  for (const side of [1, -1]) {
    put(side > 0 ? 0 : n, 0, 0, side);
    for (let i = 1; i <= rings; i++) for (let j = 0; j < around; j++) if (side > 0 || i < rings) put(at(side, i, j), i / rings, (j / around) * Math.PI * 2, side);
  }
  const index = [];
  for (const side of [1, -1]) for (let j = 0; j < around; j++) {
    const k = (j + 1) % around, face = (a, b, c) => (side > 0 ? index.push(a, b, c) : index.push(a, c, b));
    face(at(side, 0, 0), at(side, 1, j), at(side, 1, k));
    for (let i = 1; i < rings; i++) { face(at(side, i, j), at(side, i + 1, j), at(side, i + 1, k)); face(at(side, i, j), at(side, i + 1, k), at(side, i, k)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const out = data(g);
  g.dispose();
  return out;
}

// ---- the see-through part of the temporal lobe (step 6s40) ----
// The lobe is opaque where it meets the other lobes (the same colour and no edge) and fades smoothly to TEMPORAL_LOW over the hippocampus and the
// entorhinal cortex, as seen from the side (x, y): one rule for the brain level and the body level's brain. The fade is TEMPORAL_FADE wide.
export const TEMPORAL_LOW = 0.3;
const TEMPORAL_FADE = 1.1, WINDOW_CORE_R = 0.6, BORDER_FADE = 0.9;
// the middle lines of the two structures in (x, y): the hippocampus head to tail, and the entorhinal patch
const WINDOW_CORES = [[[-0.8, -3.45], [0.1, -3.05], [0.75, -2.65], [1.35, -2.2], [1.6, -1.65]], [[-1.2, -3.95], [-0.5, -4.05], [0.2, -3.85]]];
export function temporalAlpha(x, y) {
  const d = Math.min(...WINDOW_CORES.map(c => distToPoly(x, y, c)));
  // how far inside the lobe's border with the other lobes (the lateral sulcus and its way back, the occipital border, the front)
  const inside = fT(x, y) >= 0 ? 0 : Math.min(distToPoly(x, y, TEMPORAL), distToPoly(x, y, OCCIP), x - TEMPORAL_FRONT);
  return 1 - (1 - TEMPORAL_LOW) * smooth01((WINDOW_CORE_R + TEMPORAL_FADE - d) / TEMPORAL_FADE) * smooth01(inside / BORDER_FADE);
}
// the alpha of every vertex of the temporal lobe's mesh: the rule above on the outer surface, and opaque on the flat medial face (z 0), which the window
// looks onto from inside (the lobe is drawn from both sides), so that the window reads as tissue and not as a hole to the background
export function temporalAlphas(position) {
  return Float32Array.from({ length: position.length / 3 }, (_, i) => (position[i * 3 + 2] < 1e-4 ? 1 : temporalAlpha(position[i * 3], position[i * 3 + 1])));
}
// RGB colours with the temporal lobe's alpha as the fourth value (three.js blends vertex alphas)
export function withTemporalAlpha(position, color) {
  const alpha = temporalAlphas(position), out = new Float32Array(alpha.length * 4);
  alpha.forEach((a, i) => out.set([color[i * 3], color[i * 3 + 1], color[i * 3 + 2], a], i * 4));
  return out;
}

// ---- the brainstem (step 6s42) ----
// A loft of horizontal sections, not a tube. The sections' front and back on the midline and their half width are measured from the atlas volumes
// (TemplateFlow), 22 Dec 2026: the Harvard-Oxford subcortical atlas (max-probability at 25 %) on MNI152 NLin6 (ciric-2022), mapped onto our cortex's
// box as the cortex is (see the top of the file). Rows: [y, midline x at the front, midline x at the back, half width], in brain units. The last row is
// not from the atlas: it closes the lower end where the body level's cord starts (STEM_END). Between the rows a monotone cubic.
// The half width from y -3.7 to -4.7 includes part of the middle cerebellar peduncles, so CORE_W is the body of the stem without them (read off the
// rows above and below; shape) and the rest is drawn as the two peduncles running back into the cerebellum.
// The surface's features are shape, from ordinary anatomy, not from the atlas (its 2 mm voxels do not show them): the two cerebral peduncles parting
// upward with the fossa between them, the four colliculi behind the midbrain, the pons's bulge with the shallow basilar groove and faint cross fibres,
// the grooves above and below the pons, the pyramids either side of the anterior median fissure and the olives beside them on the medulla.
export const STEM_ROWS = [
  [-1.7, 0.94, 1.25, 0.58], [-2.1, 0.71, 1.71, 0.87], [-2.5, 0.63, 1.79, 1.09], [-2.9, 0.32, 1.86, 1.16], [-3.3, -0.30, 1.94, 1.16],
  [-3.7, -0.37, 1.79, 1.45], [-4.1, -0.30, 1.94, 1.67], [-4.5, -0.22, 2.17, 1.59], [-4.9, 0.17, 2.25, 1.09], [-5.3, 0.63, 2.33, 0.87],
  [-5.7, 1.01, 2.48, 0.72], [-6.1, 1.17, 2.56, 0.65], [-6.5, 1.40, 2.56, 0.51],
];
export const STEM_END = [1.9965, -6.985, 0];   // the middle of the lower end (the cut face), where the body level's cord starts
const STEM_LOW_ROW = [STEM_END[1], 1.52, 2 * STEM_END[0] - 1.52, 0.47];
const CORE_W = [[STEM_END[1], 0.47], [-6.5, 0.51], [-6.1, 0.65], [-5.7, 0.72], [-5.3, 0.87], [-4.9, 1.02], [-4.5, 1.14], [-4.1, 1.2], [-3.7, 1.2], [-3.3, 1.16], [-2.9, 1.16], [-2.5, 1.09], [-2.1, 0.87], [-1.7, 0.58]];
const STEM_TOP = -1.45;   // the closed top, a low dome above the last atlas row (inside the hemisphere, where the thalamus would begin)

function brainstemData(D, noise) {
  const [rows, around, fibre] = D.stem;
  const up = [STEM_LOW_ROW, ...STEM_ROWS.slice().reverse()];
  const front = monotone(up.map(r => [r[0], r[1]])), back = monotone(up.map(r => [r[0], r[2]])), half = monotone(up.map(r => [r[0], r[3]])), core = monotone(CORE_W);
  const bump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
  const step = (v, from, to) => smooth01((v - from) / (to - from));
  // one point of the surface at height y and angle th (0 the front of the midline, pi the back): [x, z, shade]
  const point = (y, th) => {
    const c = Math.cos(th), s = Math.sin(th), side = Math.abs(Math.atan2(s, c));   // 0 front, pi back, the same on both sides
    const f0 = front(y), b0 = back(y), w0 = core(y), pons = step(y, -5.08, -4.75) * (1 - step(y, -3.3, -2.95));
    const cx = f0 + (b0 - f0) * (0.5 + 0.06 * pons), power = 2 / (2 + 0.3 * pons);
    const A = c > 0 ? cx - f0 : b0 - cx;
    let x = cx - Math.sign(c) * A * Math.pow(Math.abs(c), power), z = Math.sign(s) * w0 * Math.pow(Math.abs(s), power);
    let shade = 1;
    const az = Math.abs(z), f = step(c, 0.0, 0.5), bk = step(-c, 0.0, 0.5);
    // ---- the middle cerebellar peduncles: the sides of the pons drawn back and out into the cerebellum ----
    const e = Math.max(0, half(y) - core(y));
    if (e > 0) {
      const g = bump(side, 1.85, 0.52);
      z += Math.sign(s) * e * 1.08 * g; x += 1.7 * e * g;
    }
    // ---- the midbrain: the two cerebral peduncles (parting upward) and the four colliculi ----
    const mid = step(y, -3.12, -2.8);
    const zc = 0.4 + 0.24 * step(y, -3.1, -1.8);
    const crus = mid * f * bump(az, zc, 0.22);
    x -= 0.3 * crus; shade += 0.04 * crus - 0.14 * mid * f * bump(az, 0, 0.14);
    const colliculi = bk * (0.19 * bump(az, 0.32, 0.21) * bump(y, -2.17, 0.23) + 0.15 * bump(az, 0.29, 0.19) * bump(y, -2.73, 0.2));
    x += colliculi; shade += 0.2 * colliculi - 0.1 * mid * bk * bump(az, 0, 0.09);
    // ---- the pons: the basilar groove between two soft ridges, the grooves above and below it, the cross fibres ----
    const basilar = pons * f * bump(z, 0, 0.19);
    x += 0.11 * basilar - 0.07 * pons * f * bump(az, 0.5, 0.3); shade -= 0.09 * basilar;
    const lower = step(c, -0.3, 0.4) * bump(y, -5.03, 0.085), upper = step(c, -0.2, 0.4) * bump(y, -3.04, 0.085);
    x += 0.13 * lower + 0.08 * upper; shade -= 0.2 * lower + 0.13 * upper;
    if (fibre) {
      // fibres run across the pons and gather into the peduncles, rising a little to the sides
      const wave = Math.sin(2 * Math.PI * (y - 0.11 * z * z + 0.035 * noise(x * 2.1, y * 2.6, z * 2.1)) / 0.19);
      const on = pons * (1 - step(side, 1.9, 2.3));
      x -= fibre * wave * on * c; z += Math.sign(s) * fibre * wave * on * Math.abs(s);
      shade += 0.05 * wave * on;
    }
    // ---- the medulla: the anterior median fissure between the pyramids, the olives beside them, the posterior median sulcus ----
    const med = 1 - step(y, -5.2, -4.98), low = step(y, -6.99, -6.4);
    const pyramid = med * (0.4 + 0.6 * low) * f * bump(az, 0.23, 0.13), fissure = med * f * bump(z, 0, 0.075);
    x -= 0.15 * pyramid - 0.12 * fissure; shade += 0.04 * pyramid - 0.2 * fissure;
    const olive = bump(side, 0.98, 0.3) * Math.exp(-(((y + 5.6) / 0.4) ** 4));
    const groove = bump(side, 0.56, 0.14) * Math.exp(-(((y + 5.6) / 0.45) ** 4));   // between the pyramid and the olive
    x -= (0.17 * olive - 0.04 * groove) * c; z += Math.sign(s) * (0.17 * olive - 0.04 * groove) * Math.abs(s);
    shade += 0.05 * olive - 0.14 * groove;
    const posterior = med * bk * bump(z, 0, 0.08);
    x -= 0.04 * posterior; shade -= 0.1 * posterior;
    shade += 0.045 * noise(x * 1.6 + 2, y * 1.6, z * 1.6) + 0.025 * noise(x * 5, y * 5 + 3, z * 5);
    return [x, z, shade];
  };

  const domeRows = Math.max(3, Math.round(rows / 16));
  const sideRows = rows - domeRows, n = (rows + 1) * around + 1 + around + 1;
  const position = new Float32Array(n * 3), color = new Float32Array(n * 3);
  const put = (k, x, y, z, shade) => {
    position.set([x, y, z], k * 3);
    const m = Math.min(1, shade), d = 1 - m;   // grooves a little pinker and darker, ridges up to the colour itself
    color.set([m, m - 0.1 * d, m - 0.18 * d], k * 3);
  };
  const yRow = i => (i <= sideRows ? STEM_END[1] + (-1.7 - STEM_END[1]) * i / sideRows : -1.7 + (STEM_TOP + 1.7) * Math.sin((i - sideRows) / (domeRows + 1) * Math.PI / 2));
  for (let i = 0; i <= rows; i++) {
    const y = yRow(i), dome = i <= sideRows ? 1 : Math.cos((i - sideRows) / (domeRows + 1) * Math.PI / 2);
    const yy = Math.min(y, -1.7), cx = (front(yy) + back(yy)) / 2;
    for (let j = 0; j < around; j++) {
      const [x, z, shade] = point(yy, j / around * Math.PI * 2);
      put(i * around + j, cx + (x - cx) * dome, y, j === 0 || j * 2 === around ? 0 : z * dome, shade);
    }
  }
  const topC = (rows + 1) * around, capFirst = topC + 1, botC = n - 1;
  put(topC, (front(-1.7) + back(-1.7)) / 2, STEM_TOP, 0, 1);
  for (let j = 0; j < around; j++) put(capFirst + j, position[j * 3], position[j * 3 + 1], position[j * 3 + 2], 0.93);   // its own ring: a sharp edge round the cut face
  put(botC, ...STEM_END, 0.9);   // last: levels/body/bake.js stemEnd reads it
  const index = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < around; j++) {
    const a = i * around + j, b = i * around + (j + 1) % around;
    index.push(a, b, a + around, b, b + around, a + around);
  }
  for (let j = 0; j < around; j++) {
    const k = (j + 1) % around;
    index.push(rows * around + j, rows * around + k, topC);
    index.push(botC, capFirst + k, capFirst + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const out = data(g);
  g.dispose();
  return out;
}

// ---- the sulci (step 6s44) ----
// The courses of the main sulci are measured from the Destrieux atlas (destrieux-2010: Destrieux, Fischl, Dale & Halgren 2010, NeuroImage 53) on the
// left hemisphere of the average cortical surface fsaverage (TemplateFlow, ciric-2022, tpl-fsaverage den-41k), 23 Dec 2026: the deeper half of each
// sulcus's points, mapped onto our cortex's box axis by axis, binned along their length, as unit directions from C0 (so they lie on the smooth
// surface whatever its radius). It is a measurement: no mesh or surface of the atlas is copied. The ends carried on (the central, pre- and postcentral
// sulci down to above the lateral one and up toward the top margin, the two front rami of the lateral sulcus down to it, the olfactory sulcus and the
// arms of the orbital H) are our own shape, from ordinary anatomy. The lateral sulcus is LATERAL (measured from the Harvard-Oxford atlas, above) with a
// short end turning up. The depths, widths and the small wiggle of every course are shape.
// Each row: [name, depth, width (the half width at 1/e of the groove's profile), directions, whether its last end opens into another sulcus (no fade)].
const MAIN_SULCI = [
  ['central', 0.64, 0.125, [[-0.431, 0.143, 0.891], [-0.403, 0.394, 0.826], [-0.382, 0.465, 0.799], [-0.335, 0.539, 0.773], [-0.282, 0.603, 0.746], [-0.246, 0.661, 0.709], [-0.26, 0.724, 0.639], [-0.194, 0.765, 0.615], [-0.086, 0.802, 0.591], [-0.07, 0.851, 0.521], [-0.081, 0.895, 0.44], [-0.063, 0.93, 0.362], [-0.024, 0.956, 0.293], [0.012, 0.975, 0.223], [0.021, 0.996, 0.085]]],
  ['postcentral', 0.55, 0.12, [[-0.172, 0.34, 0.924], [-0.134, 0.449, 0.883], [-0.093, 0.557, 0.825], [-0.053, 0.61, 0.791], [-0.011, 0.66, 0.751], [0.049, 0.7, 0.712], [0.156, 0.716, 0.681], [0.164, 0.769, 0.617], [0.146, 0.841, 0.521], [0.136, 0.879, 0.458], [0.157, 0.91, 0.384], [0.163, 0.963, 0.212]]],
  ['precentralLow', 0.54, 0.115, [[-0.656, 0.111, 0.747], [-0.633, 0.233, 0.739], [-0.643, 0.314, 0.699], [-0.656, 0.373, 0.656], [-0.594, 0.461, 0.66], [-0.592, 0.514, 0.621]]],
  ['precentralUp', 0.54, 0.115, [[-0.45, 0.689, 0.568], [-0.438, 0.748, 0.499], [-0.416, 0.795, 0.442], [-0.375, 0.846, 0.379], [-0.319, 0.888, 0.33], [-0.295, 0.939, 0.176]]],
  ['frontSup', 0.52, 0.115, [[-0.932, 0.295, 0.211], [-0.88, 0.4, 0.257], [-0.848, 0.438, 0.298], [-0.801, 0.498, 0.332], [-0.751, 0.561, 0.347], [-0.695, 0.61, 0.38], [-0.635, 0.698, 0.332], [-0.584, 0.739, 0.335], [-0.514, 0.769, 0.379], [-0.46, 0.826, 0.327], [-0.366, 0.854, 0.369]], true],
  ['frontInf', 0.52, 0.115, [[-0.887, 0.101, 0.451], [-0.856, 0.162, 0.491], [-0.803, 0.256, 0.537], [-0.784, 0.31, 0.538], [-0.737, 0.375, 0.562], [-0.692, 0.442, 0.571], [-0.642, 0.479, 0.598], [-0.6, 0.463, 0.652]], true],
  ['frontMiddle', 0.38, 0.1, [[-0.956, 0.053, 0.289], [-0.936, 0.184, 0.301], [-0.918, 0.241, 0.315], [-0.882, 0.317, 0.348], [-0.849, 0.383, 0.363]]],
  ['intraparietal', 0.55, 0.12, [[0.168, 0.701, 0.693], [0.294, 0.666, 0.686], [0.363, 0.664, 0.654], [0.424, 0.688, 0.588], [0.482, 0.698, 0.53], [0.572, 0.708, 0.415], [0.612, 0.664, 0.431], [0.695, 0.531, 0.485], [0.752, 0.452, 0.48]]],
  ['temporalSup', 0.62, 0.125, [[-0.389, -0.351, 0.852], [-0.299, -0.292, 0.908], [-0.204, -0.252, 0.946], [-0.107, -0.218, 0.97], [-0.008, -0.18, 0.984], [0.085, -0.134, 0.987], [0.148, -0.063, 0.987], [0.214, 0, 0.977], [0.298, 0.06, 0.953], [0.364, 0.112, 0.925], [0.422, 0.185, 0.888], [0.477, 0.265, 0.838], [0.58, 0.276, 0.767], [0.563, 0.427, 0.708]]],
  ['temporalInf', 0.42, 0.105, [[-0.376, -0.537, 0.755], [-0.302, -0.498, 0.813], [-0.136, -0.432, 0.892], [-0.062, -0.413, 0.909], [0.012, -0.392, 0.92], [0.078, -0.385, 0.92], [0.242, -0.439, 0.865], [0.357, -0.171, 0.918], [0.51, -0.22, 0.831], [0.557, -0.189, 0.809], [0.597, -0.145, 0.789]]],
  ['ocTempLat', 0.38, 0.1, [[0.238, -0.432, 0.87], [0.294, -0.38, 0.877], [0.377, -0.341, 0.861], [0.44, -0.302, 0.846], [0.506, -0.248, 0.826], [0.568, -0.214, 0.795], [0.639, -0.195, 0.744]]],
  ['occipitalAnt', 0.4, 0.1, [[0.619, 0.058, 0.783], [0.654, 0.007, 0.756], [0.695, -0.033, 0.719], [0.667, -0.175, 0.724]]],
  ['ocLunate', 0.4, 0.1, [[0.803, 0.099, 0.588], [0.846, 0.05, 0.531], [0.886, -0.007, 0.464], [0.926, 0.008, 0.377]]],
  ['ocSup', 0.4, 0.1, [[0.769, 0.382, 0.513], [0.808, 0.308, 0.503], [0.85, 0.233, 0.472], [0.894, 0.204, 0.399]]],
  ['jensen', 0.38, 0.1, [[0.354, 0.492, 0.796], [0.38, 0.449, 0.808], [0.379, 0.405, 0.832], [0.404, 0.356, 0.842]]],
  ['antVertical', 0.42, 0.1, [[-0.843, 0.175, 0.508], [-0.833, 0.084, 0.546], [-0.826, 0.068, 0.56], [-0.82, 0.054, 0.569], [-0.813, 0.038, 0.581], [-0.742, -0.073, 0.666], [-0.627, -0.115, 0.771]], true],
  ['antHorizont', 0.42, 0.1, [[-0.917, -0.008, 0.4], [-0.898, -0.021, 0.44], [-0.887, -0.042, 0.46], [-0.876, -0.054, 0.479], [-0.866, -0.074, 0.495], [-0.774, -0.118, 0.622], [-0.644, -0.133, 0.753]], true],
  ['orbitalH', 0.32, 0.095, [[-0.915, -0.265, 0.303], [-0.928, -0.203, 0.314], [-0.918, -0.184, 0.351], [-0.902, -0.165, 0.399]]],
  ['orbitalMed', 0.32, 0.095, [[-0.95, -0.226, 0.218], [-0.904, -0.306, 0.298], [-0.837, -0.369, 0.405]]],
  ['orbitalLat', 0.32, 0.095, [[-0.903, -0.154, 0.4], [-0.838, -0.229, 0.496], [-0.78, -0.304, 0.547]]],
  ['olfactory', 0.3, 0.09, [[-0.975, -0.198, 0.102], [-0.931, -0.329, 0.159], [-0.917, -0.341, 0.207], [-0.891, -0.372, 0.259], [-0.863, -0.407, 0.3], [-0.831, -0.455, 0.32]]],
];
const LATERAL_UP = [2.35, 0.62];   // where the lateral sulcus's back end turns up (shape)

// the point of the smooth surface in the unit direction d, and the point seen from C0 through p
const onSmooth = (d0, d1, d2) => { const R = baseRadiusOf(d0, d1, d2); return [C0[0] + d0 * R, C0[1] + d1 * R, C0[2] + d2 * R]; };
const toSmooth = p => { const x = p[0] - C0[0], y = p[1] - C0[1], z = p[2] - C0[2], l = Math.hypot(x, y, z); return onSmooth(x / l, y / l, z / l); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dist = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); };   // not Math.hypot: it is several times slower, and this runs millions of times
// the outward normal of the smooth surface at the point p (from two differences of its radius)
function smoothNormal(p) {
  const d = unit(sub(p, C0)), u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(d, u), e = 0.02;
  const at = (w, s) => { const q = unit([d[0] + w[0] * s, d[1] + w[1] * s, d[2] + w[2] * s]); return onSmooth(...q); };
  const n = unit(cross(sub(at(u, e), at(u, -e)), sub(at(v, e), at(v, -e))));
  return n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
}
// is a point of the smooth surface's z (mirrored below the midline)
const surfaceZ = (x, y) => {
  let lo = 0, hi = 10;
  for (let i = 0; i < 28; i++) { const z = (lo + hi) / 2; if (insideSmooth(x, y, z)) lo = z; else hi = z; }
  return lo;
};

// A course through control points on the smooth surface: a Catmull-Rom through them, taken at about 0.12 unit steps, winding a little
// sideways (a noise of the position, none at the ends) and put back on the surface.
function course(control, noise, wiggle) {
  let len = 0; for (let i = 1; i < control.length; i++) len += dist(control[i], control[i - 1]);
  const raw = smoothPoints(control, Math.max(4, Math.round(len / 0.12))).map(v => toSmooth([v.x, v.y, v.z]));
  return raw.map((p, i) => {
    const t = i / (raw.length - 1), fade = Math.min(1, Math.min(t, 1 - t) * 5);
    const side = unit(cross(smoothNormal(p), sub(raw[Math.min(raw.length - 1, i + 1)], raw[Math.max(0, i - 1)])));
    const w = wiggle * fade * (noise(p[0] * 1.35 + 9, p[1] * 1.35, p[2] * 1.35) + 0.5 * noise(p[0] * 2.9, p[1] * 2.9 + 4, p[2] * 2.9));
    return toSmooth([p[0] + side[0] * w, p[1] + side[1] * w, p[2] + side[2] * w]);
  });
}

// Segments of courses in a grid of cubes, so that a point meets only the segments near it. A segment reaches `reach` round itself.
function segmentGrid(reach) {
  const size = 0.6, cells = new Map(), key = (i, j, k) => (i + 64) * 16384 + (j + 64) * 128 + k + 64;
  return {
    add(seg) {
      const lo = [0, 1, 2].map(c => Math.floor((Math.min(seg.a[c], seg.b[c]) - reach) / size)), hi = [0, 1, 2].map(c => Math.floor((Math.max(seg.a[c], seg.b[c]) + reach) / size));
      for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
        const id = key(i, j, k); let c = cells.get(id); if (!c) cells.set(id, c = []); c.push(seg);
      }
    },
    near(x, y, z) { return cells.get(key(Math.floor(x / size), Math.floor(y / size), Math.floor(z / size))); },
  };
}
// the distance from (x, y, z) to the segment and where along it (0 to 1) the nearest point lies
function toSegment(s, x, y, z) {
  const { a, d, l2 } = s, t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l2));
  const u = x - a[0] - t * d[0], v = y - a[1] - t * d[1], w = z - a[2] - t * d[2];
  return [Math.sqrt(u * u + v * v + w * w), t];
}

// The sulci as courses: { pts, depth, width, joinStart, joinEnd }, the same for both details (brainGeometry widens them for the low one
// and leaves out its short side branches). `mainOnly` gives the measured ones alone.
// The secondary and tertiary sulci are SHAPE, not measured: everybody's differ. They grow from the middle of the widest patch left without
// a sulcus, both ways, along the direction of the nearest main sulci turned a little by noise (so the gyri run with the main ones and wind), and
// stop near another sulcus or join it; then short side branches. This keeps the gyri about 0.8 to 1 unit wide, and no patch wider than about 1.1
// units without a sulcus.
function sulcalCourses(noise, mainOnly = false) {
  const main = [];
  const lateral = [...LATERAL, LATERAL_UP].map(([x, y]) => [x, y, surfaceZ(x, y)]);
  main.push({ name: 'lateral', depth: 0.7, width: 0.15, pts: course(lateral.map(toSmooth), noise, 0.07) });
  for (const [name, depth, width, dirs, joinEnd] of MAIN_SULCI) main.push({ name, depth, width, joinEnd, pts: course(dirs.map(d => onSmooth(...unit(d))), noise, name === 'central' ? 0.11 : 0.1) });
  if (mainOnly) return main;

  const rand = mulberry32(644);
  const all = main.slice(), grid = segmentGrid(0.62);
  const addSegments = c => { for (let i = 0; i + 1 < c.pts.length; i++) { const a = c.pts[i], b = c.pts[i + 1], d = sub(b, a); grid.add({ a, b, d, l2: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, c }); } };
  main.forEach(addSegments);
  // the nearest course other than `skip` within reach: [distance, the point on it, the course]
  const nearest = (p, skip) => {
    let best = 9, at = null, c = null;
    for (const s of grid.near(...p) || []) {
      if (s.c === skip) continue;
      const [d, t] = toSegment(s, ...p);
      if (d < best) { best = d; at = [s.a[0] + t * s.d[0], s.a[1] + t * s.d[1], s.a[2] + t * s.d[2]]; c = s.c; }
    }
    return [best, at, c];
  };
  // the way the main sulci run near p, in line with `like`, in the surface and turned a little by noise
  const along = main.flatMap(c => c.pts.slice(1).map((b, i) => ({ p: c.pts[i], t: unit(sub(b, c.pts[i])) })));
  const heading = (p, like) => {
    const sum = [0, 0, 0];
    for (const s of along) {
      const d = dist(p, s.p); if (d > 3) continue;
      const w = 1 / (d * d + 0.15) ** 2, sign = s.t[0] * like[0] + s.t[1] * like[1] + s.t[2] * like[2] < 0 ? -w : w;
      for (let k = 0; k < 3; k++) sum[k] += sign * s.t[k];
    }
    const n = smoothNormal(p), flat = v => { const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return unit([v[0] - d * n[0], v[1] - d * n[1], v[2] - d * n[2]]); };
    const main3 = flat(Math.hypot(...sum) > 1e-6 ? sum : like), previous = flat(like);
    const h = flat([main3[0] * 0.4 + previous[0] * 0.6, main3[1] * 0.4 + previous[1] * 0.6, main3[2] * 0.4 + previous[2] * 0.6]);
    const turn = 0.85 * noise(p[0] * 1.1, p[1] * 1.1, p[2] * 1.1 + 5) + 0.45 * noise(p[0] * 2.4 + 3, p[1] * 2.4, p[2] * 2.4), side = cross(n, h);
    return flat([h[0] * Math.cos(turn) + side[0] * Math.sin(turn), h[1] * Math.cos(turn) + side[1] * Math.sin(turn), h[2] * Math.cos(turn) + side[2] * Math.sin(turn)]);
  };
  // grow from p in direction dir until another sulcus is near: the points, and whether the end joined one
  const STEP = 0.13, APART = 0.5;
  const grow = (p, dir, length, self, apart) => {
    const pts = []; let at = p, t = dir, len = 0;
    while (len < length) {
      t = heading(at, t);
      const q = toSmooth([at[0] + STEP * t[0], at[1] + STEP * t[1], at[2] + STEP * t[2]]);
      if (q[2] < 0.08) return [pts, false];   // the medial face
      const [d, on] = nearest(q, self);
      if (d < apart) {
        if (rand() < 0.65) { pts.push(toSmooth([(q[0] + on[0]) / 2, (q[1] + on[1]) / 2, (q[2] + on[2]) / 2]), on); return [pts, true]; }
        return [pts, false];
      }
      if (pts.length > 6 && pts.slice(0, -6).some(o => dist(o, q) < 0.5)) return [pts, false];
      t = unit(sub(q, at)); pts.push(q); at = q; len += STEP;
    }
    return [pts, false];
  };
  // candidate seeds all over the outer side, and how far each is from any sulcus
  const N = 5000, seeds = [], room = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const z = 0.03 + 0.97 * (i + 0.5) / N, r = Math.sqrt(1 - z * z), a = i * 2.399963229728653;
    seeds.push(onSmooth(r * Math.cos(a), r * Math.sin(a), z));
  }
  const mainPts = main.flatMap(c => c.pts);
  seeds.forEach((s, i) => { let m = 9; for (const p of mainPts) { const d = dist(s, p); if (d < m) m = d; } room[i] = m; });
  // two rounds: first longer courses, then short ones into the patches still left (where a long one had no room to grow)
  for (const [least, wide, apart] of [[5, 0.48, APART], [3, 0.52, 0.38]]) for (const left = Float32Array.from(room);;) {
    let best = -1, far = wide;
    for (let i = 0; i < N; i++) if (left[i] >= 0 && room[i] > far) { far = room[i]; best = i; }
    if (best < 0) break;
    left[best] = -1;
    const p = seeds[best], c = { name: 'secondary', depth: 0.33 + 0.12 * rand(), width: 0.098, pts: null };
    const first = heading(p, unit(cross(smoothNormal(p), [0.3, 0.2, 0.93])));
    const length = 1.6 + 2.4 * rand();
    const [fore, joinEnd] = grow(p, first, length * (0.3 + 0.4 * rand()), c, apart);
    const [aft, joinStart] = grow(p, [-first[0], -first[1], -first[2]], length * 0.6, c, apart);
    c.pts = [...aft.reverse(), p, ...fore]; c.joinStart = joinStart; c.joinEnd = joinEnd;
    if (c.pts.length < least) continue;   // a seed beside it may still grow a longer one
    all.push(c); addSegments(c);
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      for (const q of c.pts) {
        const x = s[0] - q[0], r = room[i];
        if (x < r && -x < r) { const d = dist(s, q); if (d < r) room[i] = d; }
      }
    }
  }
  // short side branches, at a slant off the longer sulci, where there is room for them
  for (const c of all.slice()) {
    for (let i = 4 + Math.floor(rand() * 6); i < c.pts.length - 4; i += 9 + Math.floor(rand() * 8)) {
      const p = c.pts[i], n = smoothNormal(p), t = unit(sub(c.pts[i + 1], c.pts[i - 1])), side = cross(n, t), turn = (rand() < 0.5 ? 1 : -1) * (0.9 + 0.5 * rand());
      let dir = unit([t[0] * Math.cos(turn) + side[0] * Math.sin(turn), t[1] * Math.cos(turn) + side[1] * Math.sin(turn), t[2] * Math.cos(turn) + side[2] * Math.sin(turn)]);
      const spur = { name: 'branch', depth: c.depth * (0.6 + 0.2 * rand()), width: 0.09, joinStart: true, pts: [p] };
      let at = p;
      for (let k = 0, len = 0.35 + 0.45 * rand(); k * STEP < len; k++) {
        const bend = 0.5 * noise(at[0] * 2 + 1, at[1] * 2, at[2] * 2), m = smoothNormal(at), s = cross(m, dir);
        const q = toSmooth([at[0] + STEP * (dir[0] + bend * s[0]), at[1] + STEP * (dir[1] + bend * s[1]), at[2] + STEP * (dir[2] + bend * s[2])]);
        if (q[2] < 0.08 || (k > 1 && nearest(q, c)[0] < 0.36)) break;
        dir = unit(sub(q, at)); spur.pts.push(q); at = q;
      }
      if (spur.pts.length > 3) { all.push(spur); addSegments(spur); }
    }
  }
  return all;
}

// the sulci's courses on the smooth surface, [{ name, depth, width, pts }] (for the tests): the measured main ones, and all of them
export const mainSulci = () => sulcalCourses(makeNoise3(11), true);
export const allSulci = () => sulcalCourses(makeNoise3(11));

// The depth of the grooves at a point p of the smooth surface: a narrow, steep groove with a rounded shoulder (the gyrus rolls over into it),
// fading toward a course's free ends. Returns [depth, how much of it is the groove's floor, 0 to 1 (for the colour)].
function sulcalDepth(courses) {
  const grid = segmentGrid(0.52);
  for (const c of courses) {
    const at = [0]; for (let i = 1; i < c.pts.length; i++) at.push(at[i - 1] + dist(c.pts[i], c.pts[i - 1]));
    const len = at[at.length - 1];
    for (let i = 0; i + 1 < c.pts.length; i++) {
      const a = c.pts[i], b = c.pts[i + 1], d = sub(b, a);
      grid.add({ a, b, d, l2: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, s0: at[i], s1: at[i + 1], len, c });
    }
  }
  return p => {
    let depth = 0, floor = 0, near = 9, on = null;
    for (const s of grid.near(p[0], p[1], p[2]) || []) {
      const [d, t] = toSegment(s, p[0], p[1], p[2]);
      if (d < near) { near = d; on = [s.a[0] + t * s.d[0], s.a[1] + t * s.d[1], s.a[2] + t * s.d[2]]; }
      if (d > 0.52) continue;
      const along = s.s0 + t * (s.s1 - s.s0), from = s.c.joinStart ? 9 : along, to = s.c.joinEnd ? 9 : s.len - along;
      const taper = smooth01(Math.min(from, to) / 0.4 + 0.4), deep = s.c.depth * (0.25 + 0.75 * taper);
      const core = Math.exp(-((d / (s.c.width * (0.7 + 0.3 * taper))) ** 2)), lip = Math.max(0, 1 - d / 0.52) ** 1.7;
      const h = deep * (0.7 * core + 0.3 * lip);
      if (h > depth) depth = h;
      if (core * taper > floor) floor = core * taper;
    }
    return [depth, floor, near, on];
  };
}

// The dark floor of a main sulcus (the lateral and central ones are parts of their own): a narrow strip along the bottom of its groove, just above
// the mesh's floor there, so it is seen only as the groove's dark bottom (no line above the surface).
function floorStrip(pts, halfWidth, lift, radiusAt) {
  const n = pts.length, position = new Float32Array(n * 3 * 3), normal = new Float32Array(n * 3 * 3), index = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], d = unit(sub(p, C0)), r = radiusAt(...d) + lift, out = smoothNormal(p);
    const t = sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]), side = unit(cross(out, t));
    const w = halfWidth * smooth01(Math.min(i, n - 1 - i) / 4 + 0.25);
    for (let j = 0; j < 3; j++) {
      const k = (i * 3 + j) * 3;
      // an edge is never above the surface beside it (where the surface turns away, at the temporal pole, a flat strip would stick out)
      const e = unit(sub([p[0] + side[0] * (j - 1) * w, p[1] + side[1] * (j - 1) * w, p[2] + side[2] * (j - 1) * w], C0));
      const re = j === 1 ? r - 0.03 : Math.min(r, radiusAt(...e) + 0.01);
      for (let c = 0; c < 3; c++) { position[k + c] = C0[c] + e[c] * re; normal[k + c] = out[c]; }
    }
    if (i + 1 < n) for (let j = 0; j < 2; j++) { const a = i * 3 + j; index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  }
  return { position, normal, index: new Uint16Array(index) };
}

// positions moved and scaled, axis by axis, so that their box is `box` ([min, max])
function fitBox(a, [min, max]) {
  for (let k = 0; k < 3; k++) {
    let lo = Infinity, hi = -Infinity;
    for (let i = k; i < a.length; i += 3) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); }
    for (let i = k; i < a.length; i += 3) a[i] = min[k] + (a[i] - lo) * (max[k] - min[k]) / (hi - lo);
  }
}

// each value of the arrays [array, itemSize] averaged with its mesh neighbours' (its own counted twice), `times` over
function smoothOverMesh(index, n, arrays, times) {
  for (const [a, size] of arrays) for (let k = 0; k < times; k++) {
    const sum = Float32Array.from(a, v => 2 * v), count = new Float32Array(n).fill(2);
    for (let f = 0; f < index.length; f += 3) for (let e = 0; e < 3; e++) {
      const u = index[f + e], v = index[f + (e + 1) % 3];
      for (let c = 0; c < size; c++) { sum[u * size + c] += a[v * size + c]; sum[v * size + c] += a[u * size + c]; }
      count[u]++; count[v]++;
    }
    for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) a[i * size + c] = sum[i * size + c] / count[i];
    if (size === 3) for (let i = 0; i < n; i++) { const l = Math.hypot(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]) || 1; a[i * 3] /= l; a[i * 3 + 1] /= l; a[i * 3 + 2] /= l; }
  }
}

// All parts as plain data. Nothing is kept between calls.
export function brainGeometry({ detail = 'high' } = {}) {
  const D = DETAIL[detail];
  if (!D) throw new Error('brainGeometry: detail must be high or low');
  const noise = makeNoise3(11);
  const baseRadius = baseRadiusOf;

  // ---- cortex ----
  const g = D.rings ? lowCortexMesh(D.rings) : cortexSphere(D.cortex);
  const P = g.attributes.position, n = P.count;
  const colorShade = new Float32Array(n);   // the fold value for cortexTone
  const all = sulcalCourses(noise), wide = D.groove;
  const courses = wide ? all.filter(c => c.name !== 'branch').map(c => ({ ...c, depth: c.depth * wide.depth, width: Math.max(wide.width, c.width * wide.scale) })) : all;
  const grooveAt = sulcalDepth(courses);
  const index = g.index.array, outer = D.rings ? index.subarray(0, g.userData.outer) : index;   // the faces the normals and colours are evened over
  // the folded surface's radius from C0 in a unit direction: the smooth one less the grooves of the sulci (and a faint unevenness of the crowns)
  const folded = (dx, dy, dz) => {
    const R = baseRadius(dx, dy, dz);
    const x = C0[0] + dx * R, y = C0[1] + dy * R, z = C0[2] + dz * R;
    const xo = x / SX, yo = y / SY, zn = z / K;   // the old frame (the notch and the noise are written in it)
    let [depth, floor] = grooveAt([x, y, z]);
    depth *= 0.5 + 0.5 * smooth01(z / 0.7);   // shallower where they cross the margin onto the flat medial face
    // the crowns lie a little inside the smooth surface (so that the built cortex keeps its box, kit/body.js BRAIN_UNITS), and no two gyri are
    // quite alike in height: a faint, broad unevenness (shape)
    const uneven = 0.07 + 0.06 * Math.pow(noise.ridged(xo * 1.1 + 3, yo * 1.1, zn * 1.1, 2), 2.5);
    // the parieto-occipital notch (6-0d): deepest where the border crosses the top margin (zn 0), gone by about zn 1; the medial face is a flat cut, so only the notch shows
    // the built brain is widest low on the temporal lobe (kit/body.js SIDE_AT, the skull's covering blends there): the gyri above that level lie a little deeper (shape)
    depth += 0.06 * smooth01((y + 2.2) / 0.35) * smooth01((0.2 - y) / 0.9) * smooth01((z - 3.8) / 0.9);
    depth += uneven + 0.35 * Math.exp(-((zn / 0.6) ** 2)) * Math.exp(-((distToPoly(xo, yo, OCCIP_0) / 0.14) ** 2));
    depth *= 1 - Math.exp(-(((x - 0.42) ** 2 + (y + 2.26) ** 2) / 0.09)) * smooth01(z - 4);
    depth += 0.03 * smooth01(x - 5) * (1 - smooth01(z / 1.2));   // the occipital pole's rim on the midline lies a little in (the skull's fit)
    return { r: R - depth, depth, floor, xo, yo, zn };
  };
  // a vertex close to a sulcus's line is drawn onto it, so that the groove's floor is a clean line of vertices and not a row of teeth
  const snapped = (dx, dy, dz) => {
    if (!D.snap || !(dz > 0)) return null;
    const R = baseRadius(dx, dy, dz), p = [C0[0] + dx * R, C0[1] + dy * R, C0[2] + dz * R], [, , near, on] = grooveAt(p);
    const [a, b] = D.snap;
    if (!(near < b && p[2] > 0.15)) return null;
    const to = near <= a ? 0 : (near - a) * b / (b - a), k = near > 1e-9 ? 1 - to / near : 0;
    return unit([p[0] + (on[0] - p[0]) * k - C0[0], p[1] + (on[1] - p[1]) * k - C0[1], p[2] + (on[2] - p[2]) * k - C0[2]]);
  };
  // the low mesh: not where it would bring a vertex onto a neighbour (at a sulcus's end or where two meet, where many would land on one point)
  if (D.rings) {
    const next = Array.from({ length: n }, () => new Set());
    for (let f = 0; f < index.length; f += 3) for (let k = 0; k < 3; k++) { next[index[f + k]].add(index[f + (k + 1) % 3]); next[index[f + (k + 1) % 3]].add(index[f + k]); }
    const at = Array.from({ length: n }, (_, i) => onSmooth(P.getX(i), P.getY(i), P.getZ(i)));
    for (let i = 0; i < n; i++) {
      const q = snapped(P.getX(i), P.getY(i), P.getZ(i));
      if (!q) continue;
      const p = onSmooth(...q);
      if ([...next[i]].every(j => dist(at[j], p) > D.apart)) { P.setXYZ(i, ...q); at[i] = p; }
    }
  }
  for (let i = 0; i < n; i++) {
    let dx = P.getX(i), dy = P.getY(i), dz = P.getZ(i);
    // the high mesh has more of its vertices on the outer side, where the sulci are, than on the flat medial face
    if (D.lean) { dz += D.lean; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; }
    const q = D.rings ? null : snapped(dx, dy, dz);
    if (q) [dx, dy, dz] = q;
    const { r, depth, floor, xo, yo, zn } = folded(dx, dy, dz);
    let x = C0[0] + dx * r, y = C0[1] + dy * r, z = C0[2] + dz * r;
    // the flat medial face: the half of the sphere behind the midline is laid out as a disc on z = 0 inside the section there (its rim
    // is the surface's own edge), so that the face never hangs outside the section where the surface above or below it bulges out
    const across = Math.hypot(dx, dy);
    if (z < 0.02) {
      z = 0;
      if (dz < 0 && across > 1e-9) { const rim = folded(dx / across, dy / across, 0).r * across; x = C0[0] + dx / across * rim; y = C0[1] + dy / across * rim; }
      else if (dz < 0) { x = C0[0]; y = C0[1]; }
      else {   // flattening a vertex just above the midline must not leave it outside the section there
        const ex = x - C0[0], ey = y - C0[1], l = Math.hypot(ex, ey), Rm = baseRadius(ex / l, ey / l, 0);
        if (l > Rm) { x = C0[0] + ex / l * Rm; y = C0[1] + ey / l * Rm; }
      }
    }
    P.setXYZ(i, x, y, z);
    // fold value for the colour: the crowns light, the walls of the sulci darker and their floors dark (no black), with a faint, broad mottle
    const mottle = 0.14 * noise(xo * 0.33 + 7, yo * 0.33 + 2, zn * 0.33 + 4);
    colorShade[i] = Math.max(-1, Math.min(1.6, -0.6 + 1.25 * Math.min(1, depth / 0.3) + 1.1 * floor * floor + mottle));
  }
  if (D.box) fitBox(P.array, D.box);
  if (D.rings) g.setIndex(Array.from(outer));   // the low mesh: the outer side's normals are its own faces', not the big ones of the medial face
  g.computeVertexNormals();
  const N = g.attributes.normal;
  // the normals and the colour are averaged with the neighbours', twice: the walls of a groove are only a few triangles high, and unaveraged they shade in teeth
  smoothOverMesh(outer, n, [[N.array, 3]], 2);
  smoothOverMesh(outer, n, [[colorShade, 1]], 1);
  for (let i = 0; i < n; i++) colorShade[i] = Math.min(1, colorShade[i]);
  // medial face normals point -z
  for (let i = 0; i < n; i++) if (P.getZ(i) === 0) N.setXYZ(i, 0, 0, -1);

  // split the triangles into the four lobes, cutting the triangles that cross a border (step 6-0b)
  const lobes = clipLobes(P, N, colorShade, index);
  g.dispose();

  // ---- the lateral and central sulci's floors (parts of their own) ----
  const radiusAt = (dx, dy, dz) => folded(dx, dy, dz).r;
  // the lateral one starts a little behind the temporal pole's front, where its groove is shallow and the surface turns sharply
  const strip = (name, from = 0) => { const p = courses.find(c => c.name === name).pts; return floorStrip(p.slice(Math.floor(from * p.length), name === 'central' ? p.length - 3 : p.length - 2).filter((_, i) => i % D.strip.every === 0), D.strip.width, D.strip.lift, radiusAt); };
  const lateral = strip('lateral', 0.1), central = strip('central', 0.03);

  // ---- cerebellum (position it at CEREBELLUM_AT) ----
  const cerebellum = cerebellumData(D, noise);

  // ---- brainstem: midbrain, pons and medulla, one piece on the midline (z 0): the left half lies in front of the medial cut ----
  const brainstem = brainstemData(D, noise);

  // ---- hippocampus and entorhinal cortex, in the medial temporal lobe ----
  const hippocampus = hippocampusData(D);
  const entorhinal = entorhinalData(D, noise);

  return { lobes, lateral, central, cerebellum, brainstem, hippocampus, entorhinal };
}

// the middle of the cerebellum, in brain units (step 6s37: its back 1.3 cm in front of the occipital pole, its bottom 1.3 cm below the temporal lobe's lowest point)
export const CEREBELLUM_AT = [3.5, -4.4, 0.0];
