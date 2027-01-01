// The arm: the loft of oval sections with muscles and bones, the deltoid, and the arm's blend with the trunk (armPiece, armSd, deltoidSd).
// Frame: cm from the shoulder joint centre; t down the arm's axis, u outward, q forward.
// Tests: arm.test.js.
import { smin, tubeSd } from '../sdf.js';
import { ellipsoid, smax, sstep } from './math.js';

// ---- the arm (step 6s8) ----
// Local axes of the arm, in cm, from the shoulder joint centre P0: t along the arm's axis (down the arm), u across it, outward (away from the
// trunk), q across it, forward (the body faces -x, so q = -x). The arm is a loft of oval sections along t (half width across u, half depth in front and
// behind the centre, and the centre's own offset), as the foot's body is a loft, with the bones and the muscles added as ellipsoids united with it (smin)
// and the hollows carved out (smax). The joint positions and the lengths are the surveyed ones (bodyFrame); the circumferences at the biceps, the
// forearm's fullest part and the wrist are surveyed (ANSUR II) and arm.test.js measures them on the skin. Every other number here is shape: the artist's
// proportions of a lean adult man's arm in the relaxed hanging pose (the palm toward the thigh, the thumb forward), from the bones and muscles:
//  - the deltoid: a cap over the shoulder joint, three heads (the collarbone's in front, the acromion's on top, the shoulder blade's spine behind), ending in a
//    point on the outside about half way down the upper arm (the deltoid tuberosity of the humerus);
//  - the upper arm is oval, deeper from front to back than across: the biceps a long belly in front, its fullest part about 0.6 of the way to the elbow, the triceps
//    behind (its long head toward the body, the lateral head outside, and a flat tendon above the elbow), the brachialis at the sides above the elbow;
//  - the elbow: the olecranon a blunt point behind, the medial epicondyle a small knob on the inner side, the lateral one fainter, the cubital fossa a soft hollow in front;
//  - the forearm: the flexor mass on the inner side, the brachioradialis and the extensors on the outer side, all full in the upper third; below, the forearm is flat
//    (wider from front to back than across) and tapers to the wrist, which has the ulna's head as a knob on the little-finger side (behind) and the radial styloid in front.
// The wrist's end (a little past the wrist joint) has the palm's own breadth and thickness, so the hand joins it flush.
function armLoft(K) {
  // cardinal tangents of every channel of the knots K = rows [t, ru, qF, qB, cu, cq] (Hermite interpolation: a smooth taper, no ring at a knot)
  const n = K.length, M = K.map(() => [0, 0, 0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const a = K[Math.max(i - 1, 0)], b = K[Math.min(i + 1, n - 1)], dt = b[0] - a[0];
    for (let c = 0; c < 5; c++) M[i][c] = (b[c + 1] - a[c + 1]) / dt;
  }
  return { K, M };
}
const _al = [0, 0, 0, 0, 0];
function armLoftAt(L, t, out = _al) {
  const { K, M } = L;
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const t0 = K[i][0], h = K[i + 1][0] - t0, x = Math.min(Math.max((t - t0) / h, 0), 1), x2 = x * x, x3 = x2 * x;
  const h00 = 2 * x3 - 3 * x2 + 1, h10 = x3 - 2 * x2 + x, h01 = -2 * x3 + 3 * x2, h11 = x3 - x2;
  for (let c = 0; c < 5; c++) out[c] = h00 * K[i][c + 1] + h10 * h * M[i][c] + h01 * K[i + 1][c + 1] + h11 * h * M[i + 1][c];
  return out;
}
const armEll = (t, u, q, e) => ellipsoid(t, u, q, e[0], e[1], e[2], e[3], e[4], e[5]);
export function armPiece(P0, dir, tE, F, s) {
  const tW = tE + F.forearmLength;
  // sections [t, half width across, half depth in front, half depth behind, centre across, centre in front], t from the joint centre
  const rows = [
    [0.0, 3.6, 4.9, 3.4, 0, 0],   // the loft starts inside the deltoid and the shoulder girdle (its flat end is hidden there; 1.5 cm higher it cut a sliver at the shoulder's top; 6s53: shallower behind, 3.4 and not 4.9, as the end showed as a short bright edge)
    [5.0, 4.4, 4.6, 4.6, 0, 0], [10.0, 4.4, 3.8, 3.8, -0.4, 0], [15.0, 5.05, 5.0, 5.0, -0.5, 0],
    [20.0, 5.05, 5.0, 5.1, -0.55, 0], [25.0, 4.4, 3.6, 3.8, 0, 0],
  ];
  const E = tE / s;   // the elbow's distance from the joint, in unscaled cm
  const fore = [
    [E, 3.65, 3.7, 3.8, 0, 0], [E + 5, 4.0, 3.7, 3.7, 0, 0], [E + 10, 3.8, 3.6, 3.5, 0, 0], [E + 15, 3.2, 3.4, 3.2, 0, 0], [E + 20, 2.9, 3.4, 3.2, 0, 0],
    [E + 25, 2.3, 3.0, 2.9, 0, 0], [E + F.forearmLength / s, 2.0, 2.85, 2.8, 0, 0], [E + F.forearmLength / s + 1.5, 2.0, 3.4, 3.4, 0, 0],
  ];
  const knots = [...rows, ...fore].map(r => [r[0] * s, ...r.slice(1).map(x => x * s)]);
  // ellipsoids [t, u, q, half sizes along t, u, q, blend]: united
  const el = (t, u, q, rt, ru, rq, k) => [t * s, u * s, q * s, rt * s, ru * s, rq * s, k * s];
  const solids = [
    el(17.2, 0.4, 2.8, 9.0, 3.0, 3.5, 1.6),       // the biceps: a long belly in front
    el(14.0, -0.8, -2.7, 10, 3.0, 3.5, 1.6),       // the triceps, long head (toward the body)
    el(13.0, 1.6, -2.2, 9, 2.4, 2.8, 1.4),         // the triceps, lateral head (outside)
    el(25.0, -0.2, -2.95, 5.5, 2.2, 1.1, 2.0),     // the triceps tendon: a flat plate above the elbow, running into the olecranon (6s60: longer and in a wide blend, no oval rim)
    el(22.0, -2.75, 1.0, 7, 1.0, 1.6, 1.6),        // the brachialis, inner side (6s60: longer and in a wider blend: it ended in a knob above the elbow)
    el(22.0, 2.8, 1.0, 7, 0.9, 1.5, 1.6),           // the brachialis, outer side
    el(E - 1.2, -3.5, -0.5, 1.0, 0.7, 0.8, 1.3),   // the medial epicondyle (inner side): a small blunt knob about 1.5 cm across, blending into the flexor mass
    el(E - 1.2, 3.3, -0.4, 0.9, 0.5, 0.7, 1.1),    // the lateral epicondyle (fainter)
    el(E + 9, -1.9, 0.3, 10.5, 2.6, 3.1, 2.2),     // the flexor mass (inner side): long, so it swells gradually below the epicondyle
    el(E + 6, 2.3, 1.8, 8.5, 2.6, 2.9, 1.8),       // the brachioradialis (outer, in front)
    el(E + 8, 1.5, -2.0, 8.5, 2.7, 3.0, 1.8),      // the extensor mass (outer, behind)
    el(E + 25.0, -0.3, -2.9, 1.2, 1.0, 0.8, 0.9),  // the ulna's head (little-finger side, behind)
    el(E + 25.8, 0.2, 2.95, 0.9, 0.7, 0.6, 0.9),      // the radial styloid (thumb side, in front)
  ];
  // 6s60: the olecranon and the ulna's edge, one tube [t, u, q] with radii: it starts in the flat triceps tendon above (a slope), has its point about level with the epicondyles, a little toward
  // the inner side, and runs down as a long soft ridge. (Before: an ellipsoid 3.2 cm long, a button that stood 1 cm out of the arm within 2 cm of length)
  const ridge = { P: [], R: [], k: 1.4 * s };
  for (const [t, u, q, r] of [[E - 4.0, -0.2, -2.35, 1.65], [E - 0.6, -0.3, -2.95, 1.85], [E + 1.2, -0.35, -3.1, 1.85], [E + 4.5, -0.45, -2.4, 1.85], [E + 8.5, -0.6, -1.9, 1.6]]) { ridge.P.push(t * s, u * s, q * s); ridge.R.push(r * s); }
  // 6s60: the groove of the ulnar nerve on the olecranon's inner side: a soft furrow carved as a tube (an ellipsoid's bound field made a crease where it met the ridge)
  const groove = { P: [(E - 3.5) * s, -2.5 * s, -4.15 * s, (E - 0.2) * s, -2.65 * s, -4.05 * s, (E + 1.5) * s, -2.75 * s, -4.3 * s], R: [0.55 * s, 0.75 * s, 0.4 * s], k: 1.4 * s };
  // hollows [same]: carved out
  const carves = [
    el(E + 0.8, -0.2, 4.7, 3.4, 2.2, 1.7, 1.8),    // the cubital fossa, in front of the elbow (6s60: a little narrower and deeper)
    el(E + 1.4, 2.6, -5.25, 2.2, 1.4, 1.0, 1.8),    // 6s60: the dimple over the radius's head, on its outer side
    // the furrow along the ulna between the flexors and the extensors: a soft hollow about 2 mm deep and 3 cm wide that fades in from about 5 cm below the olecranon and out toward the
    // wrist. (6s18: it was 0.7 cm across with a blend of 2.4 cm, and a smooth maximum with a blend that wide takes up to a quarter of the blend off the skin wherever the two surfaces
    // are within the blend: a terrace 0.8 cm deep with a wall of 64 degrees, and, where the carve's tip grazed the skin, a field flat to 0.01 cm over 0.4 cm of depth, so the skin
    // jumped 0.22 cm between two samples: the dark V "scratch". Now the carve lies just outside the skin, so the blend alone makes the hollow, and the blend is 1 cm)
    el(E + 16, -1.2, -4.8, 10, 1.1, 0.6, 1.0),
  ];
  // the deltoid: the three heads [t, u, q, half sizes, blend], united with the shoulder girdle (not with the arm), tapering to a point on the outside
  const deltoid = [
    el(6.3, 2.05, 3.25, 8.4, 3.2, 3.4, 0.8),        // the collarbone's head, in front
    el(7.2, 1.9, 0.0, 8.3, 3.1, 3.7, 0.8),        // the acromion's head, on top and outside
    el(6.3, 2.25, -3.35, 8.4, 3.2, 3.3, 0.8),       // the shoulder blade's head, behind
  ];
  // 6s53: the rear head does not end as a cap: it runs in and up to the outer part of the blade's spine [x, y, z, radius], as the posterior deltoid's fibres do (a tube in the arm's coordinates; shape)
  const rear = { P: [], R: [], k: 1.6 * s };
  for (const [x, y, z, r] of [[4.6, 140.0, 12.5, 1.6], [4.0, 138.6, 16.0, 2.4], [3.4, 136.0, 19.5, 2.8], [2.6, 132.0, 22.0, 2.8]]) {
    const ry = y * s - P0[1], rz = z * s - P0[2];
    rear.P.push(ry * dir[1] + rz * dir[2], ry * dir[2] - rz * dir[1], -x * s); rear.R.push(r * s);
  }
  return {
    o: [...P0], dy: dir[1], dz: dir[2], s, tE, tW, tEnd: tW + 1.5 * s, loft: armLoft(knots), solids, ridge, groove, carves, deltoid, rear,
    // where the circumferences are measured (arm.test.js): the biceps level, the forearm's fullest part, the wrist (just above the styloid processes, the narrowest part)
    levels: { biceps: 0.6 * tE, forearm: tE + 7 * s, wrist: tW - 3.0 * s },
  };
}
// the arm's coordinates of a point: t, u, q (see above)
function armLocal(x, y, az, A) {
  const ry = y - A.o[1], rz = az - A.o[2];
  return [ry * A.dy + rz * A.dz, ry * A.dz - rz * A.dy, -x];
}
// the oval section's distance (2D bound of the ellipse), the front and the back half with their own depth
function ovalSd(u, q, ru, rf, rb, cu, cq) {
  const du = (u - cu) / ru, dq = q - cq, rq = dq >= 0 ? rf : rb, eq = dq / rq;
  const k0 = Math.sqrt(du * du + eq * eq), k1 = Math.sqrt(du * du / (ru * ru) + eq * eq / (rq * rq)) || 1e-9;
  return k0 * (k0 - 1) / k1;
}
// the arm (the loft with the bones and the muscles, without the deltoid) from the joint to just past the wrist: negative inside
export function armSd(x, y, az, A) {
  const [t, u, q] = armLocal(x, y, az, A), s = A.s;
  const rad = Math.hypot(u, q);
  if (t < -8 * s || t > A.tEnd + 6 * s || rad > 16 * s) return Math.max(-s - t, t - A.tEnd, rad - 7 * s);   // far away: a lower bound of the distance (the loft starts at t = 0 and its sections and muscles stay within 7 cm of the axis), always over 5 cm here
  const L = A.loft, t0 = L.K[0][0], t1 = A.tEnd, tc = t < t0 ? t0 : t > t1 ? t1 : t;
  const o = armLoftAt(L, tc);
  let d = ovalSd(u, q, o[0], o[1], o[2], o[3], o[4]);
  // flat caps at both ends. (6s10: the cap was applied only past the end, so the field stepped from -d to about 0 across the cap plane, by 0.2 cm at the shoulder: a ledge
  // and a few flipped triangles where the arm's surface crosses it; now the cap is a max on both sides of the plane: the same zero set, no step)
  const dt = t0 - t > t - t1 ? t0 - t : t - t1;
  d = d > 0 || dt > 0 ? Math.hypot(d > 0 ? d : 0, dt > 0 ? dt : 0) : Math.max(d, dt);
  for (const e of A.solids) d = smin(d, armEll(t, u, q, e), e[6]);
  d = smin(d, tubeSd(t, u, q, A.ridge.P, A.ridge.R), A.ridge.k);
  for (const e of A.carves) d = smax(d, -armEll(t, u, q, e), e[6]);
  d = smax(d, -tubeSd(t, u, q, A.groove.P, A.groove.R), A.groove.k);
  return d;
}
// the deltoid's distance (the cap over the shoulder)
export function deltoidSd(x, y, az, A) {
  const [t, u, q] = armLocal(x, y, az, A);
  let d = 1e9;
  for (const e of A.deltoid) { const v = armEll(t, u, q, e); d = d === 1e9 ? v : smin(d, v, e[6]); }
  return smin(d, tubeSd(t, u, q, A.rear.P, A.rear.R), A.rear.k);
}
export const ARM_FADE = 3, ARM_FADE_A0 = -4, ARM_FADE_LEN = 6;   // 6s24: cm of penalty, cm of its length
// 6s43: the arm's blend with the trunk is narrow at the armpit and under it: the side of the chest touches the inner arm just under the armpit and the gap opens below as a narrow V, which a blend of
// 1.4 cm would fill (it bridges any gap under 0.7 cm and swells the walls of a wider one). 1.4 cm elsewhere, and up to 1.7 cm in the front and back folds just above the armpit (y 131 to 133), which were creases of 300 degrees per cm with the wider chest.
// The change is on the arm's inner side only, the side toward the trunk: none from the arm's axis outward, all of it from 2.5 cm inside the axis. (A change by height alone also changed the arm's swell
// where it overlaps the deltoid, on its front, outer side and back: a step round the whole upper arm at armpit height.)
const armBlend = y => -0.95 * sstep((y - 112) / 6) * sstep((131.5 - y) / 2.5) + 0.5 * sstep((y - 130) / 2) * sstep((134 - y) / 1.5);
export function armBlendAt(y, az, A, s) {
  const axis = A.o[2] + (y - A.o[1]) / A.dy * A.dz;   // z of the arm's axis at this height
  return 1.4 + sstep((axis - az) / (2.5 * s)) * armBlend(y / s);
}
