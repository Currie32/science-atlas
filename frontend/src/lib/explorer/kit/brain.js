// The brain's shape and geometry as pure data (step 6b): the places/brain.js level and, from step 6c, the body level both build the
// brain from this module, so zooming from the body into the brain shows the same object. It makes typed arrays only, no Mesh and no
// material. 1 unit is 1.2196 cm (HEMI_CM_PER_UNIT).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeNoise3 } from './noise.js';
import { tubeGeometry, smoothPoints } from './tube.js';

// Size (steps 6-0 and 6-0c): an adult cerebrum is 136 to 144 mm wide, 172 to 180 mm long and 118 to 132 mm high (Lancaster et al.
// 2007, Table I, "cerebral dimensions": Talairach 1988 atlas to ICBM-152 average), so a hemisphere reaches 68 to 72 mm from the
// midline. The shape is built in the old frame (A0, B0, Cz, C0 with the polylines below, in old units) and stretched: Cz (width,
// step 6-0), SX (front-back) and SY (top-bottom) (step 6-0c). Built cortex only (no cerebellum, no brainstem): the folds
// take a little off the smooth shape, so SX and SY are set to give 17.7 cm long (frontal pole to occipital pole) and 12.3 cm high
// (vertex to the lowest point of the temporal lobe), inside the source's 17.2 to 18.0 and 11.8 to 13.2 cm; 7.0 cm from the midline. With
// the cerebellum and brainstem the whole built brain is about 17.7 x 14.4 cm. The cerebellum sits 1.2 units (1.5 cm) further forward
// than the stretched old position, so its back lies under the occipital lobe, not behind it, as in life.
// Step 6s34 (plans/whole-body/6s34-brain-width.md): the width is narrowed from 13.71 cm (xiang-2019's mean) to 12.8 cm, the mean minus about 2 of its
// SD (4.6 mm), so that the head built round the brain can be as wide as the survey's head (15.43 cm, gordon-2014) with the sourced coverings; Cz 5.7 -> 5.3335.
// Only the width changes: the length (17.2 cm) and the height (12.0 cm) stay inside xiang's 1 SD. HEMI_CM_PER_UNIT does not change.
const CZ_OLD = 3.0;
export const SX = 1.21, SY = 1.27;   // front-back and top-bottom stretch of the old frame
export const A0 = 6.0, B0 = 3.45, Cz = 5.3335;
export const A = A0 * SX, B = B0 * SY;   // the smooth hemisphere's half length and half height, in units
export const C0 = [0, 0.1 * SY, 0];
export const K = Cz / CZ_OLD;   // every z inside the hemisphere (hippocampus, entorhinal, cerebellum) and the fold noise's z scale with this
// The scale (step 6s6): the built cortex was 11.24 units wide (both hemispheres), and a man's brain is 137.1 mm wide (xiang-2019: in vivo MRI of 52 men,
// the smooth outer surface of the cerebrum, Table 1), so one unit is 137.1 mm / 11.24 units = 12.196 mm. The length (17.2 cm) and the height (12.0 cm) then
// come out within one standard deviation of the same table's 178 +- 7 mm and 119.5 +- 4.7 mm. Since 6s34 the cortex is 10.50 units (12.8 cm) wide at the same unit (see Cz above);
// the unit is not rescaled, because that would shorten the brain to under xiang's 1 SD. The same number is BRAIN_CM_PER_UNIT of kit/body.js
// and VIEWS.brain.unit * 100 of places/layout.js: the brain is the same size at the brain level and inside the body.
export const HEMI_CM_PER_UNIT = 1.2196;
export const U_T = new THREE.Vector3(-0.3, -0.85, 0.45).normalize();   // the temporal bulge's direction in the old frame

