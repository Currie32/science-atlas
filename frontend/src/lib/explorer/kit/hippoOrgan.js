// The whole hippocampal formation as a solid: the outline of the transverse section (hippoSection.js) swept along
// the curved long axis, getting smaller towards the tail, with the digitations of the head and the uncus, the toothed margin
// of the dentate gyrus, the warts of the entorhinal cortex (their shapes and the skin's colours: hippoSkin.js), the white
// fimbria, a flat band that gathers along the medial edge and leaves the tail as the crus of the fornix, and a few vessels.
// 1 unit = 1.2 mm. The organ is cut at one ring (the slice): that ring lies exactly in the plane z = 0 and has the
// same outline as the section picture, so the cut face and the solid match. The long axis runs along z at the cut,
// with the head at -z (anterior) and the tail at +z (posterior), curving up (+y).
import * as THREE from 'three';
import { makeNoise3 } from './noise.js';
import { OUTLINE, OUTLINE_ARC, CENTRE, FIMBRIA } from './hippoSection.js';
import { LENGTH, S_CUT, A_CUT, ARC_B, B_TOTAL, MARGIN_B, digitations, uncus, teeth, warts, skinTone, radiusAt, vesselLines, FISSURE_B } from './hippoSkin.js';

export { S_CUT };
const CRUS = 14;           // length of the crus of the fornix that is drawn, units
const SPACING = 0.17;

// control points of the long axis (head to tail, then the crus), in a rough frame; rescaled and re-oriented below
const AXIS = [[-2.4, -1.6, -20.0], [-1.6, -1.2, -14.5], [-0.8, -0.5, -7.5], [0, 0, 0], [0.0, 0.4, 6.5], [-0.7, 2.2, 11.5], [-2.0, 5.2, 13.5], [-3.4, 8.4, 14.0],
  // the crus of the fornix: up from the tail, then forwards over the thalamus
  [-4.6, 11.4, 13.4], [-5.6, 14.6, 10.6], [-5.4, 17.0, 5.6], [-4.4, 18.0, -0.5]];
const TAIL_INDEX = 7;

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the long axis, with frames that do not twist ----------
function makeSpine() {
  const pts = AXIS.map(p => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  // arc length of the organ (up to the tail control point) to rescale to LENGTH
  const dense = curve.getSpacedPoints(2000), total = curve.getLength();
  let iTail = 0, bd = 1e9;
  for (let i = 0; i < dense.length; i++) { const d = dense[i].distanceTo(pts[TAIL_INDEX]); if (d < bd) { bd = d; iTail = i; } }
  const organLen = total * iTail / (dense.length - 1);
  const k = LENGTH / organLen;
  const scaled = new THREE.CatmullRomCurve3(pts.map(p => p.clone().multiplyScalar(k)), false, 'centripetal');
  const n = Math.round((LENGTH + CRUS) / SPACING);
  const P = scaled.getSpacedPoints(n), T = [];
  // spaced points: the first LENGTH worth are the organ (approximately; recompute the tail by arc length of the scaled curve)
  const sTotal = scaled.getLength(), dense2 = scaled.getSpacedPoints(4000);
  let iT2 = 0, bd2 = 1e9;
  for (let i = 0; i < dense2.length; i++) { const d = dense2[i].distanceTo(pts[TAIL_INDEX].clone().multiplyScalar(k)); if (d < bd2) { bd2 = d; iT2 = i; } }
  const organU = iT2 / (dense2.length - 1);       // fraction of the total curve where the tail ends
  const organRings = Math.round(organU * n);
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)];
    T.push(b.clone().sub(a).normalize());
  }
  // frames by parallel transport, started at the cut
  const iCut = Math.round(S_CUT * organRings);
  const E1 = new Array(n + 1), E2 = new Array(n + 1);
  const up = new THREE.Vector3(0, 1, 0);
  const e2c = up.clone().addScaledVector(T[iCut], -up.dot(T[iCut])).normalize();
  E2[iCut] = e2c; E1[iCut] = new THREE.Vector3().crossVectors(e2c, T[iCut]).normalize();   // e2 x t = e1 (x to the right when t is +z)
  const step = (i, j) => {
    // rotate frame i onto tangent j with the minimal rotation
    const q = new THREE.Quaternion().setFromUnitVectors(T[i], T[j]);
    E1[j] = E1[i].clone().applyQuaternion(q).normalize(); E2[j] = E2[i].clone().applyQuaternion(q).normalize();
  };
  for (let i = iCut; i < n; i++) step(i, i + 1);
  for (let i = iCut; i > 0; i--) step(i, i - 1);
  void sTotal;
  // rigid motion: the cut ring to the plane z = 0 at the centre of the section, tangent to +z, e2 to +y, e1 to +x
  const basis = new THREE.Matrix4().makeBasis(E1[iCut], E2[iCut], T[iCut]);   // local -> world; we want the inverse
  const inv = basis.clone().invert();
  const toWorld = new THREE.Matrix4().makeTranslation(CENTRE[0], CENTRE[1], 0).multiply(inv).multiply(new THREE.Matrix4().makeTranslation(-P[iCut].x, -P[iCut].y, -P[iCut].z));
  const rot = new THREE.Matrix3().setFromMatrix4(inv);
  const Pw = P.map(p => p.clone().applyMatrix4(toWorld));
  const Tw = T.map(v => v.clone().applyMatrix3(rot));
  const E1w = E1.map(v => v.clone().applyMatrix3(rot)), E2w = E2.map(v => v.clone().applyMatrix3(rot));
  return { n, organRings, iCut, P: Pw, T: Tw, E1: E1w, E2: E2w };
}

