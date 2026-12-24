// The assembly: the body's joints, landmarks and pieces (bodyFrame), the whole field (bodySd), the skin's front beside the eye.
// Frame: cm, body axes (y up, front -x, left +z, feet at y = 0); negative inside, symmetric in z.
// Tests: index.test.js (the whole outline), and every region's test file.
import { smin, tubeSd } from '../sdf.js';
import { FIG, ANGLES } from './figures.js';
import { TAU, smax, ellipsoid, sstep } from './math.js';
import { BRAIN_CM_PER_UNIT, BRAIN_UNITS, headCover, headSd, neckMuscleSd } from './head.js';
import { EAR_C, EAR_TILT } from './face.js';
import { handPiece, handSd } from './hand.js';
import { armPiece, deltoidSd, armSd, ARM_FADE, ARM_FADE_A0, ARM_FADE_LEN, armBlendAt } from './arm.js';
import { footPiece, FOOT_TOP, FOOT_FADE, footSd } from './foot.js';
import { LEG_ROWS, LEG_SOLIDS, LEG_CARVES, LEG_ACHILLES, LEG_Y_TOP, LEG_Y_END, legSd } from './leg.js';
import { torsoPiece, trunkOnly } from './torso.js';

// Positions of the joints and landmarks, and the pieces of the outline, in cm. params: { stature } scales the whole body.
export function bodyFrame(params = {}) {
  const s = (params.stature ?? FIG.stature) / FIG.stature;
  const F = Object.fromEntries(Object.entries(FIG).map(([k, v]) => [k, ANGLES.has(k) ? v : v * s]));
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
  const x0 = vertex[0], T = stature;
  const headTop = stature, chinY = stature - F.headHeight;

  // the brain's box: the built brain's extent (BRAIN_UNITS, both hemispheres). The head is built round it (step 6s6): its top is the covering over the
  // top (scalp, parietal bone, CSF layer) under the top of the head, and its front is the covering over the front behind where the ANSUR head length
  // puts the brow (half the head length in front of the vertex). The back of the head is then where the brain's back and its covering put it: the head
  // is a little longer than the survey's mean. It grows with the stature like the head.
  const cmu = BRAIN_CM_PER_UNIT * s, bu = BRAIN_UNITS, cover = headCover(F);
  const brainSize = [(bu.max[0] - bu.min[0]) * cmu, (bu.max[1] - bu.min[1]) * cmu, 2 * bu.max[2] * cmu];
  const brain = {
    center: [x0 - F.headLength / 2 + cover.front + brainSize[0] / 2, headTop - cover.top - brainSize[1] / 2, 0],
    size: brainSize, cmPerUnit: cmu, cover, half: brainSize.map(v => v / 2),
  };

  const pieces = {
    torso: torsoPiece(F, s),
    // the shoulder girdle: trapezius from the neck to the acromion (its top at acromialHeight), a tube [x, y, z] with radii
    trapezius: { P: [2.4 * s, F.cervicaleHeight - 5.2 * s, 4.2 * s, 1.5 * s, F.acromialHeight + 0.4 * s, 11.5 * s, 0.7 * s, F.acromialHeight - 3.0 * s, acromion[2] - 0.8 * s], R: [3.4 * s, 3.4 * s, 3.0 * s] },
    clavicle: { P: [-5.4 * s, F.suprasternaleHeight - 0.4 * s, 2.6 * s, -5.0 * s, F.suprasternaleHeight - 0.2 * s, 6.5 * s, -3.4 * s, F.acromialHeight - 0.2 * s, 11.0 * s, -2.3 * s, F.acromialHeight - 0.1 * s, 15.5 * s, -1.2 * s, F.acromialHeight - 0.5 * s, acromion[2] - 1.2 * s], R: [0.9 * s, 1.0 * s, 1.0 * s, 0.9 * s, 0.8 * s] },   // S-shaped: convex forward over its inner two thirds, concave over the outer third
    // the soft slope from the collarbone's top up to the trapezius (the border of the muscle): the collarbone's path moved up and back, thinner; without it the collarbone's top and the trapezius left a flat ledge between them (6s10)
    clavSlope: { P: [-3.8 * s, F.suprasternaleHeight + 0.5 * s, 2.6 * s, -3.6 * s, F.suprasternaleHeight + 0.8 * s, 6.5 * s, -2.1 * s, F.acromialHeight + 0.9 * s, 11.0 * s, -1.0 * s, F.acromialHeight + 0.7 * s, 15.5 * s, 0.0 * s, F.acromialHeight + 0.1 * s, acromion[2] - 1.2 * s], R: [1.0 * s, 1.0 * s, 1.0 * s, 1.0 * s, 0.9 * s] },
    sternocleidomastoid: { P: [x0 + 2.9 * s, stature - 16.6 * s, 5.0 * s, 0.4 * s, F.suprasternaleHeight + 2.0 * s, 3.0 * s, -4.6 * s, F.suprasternaleHeight - 0.2 * s, 1.8 * s], R: [1.2 * s, 1.35 * s, 1.1 * s] },
    // the laryngeal prominence (6s28; shape, no source gives its size): the two plates of the thyroid cartilage meet in a V that points forward, so from the front it is a soft ridge, wider at the
    // top (the notch between the plates) and running down to a point in the midline; in profile only a slight angle at the top that fades into the neck's line below. Two tubes (the plates' ridges), mirrored in z.
    adam: { P: [x0 - 3.45, stature - 25.8 * s, 1.3 * s, x0 - 3.7, stature - 26.5 * s, 0, x0 - 4.0, stature - 27.9 * s, 0], R: [0.75 * s, 1.0 * s, 0.5 * s] },
    neck: { P: [2.9 * s, F.cervicaleHeight - 7 * s, 0, 2.2 * s, F.cervicaleHeight, 0, 1.4 * s, F.cervicaleHeight + 6 * s, 0], R: [F.neckCircumference / TAU * 1.055, F.neckCircumference / TAU * 0.975, F.neckCircumference / TAU * 0.93] },
    arm: armPiece(P0, [0, dy, dz], tElbow, F, s),   // the loft with the bones and the muscles (its deltoid is united with the shoulder girdle, in bodySd)
    hand: handPiece(wrist, [0, dy, dz], F, s),
    leg: { s, rows: LEG_ROWS, solids: LEG_SOLIDS, carves: LEG_CARVES, achilles: LEG_ACHILLES, yTop: LEG_Y_TOP * s, yEnd: LEG_Y_END * s },   // built for the mean man, evaluated by legSd at the point taken into his frame
    foot: footPiece(ankle, F, s),
    cranium: { c: brain.center },   // the skull and scalp: HEAD_SH (radius by direction) round the middle of the brain's box
    // the face is built in face field (faceField above), in the mean man's frame; the pieces here are the ear's size and place for the landmarks
    ear: { c: [EAR_C[0] * s, EAR_C[1] * s, EAR_C[2] * s], r: [F.earBreadth / 2, F.earLength / 2, 0.85 * s], tilt: EAR_TILT },
  };

  return {
    scale: s, figures: F, stature,
    vertex, chin: [x0 - 5.0 * s, chinY, 0],   // under the middle of the jaw (the chin itself is at x0 - 8.5 s, the front of the face)
    landmarks: {
      acromion, shoulder: P0, elbow, wrist, fingertip, hip, knee, ankle,
      trochanter: [0, F.trochanterionHeight, F.hipBreadth / 2], outerKnee: [knee[0], F.kneeHeight, knee[2] + 5.3 * s], outerAnkle: [ankle[0], F.ankleHeight, ankle[2] + 3.7 * s],
      sole: [pieces.foot.heelX - 11 * s, 0, ankle[2] + 2.9 * s], heel: [pieces.foot.heelX, 0, ankle[2]], toe: [pieces.foot.heelX - F.footLength, 0, ankle[2]],
    },
    arm: { dir: [0, dy, dz], abductionDeg: FIG.armAbduction },
    head: { cranium: pieces.cranium },
    brain,
    pieces,
  };
}
// The signed distance (negative inside) from (x, y, z) to the body outline, in cm. frame = bodyFrame(...). Symmetric in z.
// 6s21: the slot between the thighs under the crotch, carved on the finished body (below y 88, so the hips and buttocks are untouched): an ellipsoid [x, y, rx, ry, rz, blend, bend] about the midline, 1.42 cm
// half width at its widest (y 76.5) and its top at y 84.8, so the gap's top is a round arch (0.7 cm half width 1 cm under the roof, 1.0 at 2 cm) and its sides open as a narrow inverted V; `bend` lifts the roof
// toward the front and the back (0.016 cm per cm squared: 85.2 at x -8) so the tunnel is an arch along x, not a flat ceiling. The torso's own carve under the pelvis is the first (it was alone before: its dome made
// the roof a ridge along x, 84.2 at the middle, and the cusp)
const CROTCH_SLOT = [1.0, 76.5, 20.0, 8.2, 1.42, 0.8, 0.016];
export function bodySd(x, y, z, frame) {
  const P = frame.pieces, s = frame.scale, az = z < 0 ? -z : z;
  // the head and the neck (above the chin's reach)
  let d = y > frame.stature - 30 * s ? headSd(x, y, az, P, frame, s) : 1e9;
  d = smin(d, tubeSd(x, y, az, P.neck.P, P.neck.R), 0.9 * s);   // (a narrow blend: the line under the jaw stays)
  if (y < frame.stature - 14 * s) d = smin(d, neckMuscleSd(x, y, az, P), 1.4 * s);
  if (y < frame.stature - 22 * s && y > frame.stature - 32 * s) d = smin(d, tubeSd(x, y, az, P.adam.P, P.adam.R), 1.2 * s);
  // the torso (core and surface anatomy), the buttocks, then the shoulder girdle
  let tr = y < frame.figures.cervicaleHeight + 10 * s ? trunkOnly(x, y, az, P) : 1e9;
  if (y > 125 * s && y < frame.stature - 10 * s) {
    tr = smin(tr, tubeSd(x, y, az, P.trapezius.P, P.trapezius.R), 4.0 * s);
    tr = smin(tr, tubeSd(x, y, az, P.clavSlope.P, P.clavSlope.R), 1.6 * s);
    tr = smin(tr, tubeSd(x, y, az, P.clavicle.P, P.clavicle.R), 2.2 * s);
  }
  if (y > 112 * s && y < frame.stature - 10 * s) tr = smin(tr, deltoidSd(x, y, az, P.arm), 2.8 * s);   // the deltoid: a cap over the shoulder joint, joined to the girdle and the chest
  d = smin(d, tr, 2.5 * s);
  // the legs, then the feet (heel, arch, ball, toes, ankle bones)
  let leg = legSd(x, y, az, s);
  if (y < (FOOT_TOP + FOOT_FADE + 2) * s) {
    leg = smin(leg, footSd(x, y, az, P.foot, s), 1.2 * s);   // (6s13: the sweep from the shin into the instep is in the leg's lowest rows, not in a wide blend: a wide blend also fattened the sides of the ankle)
    // the hollows either side of the Achilles tendon, above the heel (shallow: a carve with a wide blend; its reach ends well below FOOT_TOP)
    if (y < 15 * s) for (const h of P.foot.hollows) leg = smax(leg, -ellipsoid(P.foot.heelX - x, y, Math.abs(az - P.foot.z0), h[0], h[1], h[2], h[3], h[4], h[5]), 2.4 * s);
  }
  d = smin(d, leg, 4.5 * s);
  if (y < 88 * s) d = smax(d, -ellipsoid(x, y - CROTCH_SLOT[6] * (x / s - CROTCH_SLOT[0]) ** 2 * s, az, CROTCH_SLOT[0] * s, CROTCH_SLOT[1] * s, 0, CROTCH_SLOT[2] * s, CROTCH_SLOT[3] * s, CROTCH_SLOT[4] * s), CROTCH_SLOT[5] * s);
  // the arm, then the hand (palm, thumb, four fingers)
  let arm = armSd(x, y, az, P.arm);
  if (y < P.hand.yTop) {
    // 6s24: the arm's field beyond the wrist (its end cap, in the hand) is faded out from 4 cm before the wrist over 6 cm: the union of two surfaces that nearly coincide stands out by a quarter of the
    // blend (0.4 cm), which was a ridge across the back of the wrist above the plate
    const H = P.hand, aw = ((y - H.o[1]) * H.u[1] + (az - H.o[2]) * H.u[2]) / s;
    arm = smin(arm + ARM_FADE * s * sstep((aw - ARM_FADE_A0) / ARM_FADE_LEN), handSd(x, y, az, H), 1.6 * s);
  }
  return smin(d, arm, armBlendAt(y, az, P.arm, s) * s);
}
// The x of the skin's front beside the eye, in the mean man's frame (cm): the first point along +x from in front of the face that is inside the skin. The rim of the lids at the inner corner (kit/eye.js) lies on it.
export function skinFrontX(y, z, frame) {
  const s = frame.scale, at = x => bodySd(x * s, y * s, z * s, frame);
  let x = -13; while (x < -4 && at(x + 0.05) >= 0) x += 0.05;
  let lo = x, hi = x + 0.05; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (at(m) < 0) hi = m; else lo = m; }
  return hi;
}
