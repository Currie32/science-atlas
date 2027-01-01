// The head's shape: the coverings over the brain, the skull and scalp (spherical harmonics HEAD_SH), the brain's box, headSd, the nape.
// Frame: cm, body axes (y up, front -x, left +z); BRAIN_UNITS in brain units. The skull is the brain's surface offset by the sourced coverings (figures/body.json).
// The brain is not a figure: its size is the extent of the brain level's own built brain. HEAD_SH is written by scripts/fit-head.mjs.
// Tests: head.test.js.
import { smin, tubeSd } from '../sdf.js';
import { FIG } from './figures.js';
import { sstep, ellipsoid, curveRows } from './math.js';
import { faceRelief, eyeSetback, faceMass, lidsSd, EYE, FACE_LIDS, eyeOpening, earSd } from './face.js';

// What covers the brain, in cm, from the figures: the scalp, the skull and the space between the skull and the brain, over the top (parietal bone),
// the front (frontal bone), the back (occipital bone), and the side above and below the middle of the brain (parietal bone with the thin scalp, and
// the thin temporal bone under the thicker scalp of the temple). Every term is a surveyed or measured figure (figures/body.json).
export function headCover(F) {
  const gap = F.subarachnoidGap;
  return {
    top: F.scalpThickness + F.skullThicknessParietal + gap,
    front: F.scalpThickness + F.skullThicknessFrontal + gap,
    back: F.scalpThickness + F.skullThicknessOccipital + gap,
    sideUp: F.scalpThickness + F.skullThicknessParietalSide + gap,
    sideLow: F.scalpThicknessSide + F.skullThicknessTemporal + gap,
  };
}
// Where the side's covering passes from the temporal figures (below) to the parietal ones (above), in half heights of the brain's box from its middle: the brain's widest level (shape, no source says where
// the thin temporal squama gives way to the parietal bone). Since 6s38 the cortex is widest low (-0.36, as the atlas has it), and the middle of the blend goes with it: the head is then the
// survey's breadth above the ears, as the width was reconciled for in 6s34 (a covering of the temporal figures alone there would make it 0.3 cm wider than the survey).
export const SIDE_AT = -0.36;
// The covering at a direction from the middle of the brain's box (the point q, in cm, relative to it; half = the brain's half sizes): the figures above,
// blended smoothly by direction (a step in the covering would show as a step in the skull). Below the brain the temporal figure is used (the base of
// the skull has no figure of its own, and it is hidden by the face and the neck).
export function coveringAt(cv, qx, qy, qz, half) {
  const ux = qx / half[0], uy = qy / half[1], uz = qz / half[2], l = Math.hypot(ux, uy, uz) || 1;
  const wx = ux / l, wy = uy / l, wz = Math.abs(uz) / l;
  const p4 = t => (t > 0 ? t * t * t * t : 0);
  const side = cv.sideLow + (cv.sideUp - cv.sideLow) * sstep((qy / half[1] - SIDE_AT + 0.3) / 0.6);
  const w = [p4(wy), p4(-wy), p4(-wx), p4(wx), wz * wz * wz * wz], c = [cv.top, cv.sideLow, cv.front, cv.back, side];
  let a = 0, b = 0; for (let i = 0; i < 5; i++) { a += w[i] * c[i]; b += w[i]; }
  return a / b;
}
// The skull's outer surface (the scalp's) as a radius from the middle of the brain's box: R(direction), in cm, as real spherical harmonics up to
// degree SH_L, even in z (the head is symmetric). It is the offset of the brain's outer surface by coveringAt (the surface of the union of spheres of
// that radius round every vertex of the built brain), smoothed by the series into a rounded skull. The coefficients are made from the built brain
// (kit/brain.js brainGeometry low) by scripts/fit-head.mjs, and head.test.js checks that every vertex of the brain is still covered.
export const SH_L = 10;
export const HEAD_SH = [30.53632, -1.38008, 0.8882, -0.91699, -0.45883, 1.84282, 0.60468, 0.61241, -0.38636, -0.25425, -0.38939, -0.25861, -0.2738, -0.05702, -0.00645, 0.14892, -0.01385, -0.02015, -0.06946, 0.12779, -0.05041, -0.16184, 0.12368, 0.14391, -0.05304, -0.26025, 0.02658, -0.01345, 0.08518, -0.06158, -0.12007, -0.02591, 0.2651, -0.06701, 0.00582, -0.00086, -0.08366, -0.0033, 0.02281, 0.01726, -0.15145, 0.01846, 0.01592, 0.011, -0.00905, 0.00814, 0.01911, -0.00988, 0.02275, 0.05709, 0.00417, 0.00069, -0.00356, -0.01731, -0.00547, 0.01499, -0.00892, 0.04079, -0.01247, -0.02497, -0.03484, 0.04246, -0.01167, -0.00059, 0.00462, 0.0158];
const SH_N = (SH_L + 1) * (SH_L + 2) / 2;
const shBuf = new Float64Array(SH_N), shCm = new Float64Array(SH_L + 2);
// the basis at the unit direction (ux, uy, uz): the normalised associated Legendre functions of the angle from the up axis, times cos(m azimuth)
// (the azimuth is taken in the x-z plane from the front-back axis, and z is used as |z|: the sine terms of an even function vanish)
export function shBasis(ux, uy, uz, out = shBuf) {
  const ct = uy, st = Math.sqrt(Math.max(0, 1 - ct * ct)), rho = Math.hypot(ux, uz), c1 = rho > 1e-12 ? ux / rho : 1;
  shCm[0] = 1; shCm[1] = c1; for (let m = 1; m <= SH_L; m++) shCm[m + 1] = 2 * c1 * shCm[m] - shCm[m - 1];
  const idx = (l, m) => l * (l + 1) / 2 + m;
  let pmm = Math.sqrt(1 / (4 * Math.PI));
  for (let m = 0; m <= SH_L; m++) {
    if (m > 0) pmm *= Math.sqrt((2 * m + 1) / (2 * m)) * st;
    let p1 = pmm, p0 = 0;
    out[idx(m, m)] = pmm * (m === 0 ? 1 : Math.SQRT2) * shCm[m];
    if (m < SH_L) {
      const pm1 = Math.sqrt(2 * m + 3) * ct * pmm;
      out[idx(m + 1, m)] = pm1 * (m === 0 ? 1 : Math.SQRT2) * shCm[m];
      p0 = pmm; p1 = pm1;
      for (let l = m + 2; l <= SH_L; l++) {
        const a = Math.sqrt((4 * l * l - 1) / (l * l - m * m)), b = Math.sqrt(((l - 1) * (l - 1) - m * m) / (4 * (l - 1) * (l - 1) - 1));
        const pl = a * (ct * p1 - b * p0);
        out[idx(l, m)] = pl * (m === 0 ? 1 : Math.SQRT2) * shCm[m];
        p0 = p1; p1 = pl;
      }
    }
  }
  return out;
}
export function headRadius(ux, uy, uz, sh = HEAD_SH) {
  const B = shBasis(ux, uy, uz); let r = 0;
  for (let i = 0; i < SH_N; i++) r += sh[i] * B[i];
  return r;
}
// The box of the brain level's built CORTEX (kit/brain.js brainGeometry({ detail: 'low' }), the left hemisphere), in brain units: x front-back (front is -x), y up, z from the midline (0) to the left.
// The right hemisphere is its mirror in z. Measured (frontal pole x, temporal lobe y lowest, frontal lobe y highest, occipital pole x highest, parietal z widest); head.test.js measures it again and fails
// if brain.js changes it. It places the brain in the head (the head is built round it), so it is the cortex's box only: since step 6s37 the cerebellum reaches below it (y -6.4 against -5.39)
// and stays inside it in x and z. The skull's fit (scripts/fit-head.mjs) covers the cerebellum's own vertices.
export const BRAIN_UNITS = { min: [-7.1215, -5.3860, 0], max: [6.9915, 4.4282, 5.2494] };
export const BRAIN_CM_PER_UNIT = 1.2196;   // = HEMI_CM_PER_UNIT of kit/brain.js and VIEWS.brain.unit * 100 (checked by head.test.js); the brain's width 2 * BRAIN_UNITS.max[2] units is then FIG.brainWidthBuilt (12.8 cm: xiang-2019's mean of 13.71 less about 2 SD, step 6s34; FIG.brainWidth keeps the mean)
// 6s39 (shape, no figure gives it): the back of the head under the occiput and the top of the nape. The head's farthest back point is now level with the occipital pole, as the atlas head has it (6s38's cortex;
// the skull alone reaches it), but under it the skull, fitted round the brain, turns in faster than the head does: the occipital bone is thick there and the neck muscles start on it. Without a fill there was a
// corner at y 161.5 (17 degrees per cm of hollow) and the back ran straight to the nape, 0.9 cm inside the scalp of the MNI152 average head (measured 22 Dec 2026 from the atlas volume, indicative only, in
// plans/whole-body/6s39-skull-refit.md). Two ellipsoids [cx, cy, rx, ry, rz, blend] (cm, the mean man's frame, on the midline), smooth-united with the skull, fitted to that midline: it is met within
// 0.16 cm from y 162.8 to 165.7. They reach back only to x 9.3, short of the skull's 10.8, so they do not move the back of the head; they only add to the skull, so the brain stays covered.
const OCC_FILL = [[4.5, 163.4, 4.8, 4.4, 4.6, 2.0], [4.2, 161.2, 4.2, 3.4, 4.4, 3.5]];
// ---- the nape (6s61): one long hollow ----
// The back of the neck in profile was two straight lines that met in a corner at y 156 (46 degrees in 4 cm), with a shelf at y 147 to 150 and a step at y 145 below it. Now the midline follows one designed
// line: the angle of the outline below, degrees from straight down (positive: the line runs forward going down), by height for the mean man. The hollow starts under the occiput and is deepest about y 154,
// the neck's deepest point 5.4 to 6.2 cm in front of the back's farthest point (the cervical arrow; measured men 68 to 70 mm, 10.3390/ijerph20054131, and 5.4 to 6.9 cm, yin-2026 and roggio-2023),
// C7 is a soft low bump and from there one even slope runs into the upper back. The height of the deepest point and every angle are shape (our estimate).
// The shape is not built from the parts' own sizes (they overlap in the neck and made the corners) but by a warp: at each height the field is read at x + d (a point moved toward the back), so the skin comes
// forward by d. d on the back is what the parts' own midline has over the designed line (measured on them by napeShape, so the line is met whatever the parts are); on the front below the larynx
// the neck comes forward too (a neck leans forward: the girth the back loses is given back in front). The warp fades out sideways, so the shoulders and the width of the neck from the front stay.
export const NAPE_ANGLES = [[138, -15.4], [140, -16], [143, -16.5], [146, -17], [148, -17], [149, -16.5], [150, -17], [151.1, -21], [152.1, -20.5], [153.1, -12.8], [154.1, -6.8], [155.1, -0.5], [156.1, 8], [157.05, 16.5], [158, 25], [159, 31], [160, 32.5], [161, 29], [162, 22], [163, 15], [163.5, 12]];
const NAPE_TOP = 163.5, NAPE_BOTTOM = 138, NAPE_STEP = 0.5;
const NAPE_FRONT = { d: 1.0, from: 143.5, full: 146.5, high: 0.7, at: 150.5, fade: 151.6, gone: 154 };   // the front of the neck: cm forward, and its heights (none below 145, the notch of the breastbone; none at the chin)
const NAPE_COLUMNS = { a: 0.4, c: 2.2, w: 1.4 };   // the two columns of the neck's extensor muscles: how far they stand out (cm), where (|z|) and how wide; the furrow between them fades out above C7
const NAPE_C7 = { h: 0.16, y: 151.4, ry: 1.6, rz: 1.6 };   // the soft bump of the seventh cervical spine
const NAPE_CORNER = { h: 0.7, z: 4.1, w: 2.3, from: 144, full: 151.5, fade: 152, gone: 161 };
const NAPE_SIDE = [3.5, 5.5], NAPE_SIDE_HIGH = 3;   // above y 160 the warp is gone at |z| 6.5, clear of the ear   // the warp is whole to |z| 3.5 and gone at 9 (the sides and the trapezius slope keep their places)
const cm = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
// the nape's data for a frame: `sd` is the field without the warp. The line starts at the parts' own skin at y 161 and is spread so that it ends on theirs at y 138.
export function napeShape(s, sd) {
  const angle = curveRows(NAPE_ANGLES), out = [0];
  const back = y => { let x = 24 * s; while (sd(x, y * s, 0) >= 0 && x > -5) x -= 0.4 * s; let lo = x, hi = x + 0.4 * s; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sd(m, y * s, 0) < 0) lo = m; else hi = m; } return (lo + hi) / 2; };
  const n = Math.round((NAPE_TOP - NAPE_BOTTOM) / NAPE_STEP), cur = [], line = [];
  for (let i = 0; i <= n; i++) cur.push(back(NAPE_BOTTOM + i * NAPE_STEP));
  line[n] = cur[n];
  for (let i = n - 1; i >= 0; i--) {   // integrate the angle downward, 10 steps to a sample
    let x = line[i + 1]; const y1 = NAPE_BOTTOM + (i + 1) * NAPE_STEP;
    for (let k = 0; k < 10; k++) x -= Math.tan(angle(y1 - (k + 0.5) * NAPE_STEP / 10, out)[0] * Math.PI / 180) * NAPE_STEP / 10 * s;
    line[i] = x;
  }
  const miss = cur[0] - line[0], d = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) { const y = NAPE_BOTTOM + i * NAPE_STEP; d[i] = cur[i] - (line[i] + miss * sstep((150 - y) / 12)); }
  d[0] = 0; d[n] = 0;
  return { s, d, n };
}
// how far the skin at (x, y, az) has come forward (cm): the field is read at x + napeShift. 0 outside the nape's heights and |z|.
export function napeShift(x, y, az, N) {
  const s = N.s, Y = y / s, Z = az / s;
  if (Y <= NAPE_BOTTOM || Y >= NAPE_TOP || Z >= NAPE_SIDE[0] + NAPE_SIDE[1]) return 0;
  const X = x / s, f = (Y - NAPE_BOTTOM) / NAPE_STEP, i = Math.min(N.n - 1, Math.floor(f)), d = N.d;
  const db = cm(d[i > 0 ? i - 1 : 0], d[i], d[i + 1], d[i + 2 > N.n ? N.n : i + 2], f - i);
  const F = NAPE_FRONT, df = F.d * s * sstep((Y - F.from) / (F.full - F.from)) * (1 - (1 - F.high / F.d) * sstep((Y - F.full) / (F.at - F.full))) * (1 - sstep((Y - F.fade) / (F.gone - F.fade)));
  const C = NAPE_COLUMNS, G0 = u => Math.exp(-u * u), G = u => G0(u / C.w);
  const col = C.a * s * sstep((161 - Y) / 4) * sstep((Y - 151) / 5) * (G(Z - C.c) + G(Z + C.c) - 2 * G(C.c));
  const c7 = NAPE_C7.h * s * Math.exp(-(((Y - NAPE_C7.y) / NAPE_C7.ry) ** 2) - (Z / NAPE_C7.rz) ** 2);
  const K = NAPE_CORNER, corner = K.h * s * G0((Z - K.z) / K.w) * sstep((Y - K.from) / (K.full - K.from)) * (1 - sstep((Y - K.fade) / (K.gone - K.fade)));
  const behind = sstep(X / 5), front = sstep((X + 7.5) / 1.5);   // (the chin, in front of x -7.5, never moves)
  const side = 1 - sstep((Z - NAPE_SIDE[0]) / (NAPE_SIDE[1] - (NAPE_SIDE[1] - NAPE_SIDE_HIGH) * sstep((Y - 156) / 4))), front_ = df * front * (1 - sstep((Z - 1.5) / 3));
  return front_ + (db * side - front_ - (col + c7 + corner * (1 - sstep((Z - 5) / 2.5)))) * behind;
}
// the head: the vault of the skull, the face (jaw, chin, cheekbones, brow, lips, nose), the eye sockets carved, the ear
export function headSd(x, y, az, P, frame, s) {
  const x0g = frame.vertex[0];
  const hd = P.cranium;
  // the skull and the scalp: the radius from the middle of the brain's box is HEAD_SH of the direction (cm, scaled with the stature); the field is the
  // radial gap over sqrt(1 + slope^2), where the slope of the surface to a sphere round the middle is taken from two steps of 0.02 radian (first order, as the ellipsoids' bound)
  const rx = x - hd.c[0], ry = y - hd.c[1], r0 = Math.hypot(rx, ry, az), rr = r0 || 1e-9, ux = r0 ? rx / rr : 0, uy = r0 ? ry / rr : 1, uz = r0 ? az / rr : 0;   // (at the very middle: up)
  const R0 = headRadius(ux, uy, uz);
  let t1x = uz, t1y = 0, t1z = -ux;   // u x up, then u x t1: two tangents
  { const l = Math.hypot(t1x, t1z); if (l < 1e-6) { t1x = 0; t1y = 0; t1z = 1; } else { t1x /= l; t1z /= l; } }
  const t2x = uy * t1z - uz * t1y, t2y = uz * t1x - ux * t1z, t2z = ux * t1y - uy * t1x;
  const E = 0.02, a1 = Math.hypot(ux + E * t1x, uy + E * t1y, uz + E * t1z), a2 = Math.hypot(ux + E * t2x, uy + E * t2y, uz + E * t2z);
  const g1 = (headRadius((ux + E * t1x) / a1, (uy + E * t1y) / a1, (uz + E * t1z) / a1) - R0) / E, g2 = (headRadius((ux + E * t2x) / a2, (uy + E * t2y) / a2, (uz + E * t2z) / a2) - R0) / E;
  let d = (rr - R0 * s) / Math.sqrt(1 + (g1 * g1 + g2 * g2) / (R0 * R0));
  for (const B of OCC_FILL) d = smin(d, ellipsoid(x, y, az, B[0] * s, B[1] * s, 0, B[2] * s, B[3] * s, B[4] * s), B[5] * s);
  if (x < x0g + 20 * s) {   // the face, the ear and the nape: their blends reach the head field up to 10 cm behind the nape, so the gate is far (a nearer one cut the field in a wall)
    const k = 1 / s;   // the face is built for the mean man: the point goes to his frame (the stature's scale about the feet), the distance back
    const xm = x * k, ym = y * k, zm = az * k, dm = d * k;
    const h = faceRelief(xm, ym, zm), shift = h - eyeSetback(xm, ym, zm);
    let dd;
    if (shift === 0) dd = faceMass(xm, ym, zm, dm);
    else {   // the relief and the set-back read the field at the point shifted along x: the dome at that point is needed too (a second evaluation)
      const xs = xm + shift, rx2 = x + shift * s - hd.c[0], r2 = Math.hypot(rx2, ry, az) || 1e-9, B = headRadius(rx2 / r2, ry / r2, az / r2);
      // (the slope term of the dome is kept from the unshifted point: the shift is small)
      dd = faceMass(xs, ym, zm, (r2 - B * s) / Math.sqrt(1 + (g1 * g1 + g2 * g2) / (B * B)) * k);
    }
    dd = smin(dd, lidsSd(xm + (h < 0 ? h * (1 - sstep((zm - EYE.c[2] - 0.3) / 0.6)) : h), ym, zm), FACE_LIDS.blend + (FACE_LIDS.wide - FACE_LIDS.blend) * sstep((zm - FACE_LIDS.at[0]) / (FACE_LIDS.at[1] - FACE_LIDS.at[0])));   // the lids lie on the globe: the relief moves them, the set-back does not (and no fold pushes them into the globe's outer side)
    d = eyeOpening(xm, ym, zm, dd) * s;
    if (xm > -3 && zm > 3.5) d = smin(d, earSd(xm, ym, zm) * s, 0.5 * s);
  }
  return d;
}
// the sternocleidomastoid: from behind the ear to the notch of the breastbone
export function neckMuscleSd(x, y, az, P) { return tubeSd(x, y, az, P.sternocleidomastoid.P, P.sternocleidomastoid.R); }
// x of the top of the head in the midline (the vertex), the mean man's, in cm (shape): bodyFrame's vertex and the brain's box stand on it
export const VERTEX_X = 0.45;
// frame.brain: the built brain's box in the body (bodyFrame), from the figures scaled to the stature (F) and the scale (s); the mean man without
// arguments. The only part of the frame that the brain's place needs, and it prepares none of the outline (levels/brain/bake.js, step perf-4; perf-2).
// The head is built round this box (step 6s6): its top is the covering over the top (scalp, parietal bone, CSF layer) under the top of the head,
// and its front is the covering over the front behind where the ANSUR head length puts the brow (half the head length in front of the vertex). The
// back of the head is then where the brain's back and its covering put it: the head is a little longer than the survey's mean.
export function brainBox(F = FIG, s = 1) {
  const x0 = VERTEX_X * s, headTop = F.stature;
  const cmu = BRAIN_CM_PER_UNIT * s, bu = BRAIN_UNITS, cover = headCover(F);
  const size = [(bu.max[0] - bu.min[0]) * cmu, (bu.max[1] - bu.min[1]) * cmu, 2 * bu.max[2] * cmu];
  return {
    center: [x0 - F.headLength / 2 + cover.front + size[0] / 2, headTop - cover.top - size[1] / 2, 0],
    size, cmPerUnit: cmu, cover, half: size.map(v => v / 2),
  };
}
// Where the brain sits: the centre and size (x = front-back, y = height, z = left-right) of the box the brain fills, in cm, in the body's axes,
// and the same as a bounding box. The brain fills the box like an ellipsoid: its corners and edges are empty (in life, too).
export function headFrame(frame) {
  const { center, size } = frame.brain;
  return {
    center: [...center], size: [...size],
    min: [center[0] - size[0] / 2, center[1] - size[1] / 2, center[2] - size[2] / 2],
    max: [center[0] + size[0] / 2, center[1] + size[1] / 2, center[2] + size[2] / 2],
    cover: { ...frame.brain.cover },
  };
}
// Where the brain level's origin is in the body, in cm: the centre of the brain's box (BRAIN_UNITS, both hemispheres) lands on
// headFrame(frame).center. A point p (brain units) of the left hemisphere is at brainAnchor + p * frame.brain.cmPerUnit; the right
// hemisphere is the same with z negated.
export function brainAnchor(frame) {
  const { center, cmPerUnit } = frame.brain, bu = BRAIN_UNITS;
  return [center[0] - (bu.min[0] + bu.max[0]) / 2 * cmPerUnit, center[1] - (bu.min[1] + bu.max[1]) / 2 * cmPerUnit, center[2]];
}
