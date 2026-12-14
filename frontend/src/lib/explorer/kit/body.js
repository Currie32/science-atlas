// The outline of an adult human body, as a signed distance (pure numbers, no three.js objects).
// Step 6c meshes it with kit/sdf.js and builds the whole-body level; this file only knows where things are.
//
// Units: 1 unit = 1 cm. Axes are the brain's: y up, the front toward -x, the body's left toward +z, feet at y = 0,
// the midline at z = 0, the shoulder and hip joints in the plane x = 0. Standing straight, arms 15 degrees away from the
// sides. The body is symmetric in z (every piece is built for +z and evaluated at |z|).
//
// Figures: FIG below is a copy of knowledge/figures/body.json (the means of 4082 men of the ANSUR II survey,
// Gordon et al. 2014, source `gordon-2014`); body.test.js checks that the copy is exact. Numbers marked
// "shape" are the artist's choices (how round a knee is, where the nose ends), not measurements; the gap
// between the brain and the top of the head has no source yet and says so in figures/body.json.
// The brain is not a figure: its size is the extent of the brain level's own built brain (BRAIN_UNITS, below).
import { smin, tubeSd } from './sdf.js';

export const FIG = {
  stature: 175.62, cervicaleHeight: 151.73, acromialHeight: 144.07, suprasternaleHeight: 143.86, chestHeight: 129.11,
  waistHeight: 105.65, iliocristaleHeight: 106.16, trochanterionHeight: 90.09, crotchHeight: 84.59, kneeHeight: 49.17, ankleHeight: 7.29,
  biacromialBreadth: 41.57, bideltoidBreadth: 51.04, chestBreadth: 28.94, chestDepth: 25.38, waistBreadth: 32.64, waistDepth: 23.78,
  hipBreadth: 34.57, buttockDepth: 24.58, headLength: 19.95, headBreadth: 15.43, bizygomaticBreadth: 14.26, tragionTopOfHead: 13.11,
  neckCircumference: 39.76, upperThighCircumference: 62.51, lowerThighCircumference: 40.93, calfCircumference: 39.23, ankleCircumference: 22.93,
  bicepsCircumference: 35.81, forearmCircumference: 31.01, wristCircumference: 17.59,
  upperArmLength: 33.52, forearmLength: 26.79, handLength: 19.33, handBreadth: 8.83, footLength: 27.12, footBreadth: 10.19, bimalleolarBreadth: 7.48,
  mentonSellionLength: 12.26, vertexToEye: 11.38, headHeight: 23.64,
  // no source (see figures/body.json, noSource)
  scalpSkullGap: 1.0, minGap: 0.5, armAbduction: 15,
};

// The brain level's built brain (kit/brain.js brainGeometry({ detail: 'low' }): the cortex and the cerebellum of the left hemisphere), in
// brain units: x front-back (front is -x), y up, z from the midline (0) to the left. The right hemisphere is its mirror in z. Measured
// (the cortex sets every side: frontal pole x, temporal lobe y lowest, frontal lobe y highest, occipital pole x highest, parietal z widest;
// the cerebellum lies inside); body.test.js measures it again and fails if brain.js changes it.
export const BRAIN_UNITS = { min: [-7.1223, -5.3959, 0], max: [6.9924, 4.4274, 5.6209] };
export const BRAIN_CM_PER_UNIT = 1.25;   // = HEMI_CM_PER_UNIT of kit/brain.js (checked by body.test.js)

const TAU = Math.PI * 2;
const hyp = (a, b) => Math.sqrt(a * a + b * b);
const sstep = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

// ellipsoid, axis-aligned (Inigo Quilez' bound: k0 (k0 - 1) / k1)
function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1e-9;
  return k0 * (k0 - 1) / k1;
}

// The cranium: an ellipsoid at its middle; above it the exponent of the shape grows from 2 (the ellipsoid) to n (3 is boxier), and below it
// to nLow (2.6, the occiput stays full over the nape), over the next 40 % of its half height: the same length, breadth and top, but the sides stay near their full width up to the dome, as a skull does (a
// plain ellipsoid narrows too early and the brain, which is widest 5 cm under the top, would touch the skin: step 6c1).
// Distance to first order, (f - 1) / |grad f| (the change of the exponent with height is left out of the gradient).
function vault(x, y, z, cx, cy, cz, rx, ry, rz, n, nLow) {
  const ux = Math.abs(x - cx) / rx, uy = Math.abs(y - cy) / ry, uz = Math.abs(z - cz) / rz;
  const e = y > cy ? 2 + (n - 2) * sstep((y - cy) / (0.4 * ry)) : 2 + (nLow - 2) * sstep((cy - y) / (0.4 * ry));
  const f = Math.pow(Math.pow(ux, e) + Math.pow(uy, e) + Math.pow(uz, e), 1 / e) || 1e-9, k = Math.pow(f, 1 - e);
  const gx = k * Math.pow(ux, e - 1) / rx, gy = k * Math.pow(uy, e - 1) / ry, gz = k * Math.pow(uz, e - 1) / rz;
  return (f - 1) / (Math.hypot(gx, gy, gz) || 1e-9);
}