// The outline as the solid takes it away from the cut: its outer, lower corner and the groove beside the gyrus rounded off (they
// would run along the whole organ as ruled lines), and towards both ends a plain rounded shape in place of the folded one (the
// sulcus closes there: a fold scaled down to a point would be a pinched crease). The points keep their order round it.
const SOFT_OUTLINE = (() => {
  let p = OUTLINE.map(q => [...q]);
  for (let pass = 0; pass < 24; pass++) p = p.map((q, i) => { const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; });
  return p;
})();
const ROUND_END = ARC_B.map(b => { const t = (205 / 180) * Math.PI - (b / B_TOTAL) * Math.PI * 2; return [0.4 + 5.6 * Math.cos(t), -1.5 + 5.3 * Math.sin(t)]; });
function outlinePoint(i, b, s, away) {
  // towards the front the corners round off before the fold closes
  const side = away * Math.max(smoothstep(8, 4, b), smoothstep(B_TOTAL - 5, B_TOTAL - 2, b), smoothstep(0.36, 0.14, s));
  const end = Math.max(smoothstep(0.3, 0.06, s), smoothstep(0.84, 0.95, s));
  return [0, 1].map(q => { const v = OUTLINE[i][q] + (SOFT_OUTLINE[i][q] - OUTLINE[i][q]) * side; return v + (ROUND_END[i][q] - v) * end; });
}

// 2D geometry of the outline: arc-length position, outward normals, and which arc each vertex is on
function outlineInfo() {
  const n = OUTLINE.length, nx = [], ny = [], arc = [], len = [0];
  for (let i = 0; i < n; i++) {
    const a = OUTLINE[(i - 1 + n) % n], b = OUTLINE[(i + 1) % n];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    // (ty, -tx) is to the right of the way round; turned about below so that it points outwards
    nx.push(ty / l); ny.push(-tx / l);
    arc.push(OUTLINE_ARC[i]);   // ventricle side, the dentate gyrus and sulcus, the pial side of the subiculum or of the entorhinal cortex
    if (i) len.push(len[i - 1] + Math.hypot(OUTLINE[i][0] - OUTLINE[i - 1][0], OUTLINE[i][1] - OUTLINE[i - 1][1]));
  }
  // make the normals point outward (they pointed in until step hr-4, so every swelling was a dent)
  let area = 0;
  for (let i = 0; i < n; i++) { const [x0, y0] = OUTLINE[i], [x1, y1] = OUTLINE[(i + 1) % n]; area += x0 * y1 - x1 * y0; }
  if (area < 0) for (let i = 0; i < n; i++) { nx[i] = -nx[i]; ny[i] = -ny[i]; }
  // how far each point is from any other stretch of the outline (not its neighbours): small only in the mouth of the sulcus, where
  // the two walls face each other and must not be pushed through one another
  const gap = OUTLINE.map(([x, y], i) => {
    let best = 1e9;
    for (let j = 0; j < n; j++) if (Math.min(Math.abs(i - j), n - Math.abs(i - j)) > 8) best = Math.min(best, Math.hypot(OUTLINE[j][0] - x, OUTLINE[j][1] - y));
    return best;
  });
  return { n, nx, ny, arc, len, gap };
}