// polylines in the lateral (x, y) plane, in the old frame (the folds are sampled there), and stretched to the built hemisphere
const LATERAL_0 = [[-3.0, -0.9], [-1.6, -0.95], [0.1, -0.55], [1.7, 0.1], [3.0, 1.0], [3.8, 1.7]];
const CENTRAL_0 = [[0.65, 3.35], [0.25, 2.5], [-0.35, 1.5], [-0.95, 0.55]];
const OCCIP_0 = [[3.5, 3.2], [3.9, 1.0], [4.0, -1.6]];
const stretch = poly => poly.map(([x, y]) => [x * SX, y * SY]);
export const LATERAL = stretch(LATERAL_0), CENTRAL = stretch(CENTRAL_0), OCCIP = stretch(OCCIP_0);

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
  if (y < polyY(LATERAL, x) && x < 4.1 * SX && x > -3.9 * SX) return 'temporal';
  if (x > polyX(OCCIP, y)) return 'occipital';
  if (x < polyX(CENTRAL, y)) return 'frontal';
  return 'parietal';
}

// radius of the smooth hemisphere in direction d (no folds). The shape is defined in the old frame; a point at radius R along the
// built direction d is (R dx / SX, R dy / SY, R dz) there, so the built radius is the old radius along that direction over its length.
export function baseRadiusOf(dx, dy, dz) {
  const ox = dx / SX, oy = dy / SY, m = Math.hypot(ox, oy, dz);
  const ux = ox / m, uy = oy / m, uz = dz / m, az = Math.abs(uz);
  let R = 1 / Math.sqrt((ux / A0) ** 2 + (uy / B0) ** 2 + (az / Cz) ** 2);
  const ang = Math.acos(Math.max(-1, Math.min(1, ux * U_T.x + uy * U_T.y + uz * U_T.z)));
  R *= 1 + 0.34 * Math.exp(-((ang / 0.58) ** 2));
  // the frontal pole is blunt, the occipital pole tapers a little
  R *= 1 - 0.05 * Math.max(0, ux) ** 2 / 4;
  return R / m;
}

// Colours (step brain-realism). A fresh brain's cortex is one colour all over, a pinkish grey-beige; the folds carry the look: the
// crowns of the gyri are a little lighter, the sulci deeper and more grey-brown. The four lobes share it (told apart by their
// borders and, when picked, by the highlight). The cerebellum is a little darker and greyer; the brainstem a paler, creamier beige
// (white matter shows on its surface). places/brain.js and levels/body/runtime.js use these same constants.
export const CORTEX_COLOUR = { crown: 0xdac4b8, mid: 0xcdb3a6, sulcus: 0x7d6256 };
export const CEREBELLUM_COLOUR = 0xb39d90;
export const BRAINSTEM_COLOUR = 0xe2d2bb;
export const GROOVE_COLOUR = 0x5a423c;   // the lateral and central sulcus lines: dark grooves

// the hippocampus tube's control points (x, y stretched with SX and SY; z scaled with the hemisphere)
export const HIP_CTRL = [[-1.7, -1.55, 1.15], [-0.5, -2.0, 1.2], [0.9, -1.95, 1.15], [2.2, -1.45, 1.05], [3.1, -0.55, 0.9], [3.35, 0.7, 0.75], [3.0, 1.75, 0.6]]
  .map(([x, y, z]) => [x * SX, y * SY, z * K]);
// is a point inside the smooth (unfolded) hemisphere?
export function insideSmooth(x, y, z) {
  const dx = x - C0[0], dy = y - C0[1], dz = z - C0[2], l = Math.hypot(dx, dy, dz);
  return l < baseRadiusOf(dx / l, dy / l, dz / l);
}