// ellipsoid with one long axis along the unit vector u = (0, uy, uz) in the y-z plane (a hand), its width along x and its thickness across
function ellipsoidAlong(x, y, z, c, uy, uz, ru, rv, rw) {
  const dx = x - c[0], dy = y - c[1], dz = z - c[2];
  const pu = (dy * uy + dz * uz) / ru, pv = dx / rv, pw = (-dy * uz + dz * uy) / rw;
  const k0 = Math.sqrt(pu * pu + pv * pv + pw * pw);
  const k1 = Math.sqrt((pu / ru) ** 2 + (pv / rv) ** 2 + (pw / rw) ** 2) || 1e-9;
  return k0 * (k0 - 1) / k1;
}

// the trunk: elliptic cross-sections stacked in y; each knot [y, cx, front half-depth, back half-depth, half-width]
function trunkParams(knots, y, out) {
  let i = 0;
  while (i < knots.length - 2 && y > knots[i + 1][0]) i++;
  const a = knots[i], b = knots[i + 1];
  const t = sstep((y - a[0]) / (b[0] - a[0]));
  for (let j = 0; j < 4; j++) out[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * t;
  return out;
}

// Positions of the joints and landmarks, and the pieces of the outline, in cm. params: { stature } scales the whole body.
export function bodyFrame(params = {}) {
  const s = (params.stature ?? FIG.stature) / FIG.stature;
  const F = Object.fromEntries(Object.entries(FIG).map(([k, v]) => [k, k === 'armAbduction' ? v : v * s]));
  const stature = F.stature;
  const ab = FIG.armAbduction * Math.PI / 180;
  const dy = -Math.cos(ab), dz = Math.sin(ab);   // the arm's direction, for the +z arm

  // the arm: the acromion (shoulder point) sits 3.8 cm up the arm's axis from the joint centre and 2.8 cm lateral to the axis (shape)
  const acromion = [0, F.acromialHeight, F.biacromialBreadth / 2];
  const P0 = [0, acromion[1] + 3.8 * s * dy, acromion[2] + 3.8 * s * dz - 2.8 * s];
  // distance along the axis from the joint centre to the elbow, so that acromion to radiale is the surveyed upper arm length:
  // acromion - P0 = -3.8 s d + 2.8 s zhat, so with u = t + 3.8 s:  u^2 - 2 (2.8 s) dz u + (2.8 s)^2 = L^2
  const oz = 2.8 * s, L = F.upperArmLength, c1 = 2 * oz * dz, c0 = oz * oz - L * L;
  const tElbow = (c1 + Math.sqrt(c1 * c1 - 4 * c0)) / 2 - 3.8 * s;
  const along = (p, t) => [p[0], p[1] + dy * t, p[2] + dz * t];
  const elbow = along(P0, tElbow);
  const wrist = along(elbow, F.forearmLength);
  const fingertip = along(wrist, F.handLength);

  // the leg: hip joint centre at the height of the top of the greater trochanter, knee at the outer knee bone, ankle at the outer ankle bone
  const hip = [0, F.trochanterionHeight, 8.0 * s], knee = [0.3 * s, F.kneeHeight, 7.6 * s], ankle = [0.4 * s, F.ankleHeight + 1.2 * s, 7.2 * s];

  // the head: its length (brow to back) and breadth are the skull's; the chin is the head height below the top of the head
  const vertex = [0.45 * s, stature, 0];
  const headTop = stature, chinY = stature - F.headHeight;
  const crSize = [F.headLength / 2, 8.0 * s, F.headBreadth / 2];   // the cranium's half sizes (the height is shape: a dome 8 cm tall, its top at the top of the head)
  const crown = [vertex[0], headTop - crSize[1], 0];

  // the brain's box: the built brain's extent (BRAIN_UNITS, both hemispheres), its top F.scalpSkullGap under the top of the head, its middle
  // above the middle of the cranium's front-back extent. It grows with the stature like the head.
  const cmu = BRAIN_CM_PER_UNIT * s, bu = BRAIN_UNITS;
  const brainSize = [(bu.max[0] - bu.min[0]) * cmu, (bu.max[1] - bu.min[1]) * cmu, 2 * bu.max[2] * cmu];
  const brain = { center: [crown[0], headTop - F.scalpSkullGap - brainSize[1] / 2, 0], size: brainSize, cmPerUnit: cmu };

  const pieces = {
    // [y, cx, front half-depth, back half-depth, half-width]
    trunk: [
      [84.0 * s, 0.3 * s, 9.5 * s, 12.6 * s, 14.6 * s],
      [F.trochanterionHeight + 1.5 * s, 0.3 * s, F.buttockDepth * 0.43, F.buttockDepth * 0.57, F.hipBreadth / 2 - 0.9 * s],
      [F.waistHeight, -0.4 * s, F.waistDepth * 0.53, F.waistDepth * 0.47, F.waistBreadth / 2],
      [F.chestHeight, -0.6 * s, F.chestDepth * 0.54, F.chestDepth * 0.46, F.chestBreadth / 2],
      [F.suprasternaleHeight, 0.0, 8.2 * s, 9.2 * s, 12.2 * s],
      [stature * 0.85, 1.2 * s, 6.0 * s, 7.0 * s, 8.5 * s],
    ],
    trunkY: [84.0 * s, stature * 0.85],
    neck: { P: [2.8 * s, F.cervicaleHeight - 6 * s, 0, 2.9 * s, F.cervicaleHeight, 0, 2.9 * s, F.cervicaleHeight + 6 * s, 0], R: [F.neckCircumference / TAU * 1.04, F.neckCircumference / TAU, F.neckCircumference / TAU * 0.98] },
    shoulder: { P: [0.8 * s, 143.5 * s, 0, 0.4 * s, 141.6 * s, 10 * s, 0, 139.5 * s, 18.5 * s], R: [5.5 * s, 4.8 * s, 4.6 * s] },
    arm: {
      // joint centre, deltoid, biceps, elbow, forearm bulge, wrist
      P: [...P0, ...along(P0, 7 * s), ...along(P0, 0.5 * tElbow), ...elbow, ...along(elbow, 8 * s), ...wrist],
      R: [5.0 * s, 5.5 * s, F.bicepsCircumference / TAU * 0.96, 4.3 * s, F.forearmCircumference / TAU * 0.96, F.wristCircumference / TAU],
    },
    hand: { c: along(wrist, F.handLength / 2), r: [F.handLength / 2, F.handBreadth / 2, 1.9 * s] },
    leg: {
      // buttock fold, mid thigh, above the knee, knee, calf, below the calf, ankle
      P: [0, F.crotchHeight + 2 * s, 8.0 * s, 0.1 * s, 68 * s, 7.9 * s, 0.2 * s, 54 * s, 7.7 * s, ...knee, 0.9 * s, 36 * s, 7.5 * s, 0.7 * s, 22 * s, 7.3 * s, ...ankle],
      R: [F.upperThighCircumference / TAU * 0.97, (F.upperThighCircumference + F.lowerThighCircumference) / 2 / TAU, F.lowerThighCircumference / TAU, 5.3 * s, F.calfCircumference / TAU, 4.3 * s, F.ankleCircumference / TAU],
    },
    foot: { c: [ankle[0] + 4.9 * s - F.footLength / 2, 3.8 * s, ankle[2]], r: [F.footLength / 2, 3.8 * s, F.footBreadth / 2] },
    cranium: { c: crown, r: crSize },
    face: { c: [vertex[0] - 4.9 * s, chinY + 6.7 * s, 0], r: [4.9 * s, 6.7 * s, F.bizygomaticBreadth / 2] },
    nose: { c: [vertex[0] - F.headLength / 2 - 1.2 * s, chinY + 8.0 * s, 0], r: [2.2 * s, 3.0 * s, 1.5 * s] },
    ear: { c: [vertex[0] + 0.3 * s, chinY + 10.0 * s, F.headBreadth / 2 + 0.3 * s], r: [1.9 * s, 3.2 * s, 0.9 * s] },
  };

  return {
    scale: s, figures: F, stature,
    vertex, chin: [pieces.face.c[0], chinY, 0], crown,
    landmarks: {
      acromion, shoulder: P0, elbow, wrist, fingertip, hip, knee, ankle,
      trochanter: [0, F.trochanterionHeight, F.hipBreadth / 2], outerKnee: [knee[0], F.kneeHeight, knee[2] + 5.3 * s], outerAnkle: [ankle[0], F.ankleHeight, ankle[2] + 3.7 * s],
      sole: [pieces.foot.c[0], 0, ankle[2]],
    },
    arm: { dir: [0, dy, dz], abductionDeg: FIG.armAbduction },
    head: { cranium: pieces.cranium, face: pieces.face },
    brain,
    pieces,
  };
}

// The signed distance (negative inside) from (x, y, z) to the body outline, in cm. frame = bodyFrame(...). Symmetric in z.
export function bodySd(x, y, z, frame) {
  const P = frame.pieces, s = frame.scale, az = z < 0 ? -z : z;
  const hd = P.cranium, fc = P.face;
  // the head
  let d = vault(x, y, az, hd.c[0], hd.c[1], hd.c[2], hd.r[0], hd.r[1], hd.r[2], 3, 2.6);
  d = smin(d, ellipsoid(x, y, az, fc.c[0], fc.c[1], fc.c[2], fc.r[0], fc.r[1], fc.r[2]), 2.2 * s);
  d = smin(d, ellipsoid(x, y, az, P.nose.c[0], P.nose.c[1], P.nose.c[2], P.nose.r[0], P.nose.r[1], P.nose.r[2]), 0.8 * s);
  d = smin(d, ellipsoid(x, y, az, P.ear.c[0], P.ear.c[1], P.ear.c[2], P.ear.r[0], P.ear.r[1], P.ear.r[2]), 0.6 * s);
  // the neck and the shoulders
  d = smin(d, tubeSd(x, y, az, P.neck.P, P.neck.R), 2.2 * s);
  // the trunk (stacked ellipses, flatter at the back) and the shoulder line
  let tr = trunkSd(x, y, az, P);
  tr = smin(tr, tubeSd(x, y, az, P.shoulder.P, P.shoulder.R), 3.0 * s);
  d = smin(d, tr, 2.5 * s);
  // the legs, then the feet
  let leg = tubeSd(x, y, az, P.leg.P, P.leg.R);
  const fo = P.foot;
  leg = smin(leg, ellipsoid(x, y, az, fo.c[0], fo.c[1], fo.c[2], fo.r[0], fo.r[1], fo.r[2]), 1.2 * s);
  d = smin(d, leg, 3.0 * s);
  // the arm, then the hand
  let arm = tubeSd(x, y, az, P.arm.P, P.arm.R);
  const h = P.hand, ad = frame.arm.dir;
  arm = smin(arm, ellipsoidAlong(x, y, az, h.c, ad[1], ad[2], h.r[0], h.r[1], h.r[2]), 0.8 * s);
  return smin(d, arm, 1.0 * s);
}

const _tp = [0, 0, 0, 0];
function trunkSd(x, y, az, P) {
  const [y0, y1] = P.trunkY;
  const yc = y < y0 ? y0 : y > y1 ? y1 : y;
  const [cx, f, b, w] = trunkParams(P.trunk, yc, _tp);
  const dx = x - cx, ax = dx < 0 ? f : b;
  const k = hyp(dx / ax, az / w);
  const sd2 = (k - 1) * Math.min(ax, w);
  const ex = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;   // beyond the ends: round the end off
  // inside the ends, only the cross-section matters; beyond them, the distance to the end ring
  if (ex === 0) return sd2;
  const e = Math.max(sd2, 0);
  return Math.sqrt(e * e + ex * ex);
}

// Where the brain sits: the centre and size (x = front-back, y = height, z = left-right) of the box the brain fills, in cm, in the body's axes,
// and the same as a bounding box. The brain fills the box like an ellipsoid: its corners and edges are empty (in life, too).
export function headFrame(frame) {
  const { center, size } = frame.brain;
  return {
    center: [...center], size: [...size],
    min: [center[0] - size[0] / 2, center[1] - size[1] / 2, center[2] - size[2] / 2],
    max: [center[0] + size[0] / 2, center[1] + size[1] / 2, center[2] + size[2] / 2],
    minGap: frame.figures.minGap,
  };
}

// Where the brain level's origin is in the body, in cm: the centre of the brain's box (BRAIN_UNITS, both hemispheres) lands on
// headFrame(frame).center. A point p (brain units) of the left hemisphere is at brainAnchor + p * frame.brain.cmPerUnit; the right
// hemisphere is the same with z negated.
export function brainAnchor(frame) {
  const { center, cmPerUnit } = frame.brain, bu = BRAIN_UNITS;
  return [center[0] - (bu.min[0] + bu.max[0]) / 2 * cmPerUnit, center[1] - (bu.min[1] + bu.max[1]) / 2 * cmPerUnit, center[2]];
}