// every `step`-th index of first..last, both ends kept (the coarser meshes of the brain and body levels)
const thinned = (first, last, step) => { const n = Math.max(1, Math.round((last - first) / step)); return Array.from({ length: n + 1 }, (_, i) => first + Math.round((last - first) * i / n)); };

// Build the solid. Returns meshes grouped for the place: anterior (kept when cut) and posterior (removed by the cut).
// `detail` ({ ringStep, pointStep }, step 6s40) is for the levels above the hippocampus: then no meshes are made, and `surface` is one closed
// plain-data surface ({ position, color, index }) of every ringStep-th ring and pointStep-th outline point of the same solid. Without it nothing changes.
export function buildOrgan(mat, matFim, detail = null) {
  const noise = makeNoise3(23);
  const sp = makeSpine(), oi = outlineInfo();
  const nPts = oi.n, nRings = sp.organRings + 1;
  const cx = CENTRE[0], cy = CENTRE[1];
  const pos = new Float32Array(nRings * nPts * 3), col = new Float32Array(nRings * nPts * 3), nrm = new Float32Array(nRings * nPts * 3);
  const idx = (r, i) => r * nPts + i;
  for (let r = 0; r < nRings; r++) {
    const s = r / sp.organRings, a = s * LENGTH;
    const P = sp.P[r], E1 = sp.E1[r], E2 = sp.E2[r], T = sp.T[r];
    // nothing is added near the cut, so that the solid's edge is the section's outline there
    const away = smoothstep(0, 1.3, Math.abs(a - A_CUT));
    for (let i = 0; i < nPts; i++) {
      const arc = oi.arc[i], b = ARC_B[i];
      const [px, py] = outlinePoint(i, b, s, away), ox = px - cx, oy = py - cy;
      const dig = digitations(a, b), tooth = teeth(a, b);
      // the front end: the toes reach further forwards than the sulci between them
      const f = radiusAt(s - 0.012 * dig.groove * smoothstep(0.2, 0.0, s));
      let disp = dig.d * (arc === 'alveus' ? 1 : 0.3);
      disp += tooth.d * (arc === 'alveus' || arc === 'dg' ? 1 : 0);   // (the toothed margin)
      disp += warts(a, b).d;
      // the groove beside the gyrus on the outer side, not a ruled one: it fills and empties along the organ
      disp += (0.14 + 0.3 * noise(a * 0.28, 8, 2)) * Math.exp(-(((b - 3.3) / 1.1) ** 2));
      // gentle unevenness: the white sheet smoothest, the gyrus's pial side the most
      // (none of it at the join round the outline, where the two kinds would not meet: a hairline ran along the front of the head)
      disp += smoothstep(0, 1.6, Math.min(b, B_TOTAL - b)) * (arc === 'alveus' ? 0.05 * noise.fbm(i * 0.08, r * 0.1, 3, 2) : arc === 'ph' || arc === 'sub' ? 0.13 * noise.fbm(i * 0.06, r * 0.05, 9, 3) : 0.03 * noise.fbm(i * 0.1, r * 0.08, 6, 2));
      // (none of it runs into the two tips, where the columns meet: it would leave a star of creases)
      disp *= f > 0 ? Math.min(1, f) * away * smoothstep(0.1, 0.5, oi.gap[i]) * smoothstep(0.6, 3.6, Math.min(a, LENGTH - a)) : 0;
      const hook = uncus(a, b);
      const lx = ox * f + oi.nx[i] * disp + hook.out * f, ly = oy * f + oi.ny[i] * disp, back = hook.back * f;
      const k = idx(r, i) * 3;
      pos[k] = P.x + E1.x * lx + E2.x * ly + T.x * back; pos[k + 1] = P.y + E1.y * lx + E2.y * ly + T.y * back; pos[k + 2] = P.z + E1.z * lx + E2.z * ly + T.z * back;
      // the base colour (the levels above use it; the level itself draws the painted skin); deep in the mouth of the sulcus less light arrives
      const c = skinTone(a, b), v = 0.84 + 0.16 * smoothstep(0.1, 0.9, oi.gap[i]);
      col[k] = c[0] * v; col[k + 1] = c[1] * v; col[k + 2] = c[2] * v;
    }
  }
  // normals from the full grid (so the seams between meshes do not show)
  const tri = (a, b, c) => [a, b, c];
  const faces = [];
  for (let r = 0; r < nRings - 1; r++) for (let i = 0; i < nPts; i++) {
    const i2 = (i + 1) % nPts, a = idx(r, i), b = idx(r, i2), c = idx(r + 1, i), d = idx(r + 1, i2);
    faces.push(tri(a, b, c), tri(b, d, c));
  }
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  full.setIndex(faces.flat());
  full.computeVertexNormals();
  nrm.set(full.attributes.normal.array);
  // orientation check: the normals must point out of the solid (away from the axis)
  let flipped = false;
  { const r = Math.floor(nRings * 0.45), i = 20, k = idx(r, i) * 3, P = sp.P[r];
    const out = (pos[k] - P.x) * nrm[k] + (pos[k + 1] - P.y) * nrm[k + 1] + (pos[k + 2] - P.z) * nrm[k + 2];
    if (out < 0) { flipped = true; for (let q = 0; q < nrm.length; q++) nrm[q] = -nrm[q]; } }
  full.dispose();
  // at the two ends every point of a ring is the same point: it takes one normal, along the axis (or each column would shade by itself)
  for (const [r, way] of [[0, -1], [nRings - 1, 1]]) for (let i = 0; i < nPts; i++) {
    const T = sp.T[r], k = idx(r, i) * 3;
    nrm[k] = way * T.x; nrm[k + 1] = way * T.y; nrm[k + 2] = way * T.z;
  }

  if (detail) {
    const rings = thinned(0, nRings - 1, detail.ringStep), pts = Array.from({ length: Math.floor(nPts / detail.pointStep) }, (_, i) => i * detail.pointStep);
    const w = pts.length, p = new Float32Array(rings.length * w * 3), c = new Float32Array(rings.length * w * 3), ind = [];
    rings.forEach((r, j) => pts.forEach((i, k) => { for (let q = 0; q < 3; q++) { p[(j * w + k) * 3 + q] = pos[idx(r, i) * 3 + q]; c[(j * w + k) * 3 + q] = col[idx(r, i) * 3 + q]; } }));
    for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < w; k++) {
      const a = j * w + k, b = j * w + (k + 1) % w, cc = a + w, d = b + w;
      for (const t of [[a, b, cc], [b, d, cc]]) ind.push(t[0], t[flipped ? 2 : 1], t[flipped ? 1 : 2]);
    }
    return { sp, oi, surface: { position: p, color: c, index: new Uint32Array(ind) }, grid: { pos, nrm, idx } };
  }

  // pieces: [ring range] x [arc]. They take every second ring of the grid (0.4 mm apart), and on the smooth pial side of the gyrus
  // every second point of the outline too; normals come from the full grid.
  const cut = sp.iCut;
  const segs = { head: [0, Math.round(0.3 * sp.organRings)], bodyA: [Math.round(0.3 * sp.organRings), cut], bodyP: [cut, Math.round(0.76 * sp.organRings)], tail: [Math.round(0.76 * sp.organRings), sp.organRings] };
  const arcs = ['alveus', 'dg', 'sub', 'ph'];
  const pieces = {};
  const ARC_STEP = { alveus: 1, dg: 1, sub: 1, ph: 2 };
  for (const [sn, [r0, r1]] of Object.entries(segs)) for (const an of arcs) {
    const cols = [];
    for (let i = 0; i < nPts; i++) if (oi.arc[i] === an) cols.push(i);
    if (!cols.length) continue;
    // one unbroken run of the outline (it starts at the start of the ventricle side), reaching one point into the next run, so that
    // the pieces meet without a gap
    const i0 = cols[0], i1 = cols[cols.length - 1] + 1;
    const at = thinned(i0, i1, ARC_STEP[an]), rs = thinned(r0, r1, 2);
    const ncol = at.length, nr = rs.length;
    const p = new Float32Array(nr * ncol * 3), n = new Float32Array(nr * ncol * 3), uv = new Float32Array(nr * ncol * 2), ind = [];
    for (let r = 0; r < nr; r++) for (let j = 0; j < ncol; j++) {
      const i = at[j], src = idx(rs[r], i % nPts) * 3, dst = (r * ncol + j) * 3;
      for (let q = 0; q < 3; q++) { p[dst + q] = pos[src + q]; n[dst + q] = nrm[src + q]; }
      // where on the painted skin: along the organ, and round the outline
      uv[(r * ncol + j) * 2] = rs[r] / sp.organRings; uv[(r * ncol + j) * 2 + 1] = i < nPts ? ARC_B[i] / B_TOTAL : 1;
    }
    for (let r = 0; r < nr - 1; r++) for (let j = 0; j < ncol - 1; j++) {
      const a = r * ncol + j, b = a + 1, cc = a + ncol, d = cc + 1;
      ind.push(a, b, cc, b, d, cc);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(ind);
    if (flipped) { const ai = g.index.array; for (let q = 0; q < ai.length; q += 3) { const t = ai[q + 1]; ai[q + 1] = ai[q + 2]; ai[q + 2] = t; } }
    const m = new THREE.Mesh(g, mat.clone());
    m.userData = { seg: sn, arc: an };
    pieces[`${sn}:${an}`] = m;
  }
  return { sp, oi, pieces, segs, mat, matFim, nRings, cx, cy, grid: { pos, nrm, idx } };
}