// How finely each part is built. 'high' is the brain level's own mesh. 'low' is for the body level (1 body unit = 1 cm, so 1 mm is
// 0.08 brain units): the cortex outline is held within 1 mm by the subdivision chosen below (see kit/brain.test.js, which measures it).
const DETAIL = {
  high: { cortex: 68, groove: [40, 6], cere: [96, 64], stem: [40, 20], hip: [60, 22], ento: [28, 20] },
  low: { cortex: 24, groove: [20, 5], cere: [40, 28], stem: [20, 12], hip: [30, 12], ento: [16, 12] },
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

// the largest gap between the unfolded hemisphere's surface and the triangles of the cortex mesh at this subdivision, in brain units
// (the vertices lie on the surface; each triangle's middle sags inside it), over `n` directions spread over the sphere
export function cortexSag(subdivision, n = 200) {
  const g = cortexSphere(subdivision), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const R = baseRadiusOf(P.getX(i), P.getY(i), P.getZ(i));
    P.setXYZ(i, C0[0] + P.getX(i) * R, C0[1] + P.getY(i) * R, C0[2] + P.getZ(i) * R);
  }
  const ray = new THREE.Ray(), o = new THREE.Vector3(C0[0], C0[1], C0[2]), d = new THREE.Vector3(), hit = new THREE.Vector3();
  const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), C3 = new THREE.Vector3(), I = g.index.array;
  let worst = 0;
  for (let i = 0; i < n; i++) {   // a Fibonacci spiral
    const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
    d.set(r * Math.cos(a), y, r * Math.sin(a));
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
export const fT = (x, y) => Math.max(y - polyY(LATERAL, x), x - 4.1 * SX, -3.9 * SX - x);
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

// All parts as plain data. Nothing is kept between calls.
export function brainGeometry({ detail = 'high' } = {}) {
  const D = DETAIL[detail];
  if (!D) throw new Error('brainGeometry: detail must be high or low');
  const noise = makeNoise3(11);
  const baseRadius = baseRadiusOf;

  // ---- cortex ----
  let g = cortexSphere(D.cortex);   // finer than before: the wider hemisphere stretches the triangles and the lobe borders would show teeth
  const P = g.attributes.position, n = P.count;
  const colorShade = new Float32Array(n);   // the fold value for cortexTone
  for (let i = 0; i < n; i++) {
    let dx = P.getX(i), dy = P.getY(i), dz = P.getZ(i);
    const R = baseRadius(dx, dy, dz);
    let x = C0[0] + dx * R, y = C0[1] + dy * R, z = C0[2] + dz * R;
    const xo = x / SX, yo = y / SY, zn = z / K;   // the folds are sampled in the old frame, so gyri and sulci keep their proportions on the bigger hemisphere
    // folds: narrow valleys (sulci) between broad ridges (gyri)
    const r1 = noise.ridged(xo * 0.62 + 3, yo * 0.62, zn * 0.62, 2), r2 = noise.ridged(xo * 1.5, yo * 1.5 + 5, zn * 1.5, 2);
    let depth = 0.34 * Math.pow(r1, 2.4) + 0.09 * Math.pow(r2, 2);
    // the explicit grooves
    const lat = Math.max(0, Math.min(1, (zn + 1) / 2));
    depth += 0.7 * Math.exp(-((distToPoly(xo, yo, LATERAL_0) / 0.2) ** 2)) * lat;
    depth += 0.42 * Math.exp(-((distToPoly(xo, yo, CENTRAL_0) / 0.14) ** 2)) * lat;
    // the parieto-occipital notch (6-0d): deepest where the border crosses the top margin (zn 0), gone by about zn 1; the medial face is a flat cut, so only the notch shows
    depth += 0.35 * Math.exp(-((zn / 0.6) ** 2)) * Math.exp(-((distToPoly(xo, yo, OCCIP_0) / 0.14) ** 2));
    const k = (R - depth) / R;
    x = C0[0] + dx * R * k; y = C0[1] + dy * R * k; z = C0[2] + dz * R * k;
    // flat medial face
    if (z < 0.02) { z = 0; }
    P.setXYZ(i, x, y, z);
    // fold value for the colour: the sulci dark, the open surface in the middle, the crowns light (the unfolded part of the surface is a crown),
    // and a faint, broad mottle (the existing noise, low frequency) so the surface is not one flat tone
    const mottle = 0.14 * noise(xo * 0.33 + 7, yo * 0.33 + 2, zn * 0.33 + 4);
    colorShade[i] = Math.max(-1, Math.min(1, Math.min(1, depth * 2.1) * 1.15 - 0.3 + mottle));
  }
  g.computeVertexNormals();
  // medial face normals point -z
  const N = g.attributes.normal;
  for (let i = 0; i < n; i++) if (P.getZ(i) === 0) N.setXYZ(i, 0, 0, -1);

  // split the triangles into the four lobes, cutting the triangles that cross a border (step 6-0b)
  const lobes = clipLobes(P, N, colorShade, g.index.array);
  g.dispose();

  // ---- the explicit sulci as thin dark lines lying in the grooves ----
  const surfaceZ = (x, y) => {
    let lo = 0, hi = 10;
    for (let i = 0; i < 28; i++) {
      const z = (lo + hi) / 2, dx = x - C0[0], dy = y - C0[1], dz = z - C0[2], l = Math.hypot(dx, dy, dz);
      if (l < baseRadius(dx / l, dy / l, dz / l)) lo = z; else hi = z;
    }
    return lo;
  };
  const groove = (poly, rad) => {
    const pts = smoothPoints(poly.map(([x, y]) => [x, y, surfaceZ(x, y) - 0.2]), D.groove[0]);
    return data(tubeGeometry(pts, rad, D.groove[1], true));
  };
  const lateral = groove(LATERAL, 0.04), central = groove(CENTRAL, 0.036);

  // ---- cerebellum: an ellipsoid with fine horizontal folia (position it at CEREBELLUM_AT) ----
  const cg = new THREE.SphereGeometry(1, D.cere[0], D.cere[1]);
  {
    const p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ridge = 0.045 * Math.sin(y * 17 + noise(x * 2, 0, z * 2) * 2.2) + 0.02 * Math.sin(y * 41 + x * 3);
      const r = 1 + ridge;
      p.setXYZ(i, x * r * 2.15 * SX, y * r * 1.1 * SY, Math.max(z * r * 1.7 * K, 0) + 0);
    }
    cg.computeVertexNormals();
  }
  const cerebellum = data(cg);

  // ---- brainstem: midbrain, pons (the bulge) and medulla; one stem, its centre line on the midline (z 0): the left half lies in front of the medial cut ----
  const stemPts = smoothPoints([[1.3, -1.7], [1.5, -2.7], [1.85, -3.7], [2.2, -4.7], [2.4, -5.5]].map(([x, y]) => [x * SX, y * SY, 0]), D.stem[0]);
  const brainstem = data(tubeGeometry(stemPts, u => 0.5 + 0.28 * Math.exp(-(((u - 0.38) / 0.18) ** 2)) - 0.2 * u, D.stem[1], true));

  // ---- hippocampus: a curved structure in the medial temporal lobe ----
  const hipPts = smoothPoints(HIP_CTRL, D.hip[0]);
  const hippocampus = data(tubeGeometry(hipPts, u => 0.36 - 0.14 * u + 0.05 * Math.sin(u * 20), D.hip[1], true));

  // ---- entorhinal cortex: a patch on the medial surface of the anterior temporal lobe (scale ENTORHINAL_SCALE, position ENTORHINAL_AT) ----
  const entorhinal = data(new THREE.SphereGeometry(1, D.ento[0], D.ento[1]));

  return { lobes, lateral, central, cerebellum, brainstem, hippocampus, entorhinal };
}

export const CEREBELLUM_AT = [4.35 * SX - 1.2, -2.75 * SY, 0.0];
export const ENTORHINAL_SCALE = [0.55 * SX, 0.3 * SY, 0.4 * K];
export const ENTORHINAL_AT = [-1.9 * SX, -2.55 * SY, 1.0 * K];
