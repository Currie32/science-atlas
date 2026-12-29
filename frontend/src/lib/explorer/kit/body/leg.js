// The leg from the buttock fold to the ankle: loft of sections, muscles, bones, hollows (legSd).
// Frame: cm in the mean man's frame (legSd takes the body's scale s), the leg at +z, front -x.
// Tests: leg.test.js.
import { smin, tubeSd } from '../sdf.js';
import { ellipsoid, curveRows, superEllipse2, smax } from './math.js';

// ---- the leg (step 6s9) ----
// The leg from the buttock fold to the ankle is built for the mean man (FIG) in his frame and evaluated at the point taken into it (the stature's scale about
// the feet), like the face; every number below is in cm. It is a loft of sections along the height (each section two half ellipses across, sharing the
// front-back depth at the apex, so the inner side can be flatter than the outer), with the bones and the muscles added as ellipsoids united with it (smin) and
// the hollows carved out (smax), as the arm is. The joints are the surveyed ones (FIG: hip at the trochanter's height, the kneecap's middle at kneeHeight,
// the ankle); the circumferences of the upper thigh (under the buttock fold), the lower thigh, the calf and the ankle are surveyed (ANSUR II) and leg.test.js
// measures them on the skin. Every other number is shape: a lean adult man's leg from the bones and muscles:
//  - the thigh: the quadriceps in front (the rectus femoris down the middle, the vastus lateralis broad on the outside, the vastus medialis a teardrop above the
//    inner knee; 6s55: they end above the joint, the rectus running out into a thin tendon, so the thigh does not hang over the kneecap), the adductors filling the inner thigh high up, the iliotibial band a groove down the outside, the
//    hamstrings behind (the biceps femoris outside, the semitendinosus and the semimembranosus inside) parting above the knee;
//  - the knee: the kneecap a low rounded shield, the patellar tendon below it down to the tibial tuberosity with a soft pad and a very shallow hollow on each side, the head of the fibula a
//    knob on the outer side below the joint, the hollow behind the knee (the popliteal fossa) between the hamstring tendons;
//  - the calf: the two heads of the gastrocnemius (the inner lower and bigger), the soleus (in the loft's rows since 6s52: its ellipsoids ended in a step above the ankle) showing at the sides below them, the belly narrowing into the Achilles
//    tendon (a cord; its hollows each side, behind the ankle bones, are the foot's: a hollow beside the calf's bulge higher up makes a surface that a ray from the leg's axis crosses twice, which the ankle test of leg.test.js reads as a ring); in front the shin's sharp edge (the tibial crest) with the tibialis anterior on its outer side.
// A section: [height, inner edge z, z of the apex (the deepest front to back), outer edge z, front x, back x, exponent]. z is across (the leg at +z), x front-back
// (the front is -x). The legs' axis runs from the hip (z 8.0) through the knee (z 7.6) to the ankle (z 7.2).
export const LEG_ROWS = [
  // 6s52: the outline from the front is shape (no measured widths or depths of men's thighs, calves and ankles were found): the girths are the surveyed ones, the section is fitted to the reference photos:
  // wide across and shallower front to back in the thigh, narrow at the knee, the calf swelling below it, a slim ankle deeper from the side than across
  // 6s55: the rows from 45 to 60 are fuller at the front and squarer (exponent up to 2.85) so the knee is a rounded block in front, not a wedge; the girth at 52.5 stays the surveyed one (40.86 against 40.93)
  // 6s54: the back of the rows from 83.5 to 97 is low (the thigh's line), under the gluteal mass of torso.js, which gives the buttock its shape.
  // 6s15: the leg runs on above the buttock's fullest part (y 89) inside the trunk and its section shrinks as 1 - t^2 (t = the height over y 89 in 14 cm) to a speck at y 103, so its top is never
  // on the skin and its blend with the trunk fades smoothly.
  [103, 7.0, 8.26, 8.8, 0.74, 2.06, 2.3], [101, 6.2, 9.0, 10.5, -1.52, 4.32, 2.3], [99, 5.1, 9.0, 12.37, -3.99, 6.79, 2.3], [97, 4.4, 9.0, 13.89, -6.01, 8.81, 2.3],
  [95, 3.7, 9.0, 15.08, -7.58, 9.2, 2.3], [93, 2.8, 9.0, 15.92, -8.7, 9.9, 2.3], [91, 1.4, 9.0, 16.43, -9.38, 10.4, 2.3],
  // 6s21: the inner thighs part in an inverted V that opens steadily from the crotch (the narrowest gap across the midline: 1.6 cm at y 82, 2.8 at 74, 3.5 at 66, 4.0 at 60). The inner edge (2nd number) is the loft's own; the torso's blend (to y 77), the adductors and the inner hamstring bulk also pull the surface in, so the rows are fitted
  // against the gap measured on the skin (leg.test.js, 6s21). The outer edge is a little wider from y 81 to 72 to keep the upper thigh's girth (the inner wall moved out).
  [89, 0.0, 8.8, 16.6, -9.6, 10.8, 2.3], [86, 0.4, 8.7, 16.6, -9.8, 11.0, 2.3], [83.5, 0.9, 8.7, 16.7, -10.0, 11.6, 2.3], [81, 1.066, 8.65, 16.94, -10.097, 11.391, 2.3], [78, 1.079, 8.55, 17.166, -9.935, 10.964, 2.3], [75, 1.267, 8.45, 17.221, -9.602, 10.366, 2.3], [72, 1.761, 8.4, 17.15, -9.079, 9.516, 2.3], [68, 2.57, 8.25, 16.888, -8.189, 8.032, 2.3], [64, 2.896, 8.1, 16.339, -7.191, 6.46, 2.3], [60, 2.736, 7.95, 15.409, -6.4, 5.75, 2.3], [57, 2.45, 7.85, 14.5, -6.25, 5.75, 2.3],
  [55, 2.45, 7.8, 13.8, -6.1, 5.8, 2.35], [51, 2.7, 7.7, 12.55, -5.75, 5.65, 2.7],
  [48, 2.7, 7.6, 12.42, -5.6, 5.8, 2.85], [45, 2.515, 7.6, 12.362, -5.096, 5.662, 2.6],
  [41, 2.556, 7.6, 12.263, -4.709, 6.261, 2.2], [38, 2.399, 7.6, 12.574, -4.83, 6.698, 2.2], [36, 2.193, 7.6, 12.736, -4.757, 6.676, 2.2], [33, 1.938, 7.5, 12.871, -4.542, 6.101, 2.2], [29, 2.311, 7.45, 12.474, -4.214, 5.395, 2.2],
  // 6s13: the leg's lowest rows are not a pipe that runs on to y 2 inside the foot: the back stays in line with the Achilles, and from y 11 down the front runs forward and down (the front of the shin
  // curving into the instep in one long concave sweep); under y 7 these rows are inside the foot
  [26, 2.921, 7.4, 11.988, -4.007, 4.965, 2.2], [23, 3.402, 7.35, 11.492, -3.917, 4.155, 2.2], [20, 3.716, 7.3, 11.14, -3.991, 3.535, 2.2], [17, 3.852, 7.25, 10.889, -4.1, 3.3, 2.2], [14, 3.896, 7.2, 10.657, -4, 3.2, 2.2],
  [11, 4.095, 7.2, 10.404, -4.4, 3, 2.2], [8.5, 3.9, 7.2, 10.55, -5.0, 3.1, 2.2], [6.5, 3.6, 7.1, 10.8, -6.4, 3.4, 2.2], [5, 3.4, 7.1, 10.9, -7.0, 3.6, 2.2], [2, 3.5, 7.1, 10.7, -7.0, 3.0, 2.2],
];
export const LEG_Y_TOP = 103, LEG_Y_END = 2;
// ellipsoids [x, y, z, half sizes x, y, z, blend, tilt]: the tilt turns the long axis in the z-y plane (a positive angle moves its top toward +z, the outside) and in the
// x-y plane (tx positive: its top toward +x, the back)
const legEl = (x, y, z, rx, ry, rz, k, tz = 0, tx = 0) => ({ c: [x, y, z], r: [rx, ry, rz], k, tz: tz * Math.PI / 180, tx: tx * Math.PI / 180, ct: [Math.cos(tz * Math.PI / 180), Math.sin(tz * Math.PI / 180), Math.cos(tx * Math.PI / 180), Math.sin(tx * Math.PI / 180)] });
function legEllSd(x, y, z, e) {
  let dx = x - e.c[0], dy = y - e.c[1], dz = z - e.c[2];
  if (e.tz) { const a = dz * e.ct[0] - dy * e.ct[1]; dy = dz * e.ct[1] + dy * e.ct[0]; dz = a; }
  if (e.tx) { const a = dx * e.ct[2] - dy * e.ct[3]; dy = dx * e.ct[3] + dy * e.ct[2]; dx = a; }
  return ellipsoid(dx, dy, dz, 0, 0, 0, e.r[0], e.r[1], e.r[2]);
}
const _lr = [0, 0, 0, 0, 0, 0];
const LEG_CURVE = curveRows([...LEG_ROWS].sort((a, b) => a[0] - b[0]));   // (rows from the foot up)
// a muscle or a bone knob placed on the loft's surface: side F (front), B (back), I (inner) or O (outer); at height y, across (z for F and B, x for I and O) at `at`,
// the ellipsoid standing out of the loft by `prot` cm at its middle
function legOn(side, y, at, rx, ry, rz, k, prot, tz = 0, tx = 0) {
  let o = _lr; LEG_CURVE(y, _lr); const k0 = side === 'F' ? 3 : side === 'B' ? 4 : side === 'O' ? 2 : 0, h = 0.7 * ry;
  const e1 = LEG_CURVE(y + h, _lr)[k0], e0 = LEG_CURVE(y - h, _lr)[k0], tilt = Math.atan2(e1 - e0, 2 * h) * 180 / Math.PI;   // the muscle follows the loft's own slope
  if (k0 === 3 || k0 === 4) tx += tilt; else tz += tilt;
  LEG_CURVE(y, _lr); o = _lr;
  // where the loft's surface is at that place across (the section's two half ellipses)
  const q = (t, n) => Math.pow(1 - Math.pow(Math.min(Math.abs(t), 0.97), n), 1 / n), xm = (o[3] + o[4]) / 2, rq = (o[4] - o[3]) / 2, n = o[5];
  let c;
  if (side === 'F' || side === 'B') { const du = at - o[1], ru = du < 0 ? o[1] - o[0] : o[2] - o[1], xs = side === 'F' ? xm - rq * q(du / ru, n) : xm + rq * q(du / ru, n); c = [side === 'F' ? xs - prot + rx : xs + prot - rx, y, at]; }
  else { const dq = (at - xm) / rq, zs = side === 'O' ? o[1] + (o[2] - o[1]) * q(dq, n) : o[1] - (o[1] - o[0]) * q(dq, n); c = [at, y, side === 'O' ? zs + prot - rz : zs - prot + rz]; }
  return legEl(c[0], c[1], c[2], rx, ry, rz, k, tz, tx);
}
// a hollow cut into the loft's surface (a groove or a crease), `depth` cm deep at its middle: the same placement, from outside
const legCut = (side, y, at, rx, ry, rz, k, depth, tz = 0, tx = 0) => legOn(side, y, at, rx, ry, rz, k, 2 * (side === 'F' || side === 'B' ? rx : rz) - depth, tz, tx);
export const LEG_SOLIDS = [
  // the thigh, in front: the rectus femoris down the middle (ends at about 57), the vastus lateralis (broad, outer, ends at about 54), the vastus medialis (a teardrop low on the inner side, lower than the lateralis) and the
  // quadriceps tendon, a thin flat strip down to the kneecap (6s55)
  legOn('F', 69, 8.3, 2.6, 11.5, 3.0, 3.5, 1.4), legOn('F', 65.5, 11.0, 3.4, 11, 3.4, 3.5, 1.7), legOn('F', 55.5, 5.0, 2.4, 4.6, 2.4, 2.6, 1.15, 14), legOn('F', 55.5, 7.8, 1.2, 5.0, 1.8, 1.8, 0.3),
  // the adductors fill the inner thigh high up (the sartorius, a diagonal ridge, is left out: its pointed ends left tick marks near the groin); 6s21: sunk 1.5 cm deeper, so they no longer narrow the gap at y 77 to 84
  legOn('I', 75, -0.5, 6.5, 9.0, 3.0, 2.0, -1.2),
  // behind: the biceps femoris (outer) and the semitendinosus and semimembranosus (inner; 6s21: further out and broader, its ridge turned the surface 40 degrees per cm and it narrowed the gap between the thighs by up to 1 cm)
  legOn('B', 66, 11.4, 3.4, 14, 3.4, 3.5, 1.1), legOn('B', 66, 7.0, 4.2, 15, 5.0, 3.0, 0.9),
  // the hamstring tendons either side of the hollow behind the knee (6s21: broad low ridges, 3.2 cm across and 0.3 high)
  legOn('B', 52, 11.0, 1.6, 6.5, 2.0, 1.6, 0.3), legOn('B', 52, 4.8, 1.6, 6.5, 2.0, 1.6, 0.3),
  // the knee: the kneecap, the patellar tendon, the tibial tuberosity, the soft pads either side of the tendon (6s55), the head of the fibula, the two condyles of the thigh bone
  legOn('F', 49.4, 7.9, 2.4, 2.6, 2.8, 3.2, 0.55), legOn('F', 45.4, 7.9, 1.2, 3.2, 2.3, 2.4, 0.2), legOn('F', 42.8, 8.0, 1.3, 2.0, 1.6, 1.5, 0.5),
  legOn('F', 46.8, 5.4, 1.6, 2.8, 1.9, 2.8, 0.45), legOn('F', 46.8, 10.4, 1.6, 2.8, 1.9, 2.8, 0.45),
  legOn('O', 44.3, 0.5, 1.4, 1.5, 1.1, 1.0, 0.6), legOn('I', 49.0, 0.2, 3.4, 3.4, 1.5, 2.8, 0.25), legOn('O', 49.0, 0.8, 3.2, 3.4, 1.5, 2.8, 0.25),
  // the calf: the gastrocnemius' inner head (bigger, lower) and outer head (the soleus is in the rows below them)
  legOn('B', 35.5, 5.3, 3.4, 8.5, 2.9, 2.5, 1.0), legOn('B', 38.5, 10.3, 3.0, 8.0, 2.8, 2.5, 0.8),
  // the shin: the tibialis anterior on the outer side of the crest, the tibial crest (the front edge, on the inner side of the front)
  legOn('F', 30, 10.0, 1.8, 10, 1.9, 1.4, 0.7), legOn('F', 27, 6.6, 1.0, 15, 1.2, 1.4, 0.4, 5),
];
export const LEG_CARVES = [
  // the hollows beside the patellar tendon (6s21: shallower and narrower, the strip between them was a ridge turning 100 degrees per cm; 6s55: shallower again, with a 2.6 blend, they read as two dark dimples), the hollow and the crease behind the knee, the groove of the iliotibial band down the outside
  legCut('F', 44.6, 4.2, 2.0, 2.6, 1.6, 2.6, 0.05), legCut('F', 44.6, 11.6, 2.0, 2.6, 1.6, 2.6, 0.05), legCut('B', 48.6, 7.6, 1.6, 4.0, 1.6, 3.0, 0.4),
  legCut('O', 66, 1.5, 2.4, 14, 2.4, 2.0, 0.2),
  // the furrow between the gastrocnemius' heads (the fold under the buttock is the gluteal mass's own, torso.js, since 6s54; 6s52: the furrow at 60 cm between the hamstrings is gone; on the narrower loft its rounded end read as a hook-shaped crease on the back of the thigh)
  legCut('B', 37, 7.4, 1.0, 7, 1.2, 1.6, 0.2),
  // the hollows each side of the Achilles tendon above the heel: broad and shallow (the foot's own, behind the ankle bones, are below)
  legCut('B', 12.5, 4.6, 2.2, 6.5, 1.6, 2.0, 0.25, 6), legCut('B', 12.5, 9.8, 2.2, 6.5, 1.6, 2.0, 0.25, -6),
];
// the Achilles tendon: a cord from the gastrocnemius' end down to the heel's (the foot's own starts at y 17)
export const LEG_ACHILLES = { P: [3.7, 27.0, 7.4, 3.0, 21.0, 7.3, 2.7, 17.0, 7.2, 2.6, 12.0, 7.2, 2.45, 8.0, 7.2], R: [1.2, 1.1, 1.0, 1.05, 1.15] };
const END = 8, RAMP_FROM = 3;
const endRamp = q => { const u = q - RAMP_FROM; return u > 0 ? 0.15 * u * u * u : 0; };   // (cubic: no break in the slope or the curvature where it starts)
// the leg and the foot's meeting: the loft, the muscles and hollows, the tendon, in the mean man's frame; the point is (x, y, az) in the body's scale s
export function legSd(x, y, az, s) {
  const X = x / s, Y = y / s, Z = az / s;
  if (Y > LEG_Y_TOP + 6 || Y < -6 || Z > 24 || X < -16 || X > 16) return 1e9;
  const yc = Y < LEG_Y_END ? LEG_Y_END : Y > LEG_Y_TOP ? LEG_Y_TOP : Y, o = LEG_CURVE(yc, _lr);
  const ru = Z < o[1] ? o[1] - o[0] : o[2] - o[1], xm = (o[3] + o[4]) / 2, rq = (o[4] - o[3]) / 2;
  let d = superEllipse2(Z - o[1], X - xm, ru, rq, o[5]);
  const dy = Y < LEG_Y_END ? LEG_Y_END - Y : Y > LEG_Y_TOP ? Y - LEG_Y_TOP : 0;
  if (dy > 0) d = d > 0 ? Math.hypot(d, dy) : Math.max(d, dy);   // past the ends: flat caps
  if (d > 8) return d * s;
  // (6s54: a solid or a carve is left out beyond its height + END; its distance is first raised to far from the surface by a ramp, so that the end makes no step in the field: the rectus femoris'
  // was 0.08 cm at y 86, a bright line at the groin)
  for (const e of LEG_SOLIDS) { const q = Math.abs(Y - e.c[1]) - e.r[1]; if (q < END) d = smin(d, legEllSd(X, Y, Z, e) + endRamp(q), e.k); }
  d = smin(d, tubeSd(X, Y, Z, LEG_ACHILLES.P, LEG_ACHILLES.R), 1.0);
  for (const e of LEG_CARVES) { const q = Math.abs(Y - e.c[1]) - e.r[1]; if (q < END) d = smax(d, -(legEllSd(X, Y, Z, e) + endRamp(q)), e.k); }
  return d * s;
}