// ---------- the vessels of the fissure ----------
// The longitudinal artery along the floor of the mouth of the sulcus, the three arteries that feed it from the gyrus's side and
// the small straight ones that leave it between the teeth (hippoSkin.js, vesselLines: the same lines the skin is painted with, so a
// tube and its painted line are one vessel). Returns plain tubes' centre lines and radii (one per point), in the organ's units; a
// feeder's tube runs from the fissure towards the gyrus and sinks into the surface, where its painted line goes on. bake.js makes them.
export function fissureVessels(organ) {
  const { sp, grid } = organ;
  // the point of the surface at (a, b), lifted off it by `lift`
  const at = (a, b, lift) => {
    const ra = Math.min(sp.organRings, Math.max(0, a / LENGTH * sp.organRings)), r0 = Math.min(sp.organRings - 1, Math.floor(ra)), v = ra - r0;
    let i = 0;
    while (i < ARC_B.length - 2 && ARC_B[i + 1] < b) i++;
    const t = Math.min(1, Math.max(0, (b - ARC_B[i]) / (ARC_B[i + 1] - ARC_B[i] || 1)));
    const p = [0, 0, 0];
    for (const [r, kr] of [[r0, 1 - v], [r0 + 1, v]]) for (const [j, kj] of [[i, 1 - t], [i + 1, t]]) {
      const k = grid.idx(r, j) * 3;
      for (let q = 0; q < 3; q++) p[q] += (grid.pos[k + q] + grid.nrm[k + q] * lift) * kr * kj;
    }
    return new THREE.Vector3(...p);
  };
  const out = [];
  for (const l of vesselLines()) {
    if (l.role === 'fissure' || l.role === 'twig') out.push({ role: l.role, points: l.pts.map(([a, b, w]) => at(a, b, w * 0.55)), radius: l.pts.map(p => p[2]) });
    if (l.role === 'feeder') {
      const pts = [...l.pts].reverse().filter(p => p[1] <= FISSURE_B + 3.6), n = pts.length;
      out.push({ role: l.role, points: pts.map(([a, b, w], k) => at(a, b, w * (0.55 - 1.6 * Math.max(0, k / (n - 1) - 0.4) / 0.6))), radius: pts.map(p => p[2]) });
    }
  }
  return out;
}

// The fimbria and the crus of the fornix: a flat band of white matter that rides along the medial edge from the body to the tail
// and then leaves it, rising and turning forwards. At the cut it is the oval of the section picture; away from it, it is wider
// and flatter, with thin edges. Returns { ant, post } meshes (split at the cut).
// `detail` ({ ringStep, angleStep }, step 6s40): then `surface` is one plain-data surface ({ position, index }) of the whole bundle, thinned, instead of the two meshes.
export function buildFimbria(organ, mat, detail = null) {
  const { sp } = organ;
  const rings = sp.n + 1, nA = 28;
  const f = FIMBRIA, cx = CENTRE[0], cy = CENTRE[1];
  const ox = f.c[0] - cx, oy = f.c[1] - cy;
  const start = Math.round(0.14 * sp.organRings), cut = sp.iCut;
  // its beginning: a thin sheet that comes up out of the alveus, lies on it and widens, then lifts off it and thickens as the
  // fibres gather, by s 0.43
  const out = r => smoothstep(0.25, 0.43, r / sp.organRings);
  const tail = s => 1 + 0.18 * smoothstep(S_CUT, 0.95, s);                                  // thicker towards the tail
  const crus = r => (r > sp.organRings ? 1 - 0.3 * smoothstep(sp.organRings, rings - 1, r) : 1);
  const wideAt = r => (0.62 + 0.38 * smoothstep(0.14, S_CUT, r / sp.organRings)) * tail(r / sp.organRings) * crus(r);   // of the section's oval, full at the cut
  const thickAt = r => Math.max(0.03, smoothstep(0.14, S_CUT, r / sp.organRings)) * tail(r / sp.organRings) * crus(r);
  // the column of the surface where the sheet starts (b about 16.4) and the slope of the outline there, as the axis nearest the oval's
  const iIn = ARC_B.findIndex(b => b >= 16.4);
  const slope = Math.atan2(OUTLINE[iIn + 3][1] - OUTLINE[iIn - 3][1], OUTLINE[iIn + 3][0] - OUTLINE[iIn - 3][0]);
  const lie = slope + Math.PI * Math.round((f.rot - slope) / Math.PI);
  const along = Math.sign(Math.cos(lie - slope)), outward = Math.sign(-Math.sin(lie) * organ.oi.nx[iIn] + Math.cos(lie) * organ.oi.ny[iIn]);
  // a point of the sheet laid on the surface: `ex` across it (along the outline) and `h` over it, on ring r
  const laid = (r, ex, h, q) => {
    const b = ARC_B[iIn] + ex * along / Math.max(0.3, radiusAt(r / sp.organRings));
    let i = iIn;
    while (i > 0 && ARC_B[i] > b) i--;
    while (i < ARC_B.length - 2 && ARC_B[i + 1] < b) i++;
    const t = Math.min(1, Math.max(0, (b - ARC_B[i]) / (ARC_B[i + 1] - ARC_B[i])));
    const k = organ.grid.idx(r, i) * 3 + q, k1 = organ.grid.idx(r, i + 1) * 3 + q;
    return (organ.grid.pos[k] + organ.grid.nrm[k] * h) * (1 - t) + (organ.grid.pos[k1] + organ.grid.nrm[k1] * h) * t;
  };
  const detach = r => (r <= sp.organRings ? 1 : 1 - smoothstep(sp.organRings, sp.organRings + 36, r));   // where the bundle leaves the tail's edge
  const noise = makeNoise3(31);
  const nr = rings - start;
  const pos = new Float32Array(nr * nA * 3);
  for (let r = start; r < rings; r++) {
    const gw = wideAt(r), gt = thickAt(r), d = detach(r), P = sp.P[r], E1 = sp.E1[r], E2 = sp.E2[r];
    const mx = ox * d, my = oy * d;
    const cxw = P.x + E1.x * mx + E2.x * my, cyw = P.y + E1.y * mx + E2.y * my, czw = P.z + E1.z * mx + E2.z * my;
    const w = r < sp.organRings ? out(r) : 1;
    // under the surface at its very start, just on it a little further on
    const over = -0.11 + 0.16 * smoothstep(0.15, 0.27, r / sp.organRings), tuck = 0.09 * (1 - smoothstep(0.19, 0.33, r / sp.organRings));   // (its edges come up later than its middle)
    const rot = lie + (f.rot - lie) * w, cos = Math.cos(rot), sin = Math.sin(rot);
    // how much of a flat band it is here: the section's oval at the cut, a ribbon away from it, most of all as the crus
    const flat = smoothstep(0.3, 5, Math.abs(r / sp.organRings * LENGTH - A_CUT)), crus = smoothstep(sp.organRings, sp.organRings + 30, r);
    const wide = 1 + 0.32 * flat + 0.2 * crus, thin = 1 - 0.42 * flat - 0.14 * crus;
    for (let a = 0; a < nA; a++) {
      const t = (a / nA) * Math.PI * 2;
      // thin edges (a lens) and a free edge that is not ruled
      const lens = 1 - flat * 0.45 * (1 - Math.abs(Math.sin(t)));
      const free = 1 + flat * 0.09 * noise(r * 0.035, 4, 1) * Math.max(0, Math.cos(t)) * 2;
      const ex = Math.cos(t) * f.rx * gw * wide * free, ey = Math.sin(t) * f.ry * gt * thin * lens;
      const lx = ex * cos - ey * sin, ly = ex * sin + ey * cos;
      const wob = 1 + 0.05 * noise(r * 0.08, a * 0.5, 2);
      const k = ((r - start) * nA + a) * 3;
      pos[k] = cxw + (E1.x * lx + E2.x * ly) * wob; pos[k + 1] = cyw + (E1.y * lx + E2.y * ly) * wob; pos[k + 2] = czw + (E1.z * lx + E2.z * ly) * wob;
      if (w < 1) for (let q = 0; q < 3; q++) pos[k + q] = pos[k + q] * w + laid(r, ex, over - tuck * Math.cos(t) ** 2 + ey * outward, q) * (1 - w);
    }
  }
  if (detail) {
    const rs = thinned(start, rings - 1, detail.ringStep), as = Array.from({ length: Math.floor(nA / detail.angleStep) }, (_, i) => i * detail.angleStep);
    const w = as.length, p = new Float32Array((rs.length * w + 1) * 3), ind = [], end = rs.length * w;
    rs.forEach((r, j) => as.forEach((a, k) => { for (let q = 0; q < 3; q++) p[(j * w + k) * 3 + q] = pos[((r - start) * nA + a) * 3 + q]; }));
    for (let j = 0; j < rs.length - 1; j++) for (let k = 0; k < w; k++) { const A = j * w + k, B = j * w + (k + 1) % w, C = A + w, D = B + w; ind.push(A, C, B, B, C, D); }
    for (let k = 0; k < w; k++) { const base = (rs.length - 1) * w; for (let q = 0; q < 3; q++) p[end * 3 + q] += p[(base + k) * 3 + q] / w; ind.push(end, base + k, base + (k + 1) % w); }   // the cap at the end of the fornix
    // outward: a vertex of a middle ring, against that ring's middle
    const m = Math.floor(rs.length / 2), mid = [0, 1, 2].map(q => as.reduce((sum, a, k) => sum + p[(m * w + k) * 3 + q], 0) / w);
    const v3 = i => new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), f0 = m * w * 6, n = v3(ind[f0 + 1]).sub(v3(ind[f0])).cross(v3(ind[f0 + 2]).sub(v3(ind[f0])));
    if (n.dot(v3(ind[f0]).sub(new THREE.Vector3(...mid))) < 0) for (let q = 0; q < ind.length; q += 3) { const t = ind[q + 1]; ind[q + 1] = ind[q + 2]; ind[q + 2] = t; }
    return { surface: { position: p, index: new Uint32Array(ind) } };
  }
  // the level's meshes carry uv for the fibre grain: along the band in units, and round it (0 to 1; the first column is
  // repeated at 1, and the two sides of that seam get the same normals)
  const COLS = nA + 1;
  const make = (r0, r1, capEnd) => {
    const n = r1 - r0 + 1, p = new Float32Array((n * COLS + (capEnd ? 1 : 0)) * 3), uv = new Float32Array((n * COLS + (capEnd ? 1 : 0)) * 2), ind = [];
    for (let r = 0; r < n; r++) for (let a = 0; a < COLS; a++) {
      const src = ((r0 - start + r) * nA + (a % nA)) * 3, d = r * COLS + a;
      for (let q = 0; q < 3; q++) p[d * 3 + q] = pos[src + q];
      uv[d * 2] = (r0 + r) * SPACING; uv[d * 2 + 1] = a / nA;
    }
    for (let r = 0; r < n - 1; r++) for (let a = 0; a < nA; a++) {
      const A = r * COLS + a, B = A + 1, C = A + COLS, D = C + 1;
      ind.push(A, C, B, B, C, D);
    }
    if (capEnd) { // flat cap at the cut end of the fornix
      const c0 = n * COLS, base = (n - 1) * COLS;
      for (let a = 0; a < nA; a++) for (let q = 0; q < 3; q++) p[c0 * 3 + q] += p[(base + a) * 3 + q] / nA;
      uv[c0 * 2] = r1 * SPACING; uv[c0 * 2 + 1] = 0.5;
      for (let a = 0; a < nA; a++) ind.push(c0, base + a, base + a + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ind);
    g.computeVertexNormals();
    const na = g.attributes.normal;
    for (let r = 0; r < n; r++) {
      const i = r * COLS, j = i + nA;
      const v = new THREE.Vector3(na.getX(i) + na.getX(j), na.getY(i) + na.getY(j), na.getZ(i) + na.getZ(j)).normalize();
      na.setXYZ(i, v.x, v.y, v.z); na.setXYZ(j, v.x, v.y, v.z);
    }
    return g;
  };
  const gAnt = make(start, cut, false), gPost = make(cut, rings - 1, true);
  // outward check against the oval centre line of the first ring
  for (const g of [gAnt, gPost]) {
    const pa = g.attributes.position, na = g.attributes.normal, k = Math.floor(pa.count / 3) * 1;
    // centre of the ring that contains vertex k
    const ringStart = Math.floor(k / COLS) * COLS; let sx = 0, sy = 0, sz = 0;
    for (let a = 0; a < nA; a++) { sx += pa.getX(ringStart + a); sy += pa.getY(ringStart + a); sz += pa.getZ(ringStart + a); }
    sx /= nA; sy /= nA; sz /= nA;
    const out = (pa.getX(k) - sx) * na.getX(k) + (pa.getY(k) - sy) * na.getY(k) + (pa.getZ(k) - sz) * na.getZ(k);
    if (out < 0) { const ia = g.index.array; for (let q = 0; q < ia.length; q += 3) { const t = ia[q + 1]; ia[q + 1] = ia[q + 2]; ia[q + 2] = t; } for (let q = 0; q < na.array.length; q++) na.array[q] = -na.array[q]; }
  }
  return { ant: new THREE.Mesh(gAnt, mat.clone()), post: new THREE.Mesh(gPost, mat.clone()) };
}
