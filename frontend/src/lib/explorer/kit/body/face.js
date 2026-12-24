// The face: the masses under the skin, the lids and the eye's opening, the relief (folds), the ears, the set-backs.
// Frame: cm in the mean man's frame (headSd maps into it), front -x, +z the body's left, mirrored in z.
// Tests: face.test.js (and head.test.js for the neck under it).
import { smin, tubeSd } from '../sdf.js';
import { openingSd } from '../eye.js';
import { FIG } from './figures.js';
import { ellipsoid, sstep, smax } from './math.js';

// ---- the face (step 6s7) ----
// Built for the mean man (FIG) and evaluated in his frame: headSd maps a point to that frame (the body's scale about the feet), asks faceField, and maps the
// distance back. Everything here is in cm, the front is -x, +z is the left, the midline is z = 0 and the figures are mirrored in z.
// The surveyed distances are the figures: the chin is headHeight under the top of the head; the sellion (nose root) and the outer corners of the eyes are at
// vertexToEye (mentonSellionLength above the chin); the pupils are interpupillaryBreadth apart; the mouth is mouthWidth wide, the nose noseWidth wide
// at the wings; the nose (6s36) is built to the direct 3D measurements of adult men (kesterke-2016: the tip noseTipSubnasale from the base, the bridge noseBridgeLength from the root to the tip, noseAlaTip from the alar crease to the tip; wen-2015's noseTipProtrusion is the horizontal part of it), the lower face is lowerFaceHeight and the upper lip
// upperLipHeight; the ear is earLength by earBreadth and stands earProtrusion off the head (all in figures/body.json). What no source has is "shape": the
// eyeball's size (24 mm, the artist's choice), the depth and width of the folds and the thickness of the lips.
const FX0 = 0.45, FT = FIG.stature;
export const F_CHIN = FT - FIG.headHeight, F_SELL = F_CHIN + FIG.mentonSellionLength, F_SN = F_CHIN + FIG.lowerFaceHeight, F_STO = F_SN - FIG.upperLipHeight;
export const F_PUPIL = FIG.interpupillaryBreadth / 2, F_MOUTH = FIG.mouthWidth / 2, F_NOSE = FIG.noseWidth / 2;
// the masses under the skin: [cx, cy, cz, rx, ry, rz, blend], smooth-unioned with the skull. They give the volumes (the upper face, the cheek, the upper jaw, the
// lips, the chin, the masseter) and the reliefs below cut the folds and the lids into them.
const FACE_MASS = [
  [-5.6, 164.5, 0, 4.0, 2.5, 6.0, 1.4],                        // the brow, the root of the nose and the rims of the eye sockets (the frontal bone and its covering)
  [-1.2, 160.2, 0, 8.6, 7.0, 6.9, 2.0],                        // the lower face: the upper jaw, the cheeks and the muscles of chewing, one smooth mass that narrows toward the chin (the sides turn back to the ear)
  [-5.3, 158.0, 0, 4.1, 3.0, 3.4, 2.4],                        // the front of the upper jaw: the face's plane round the mouth, narrow and blended so that it makes no edge on the cheeks
  [-4.4, 161.0, 4.9, 2.6, 1.5, 1.35, 1.8],                     // the cheekbone (the malar; 6s41: taller and blended wider: its lower edge made a dark ledge above the cheek)
  [-7.9, F_STO + 0.1, 0, 1.6, 2.0, 2.1, 1.0],                // the mouth: the muscle ring of the lips, the body of both lips
  [-9.3, F_STO + 0.95, 0, 0.9, 0.9, 1.95, 0.7],              // the upper lip
  [-8.9, F_STO - 0.95, 0, 0.9, 0.9, 1.25, 0.6],               // the lower lip, its middle: the fullest part (6s27: three overlapping masses, a full curve narrower than the mouth, not a plate with square ends)
  [-8.55, F_STO - 0.8, 1.2, 0.8, 0.72, 0.7, 0.9],           // the lower lip, its sides: less full, turning back toward the corner of the mouth
  [-8.25, F_CHIN + 1.95, 0, 1.4, 1.65, 1.55, 1.2],             // the chin (the soft tissue over the bony chin): a rounded pad narrower than the jaw (6s27)
  [-5.6, F_CHIN + 1.2, 0, 2.6, 1.4, 2.2, 2.2],                // the floor of the mouth under the jaw: the skin from the chin back to the neck, not a hollow behind the chin
  [-2.3, 166.3, 2.4, 4.5, 3.7, 4.5, 2.0],                      // the temporalis (6s28, shape: no source gives its thickness): a broad flat lobe in the temple, behind the orbit and above the arch (it stays under y 163 in the cheekbone's breadth), so that the head's outline runs from the arch up to the dome in one curve, not a plateau and a shoulder
  [-2.4, 157.4, 4.2, 2.6, 2.4, 1.5, 1.6],                      // the cheek (6s28, shape): the soft fullness over the buccal fat and the masseter, under the cheekbone and behind the nasolabial fold (z 4.2 and more at the middle: never near the nose)
  [3.65, 158.12, 0, 3.6, 3.4, 4.2, 3.0],                       // the muscles of the nape (reach x0 + 6.8: it was x0 + 8.2 but cut at x0 + 5 by a gate, which made a wall; the gate is now x0 + 12)
];
// tubes [points..., radii...]: the body of the lower jaw from the chin to the angle and up the ramus, and the zygomatic arch from the cheekbone back to the ear
const FACE_JAW = { P: [-7.9, F_CHIN + 2.15, 0, -7.55, F_CHIN + 2.25, 1.0, -6.8, F_CHIN + 2.3, 2.0, -5.5, F_CHIN + 2.35, 3.0, -3.6, F_CHIN + 2.45, 3.7, -1.5, F_CHIN + 2.6, 4.0, 1.6, F_CHIN + 3.0, 4.3, 2.3, F_CHIN + 6.3, 4.6, 2.0, F_CHIN + 9.3, 4.8, 1.6, F_CHIN + 11.3, 4.9], R: [1.5, 1.5, 1.5, 1.45, 1.45, 1.4, 1.3, 1.3, 1.15, 1.0] };
// the side of the brow and the top of the cheek: joins the skull's lower rim to the zygomatic arch (a tube along x, so that no ellipsoid centre lies in the head)
const FACE_TEMPLE = { P: [-6.2, 163.2, 4.0, -2.5, 163.2, 4.7, 1.0, 163.1, 5.0], R: [1.9, 1.9, 1.9] };
const FACE_ARCH = { P: [-5.0, 161.6, 5.0, -3.0, 161.9, 5.7, 0.0, 162.4, 6.1, 1.8, 162.6, 6.2], R: [0.8, 0.65, 0.55, 0.5] };
// the nose (6s36): the dorsum, a straight wedge from the root to the tip, the tip's lobule, the columella running back from it to the base, the wings (ala) behind it and the nostrils carved under it
const FACE_NOSE = { k: 0.6, P: [-8.75, F_SELL - 0.15, 0, -9.45, 162.6, 0, -10.2, 161.1, 0, -10.62, 160.15, 0], R: [0.45, 0.6, 0.68, 0.72] };
const FACE_NOSEWALL = { k: 1.0, P: [-8.7, 163.0, 0.35, -9.4, 161.3, 0.6, -10.0, 160.2, 0.8], R: [0.4, 0.48, 0.5] };   // the sides of the bridge, down to the wings (both sides: the field is read at |z|). 6s45: blended wide into the dorsum: at 0.5 there was a hollow between them and the bridge showed two ridges a side
const FACE_TIP = [-10.72, 159.75, 0, 0.8, 0.72, 0.95];   // [cx, cy, cz, rx, ry, rz], the rounded lobule of the tip
const FACE_COLUMELLA = { P: [-10.75, 159.35, 0, -9.65, 159.15, 0], R: [0.42, 0.34] };
const FACE_BASE = [-10.0, 159.45, 0, 0.75, 0.55, 1.45];   // the base of the nose between the tip and the wings
const FACE_WING = [-9.6, 159.51, 1.16, 1.1, 0.66, 0.72];   // [cx, cy, cz, rx, ry, rz], the ala (wing) of the nose, behind the tip (6s41: it reaches back to the set-back face at the alar curvature point; its front is 6s36's)
// the nostrils (6s41): an oval hollow opening down in the underside of the nose, its long axis running from the wing's back toward the tip (turned `yaw` from front to back): [cx, cy, cz, half length, half height, half width, yaw].
// Shallow and blended wide (0.4): the 0.25 cm grid tears a deeper or sharper rim into notches. The opening is about 1.1 by 0.6 cm; from in front only a dark hint shows.
const FACE_NOSTRIL = [-10.35, 158.96, 0.72, 0.56, 0.34, 0.29, 0.35];
// the eye (6s26): the eyeball is its own object (kit/eye.js draws it: sclera, iris, pupil and cornea) in the socket, and the skin is cut open over it: the lids' margins sit on the globe.
// Its size: bekerman-2014 (CT of 250 adults: 24.2 mm across, 23.7 mm high, 22.0 to 24.8 mm axial), so the sclera's semi-axes are 12.1 (z), 11.85 (y) and 11.5 mm (x, the front is -x) and the
// cornea stands 1.1 mm in front of that sphere (axial length 24.1 mm); the cornea is 11.77 mm across (rufer-2005, men). What no source has is "shape": where the eye sits (the centre).
export const EYE = { c: [-7.65, 163.95, F_PUPIL], r: [1.15, 1.185, 1.21], corneaDiameter: 1.177, corneaRadius: 0.78, irisDepth: 0.03, pupilRadius: 0.2 };
// the lids over it (a mass of the skin): the globe and the lid's thickness (about 2 mm over the sclera). Toward the outer corner (6s45) the lid is thinner (`out`): it follows the globe back round its side; past the corner (`at`) it is blended wider (`wide`) into the set-back face, else the two made a line down the side of the face.
export const FACE_LIDS = { r: [EYE.r[0] + 0.14, EYE.r[1] + 0.17, EYE.r[2] + 0.15], out: EYE.r[2] + 0.06, blend: 0.3, wide: 0.9, at: [4.3, 5.0] };
// (the two halves of the shell meet in the plane through the middle of the globe, where its width does not count: no seam)
export const lidsSd = (x, y, z) => ellipsoid(x, y, z, EYE.c[0], EYE.c[1], EYE.c[2], FACE_LIDS.r[0], FACE_LIDS.r[1], z > EYE.c[2] ? FACE_LIDS.out : FACE_LIDS.r[2]);
// 6s45: the outer corner of the eye, the side of the socket, the tail of the brow and the top of the cheekbone stand farther back, so that the face turns round to the temple. In adult men the outer corner
// (exocanthion) lies about 1.6 cm behind the nose root front to back (jayaratne-2014: tragion to nasion 12.17 cm, tragion to exocanthion 8.38 cm, straight distances; 1.0 cm before). Like faceSetback: the
// skull and the masses (not the lids, which lie on the globe) are read at x - eyeSetback. Nothing moves inside z 3 (the nose, the midline; 0.02 cm at the pupil) nor behind x -4 (the breadth of the face and head).
// The depth is chosen against that distance; the windows are the artist's (shape).
export const EYE_SET = { depth: 0.8, z: [3.0, 5.0, 5.8, 7.3], y: [160.4, 163.3, 164.3, 166.8] };
export function eyeSetback(x, y, z) {
  if (x > -4.0) return 0;   // (first: the field is read a great many times)
  const [z0, z1, z2, z3] = EYE_SET.z, [y0, y1, y2, y3] = EYE_SET.y;
  if (z <= z0 || z >= z3 || y <= y0 || y >= y3) return 0;
  return EYE_SET.depth * sstep((z - z0) / (z1 - z0)) * sstep((z3 - z) / (z3 - z2)) * sstep((y - y0) / (y1 - y0)) * sstep((y3 - y) / (y3 - y2)) * sstep((-4.0 - x) / 2);
}
const max2 = (a, b) => (a > b ? a : b);
// the opening between the lids (the palpebral fissure): the front view of an almond (two circles through the points a either side of its middle, the upper lid more curved than the lower; 1.0 cm high at
// the middle, its outer corner higher than the inner) and, past the globe, the tear lake's tail to the inner corner (6s47; kit/eye.js openingSd). The corners are kesterke-2016's (Additional file 1,
// Table S6, men of 22 to 25, 3D photographs): the inner corners 3.30 cm apart (z 1.65), the outer 8.89 (z 4.45), the fissure 2.86 long. The tail is 3.4 mm from margin to margin narrowing to 2.4, the round end a
// little lower than the outer corner (shape). The lens is cut out of the skin from the front down to the globe; past the globe to a shallow floor (a closed pocket: the tear lake and the caruncle
// are kit/eye.js lidGeometry's).
export const EYE_OPEN = { y: 163.85, z: EYE.c[2], a: 1.2, hu: 0.56, hl: 0.52, tilt: 0.07, sharp: 0.08, tail: { u0: -0.9, v0: 0, u1: -1.434, v1: -0.03, r0: 0.17, r: 0.12, k: 0.08, grow: 0.05 } };
// the skin's field with the opening cut: dd is the field (cm, the mean man's frame), z >= 0
export function eyeOpening(x, y, z, dd) {
  if (x > EYE.c[0] + 1.3 || x < -13 || y < 161.4 || y > 166.4 || z > 6.6) return dd;   // (far enough that the cut is out of reach of the blend below: the field has no step at the gate)
  const dy = y - EYE_OPEN.y, dz = z - EYE_OPEN.z, ct = Math.cos(EYE_OPEN.tilt), st = Math.sin(EYE_OPEN.tilt);
  const u = dz * ct + dy * st, v = -dz * st + dy * ct;
  const lens = openingSd(u, v, EYE_OPEN, EYE_OPEN.tail.grow);
  // (6s47: toward the inner corner the cut's floor on the globe lies 1 mm inside it, not 0.4: the skin's cells left triangles standing out of the white there)
  const sunk = 0.04 + 0.07 * (1 - sstep((z - 2.6) / 0.3)), globe = ellipsoid(x, y, z, EYE.c[0], EYE.c[1], EYE.c[2], EYE.r[0] - sunk, EYE.r[1] - sunk, EYE.r[2] - sunk);
  // the front of the eye is not the sclera's sphere: inside the ring of the limbus the eye is the cornea's dome and the iris behind it (the iris plane is 1.0 cm in front of the middle), so the skin is
  // also cut away in a cylinder the width of the cornea, from the iris plane forward (else it would fill the space between the iris and the cornea and hide the iris)
  const limbus = Math.hypot(y - EYE.c[1], z - EYE.c[2]) - (EYE.corneaDiameter / 2 + 0.03), irisPlane = x - (EYE.c[0] - 0.93);
  const anterior = max2(limbus, irisPlane);
  // (6s45: toward the outer corner, which now lies back round the globe, the cut reaches farther back; 6s47: past the globe toward the inner corner it is shallow, the floor of the tear lake's pocket)
  const back = EYE.c[0] - 0.4 - 0.3 * (1 - sstep((z - 2.0) / 0.25)) + 0.3 * sstep((z - EYE.c[2] - 0.5) / 0.6);
  const cut = smax(smax(lens, smin(-globe, anterior, 0.05), 0.05), x - back, 0.05);   // in the lens, outside the globe (or in front of the iris within the cornea's ring), in front of the plane 0.4 cm (0.1 outside) before its middle
  // the cut changes the field only near itself (a carve, max(dd, -cut), would also cap the depth inside the head at the cut's distance, a step where the gate ends): the weight goes from 1 within 0.6 cm
  // of the cut to 0 at 1.4 cm; the surface is the same (both fields have one sign wherever the weight is between)
  const w = 1 - sstep((cut - 0.6) / 0.8);
  return w <= 0 ? dd : dd + (smax(dd, -cut, 0.2) - dd) * w;
}
// the relief: bumps (+) and folds (-) along the skin, as a height over the face [y, z, ...]. 'e': an oval [cy, cz, ry, rz, h]; 'l': a line along points [[y, z], ...] with half width w and height h.
const FACE_RELIEF = [
  // the eye (left: mirrored), the lids and their folds
  ['e', 163.95, F_PUPIL, 1.4, 1.9, 0.12],                                                                  // the globe under the lids
  ['l', [[165.35, 1.7], [165.6, 3.0], [165.35, 4.5], [164.6, 5.2]], 1.3, -0.17],                           // the broad shallow fold over the upper lid
  ['l', [[164.5, 1.9], [165.0, 3.0], [164.9, 4.2], [164.4, 4.9]], 0.9, 0.16],                                // the convex upper lid over the globe
  ['e', 163.6, 3.3, 2.1, 3.0, -0.22],                                                                      // the orbit: a hollow between the brow and the cheek, the globe sits in it (6s41: shallower, it made a dark patch under the eye)
  ['l', [[162.8, 2.1], [162.6, 3.2], [162.75, 4.5]], 1.0, -0.06],                                          // the soft hollow under the lower lid (6s41: shallower)
  ['l', [[166.0, 0.9], [166.4, 2.2], [166.5, 3.5], [166.0, 4.9]], 1.5, 0.32, 0],                              // the brow ridge
  ['e', 165.5, 0, 1.0, 1.3, 0.1],                                                                          // the glabella (6s39: 0.2 before; the skull itself came 0.34 cm forward here with 6s38's low frontal pole, and 0.2 on top of it brought the nasofrontal angle to 133 degrees against the source's 137.9; now 137.6)
  ['e', 164.4, 0, 1.2, 1.3, -0.3],                                                                           // the dip at the root of the nose
  ['e', 163.75, 1.75, 1.2, 0.85, -0.35],                                                                   // the hollow at the inner corner of the eye, beside the root (6s36: the bridge stands off it)
  ['e', 163.7, 1.9, 0.9, 0.9, -0.3],                                                                    // the inner corner itself (6s47): the skin turns down to it, about 0.8 cm behind the root of the nose (shape)
  ['e', 162.5, 2.2, 2.2, 1.6, -0.1],                                                                       // the side wall of the nose, down to the cheek (6s41: broader and shallower: it made a blotch under the eye)
  ['e', 161.3, 5.0, 2.4, 2.8, 0.14],                                                                       // the cheekbone (6s41: broader and lower: a small bump made a dark ring round it)
  // the nose, the mouth and the chin
  ['l', [[160.45, 1.3], [160.15, 1.85], [159.45, 2.05], [158.9, 1.75]], 0.68, -0.14],                              // the alar crease, curving round the wing
  ['l', [[159.8, 2.3], [158.6, 2.9], [157.4, 3.4], [156.5, 3.6]], 1.4, -0.11],  // the nasolabial fold, softly, from the wing to the mouth's corner (it fades before the jaw; 6s41: the set-back upper jaw carries the wing's side, so it is shallower)
  ['l', [[158.65, 0], [157.95, 0]], 0.5, -0.2],                                                           // the philtrum
  ['l', [[F_STO + 0.02, 0], [F_STO + 0.07, 0.9], [F_STO + 0.01, 1.7], [F_STO - 0.14, F_MOUTH - 0.1]], 0.62, -0.34, 0.25],   // the line of the mouth, a soft curve to its corner (6s27: the corner a little lower than the middle, not a bar that ends 0.35 down)
  ['e', F_STO - 0.1, F_MOUTH + 0.25, 0.9, 0.7, -0.1],                                                  // the small hollow at the corner of the mouth (6s27)
  ['l', [[154.6, 0], [154.6, 0.7], [154.64, 1.3]], 1.05, -0.52, 0.6],                            // the mentolabial fold under the lower lip: a soft curved groove (6s27; it was an oval 2.3 wide, a ring round the chin pad)
  ['e', F_SN - 0.1, 0, 0.42, 1.15, -0.24],                                                              // (6s41: broader, the same depth on the midline: the nostril sills stood out of it as two bumps)
  ['e', F_STO + 0.95, 0.55, 0.55, 0.9, 0.07],                                                              // the cupid's bow: the two peaks of the upper lip                                                                   // the corner under the nose, between the base of the nose and the upper lip
];
// Each relief is turned once into a smooth bump field (6s23). An oval is one round bump. A line is a SUM of round bumps spaced along a smooth curve through its points
// (a Catmull-Rom spline, the bumps w / 5 apart): a sum of round bumps has no crease anywhere, where the distance to a polyline (used before) has a crease along the
// middle of every bend (the polygonal lids) and its cut at the edge of the field was not matched (the old gate at y 153.5 cut the fold under the lip in a straight line).
// The amplitude of each bump is set so that the ridge or groove along the line has the stated height h: the integral of (1 - t^2 / w^2)^2 over the line is 16 w / 15.
const reliefBumps = f => {
  if (f[0] === 'e') return { c: [f[1], f[2]], r: [f[3], f[4]], h: f[5], oval: true, box: [f[1] - f[3], f[1] + f[3], f[2] - f[4], f[2] + f[4]] };
  const w = f[2], sp = w / 5, dense = [];
  // the curve goes on past its two end points by ext (f[4], in widths; 0.4 if not given) along the end's direction: a sum of bumps falls to half at the last bump, a distance to a line (before) did not
  const P = f[1].map(q => q.slice()), ext = (f[4] === undefined ? 0.4 : f[4]) * w;
  if (ext > 0) {
    const out = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * ext, a[1] + (a[1] - b[1]) / l * ext]; };
    const n = P.length, head = out(P[0], P[1]), tail = out(P[n - 1], P[n - 2]); if (head[1] >= 0) P.unshift(head); if (tail[1] >= 0) P.push(tail);   // (an end that would go over the midline goes on as its mirror)
  }
  const at = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 16; k++) {
    const t = k / 16, p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    dense.push([0, 1].map(j => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t * t * t)));
  }
  dense.push(P[P.length - 1]);
  const c = [dense[0]]; let run = 0;   // resample by arc length
  for (let i = 1; i < dense.length; i++) {
    let seg = Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]);
    while (run + seg >= sp) { const u = (sp - run) / seg, q = [dense[i - 1][0] + (dense[i][0] - dense[i - 1][0]) * u, dense[i - 1][1] + (dense[i][1] - dense[i - 1][1]) * u]; c.push(q); dense[i - 1] = q; seg = Math.hypot(dense[i][0] - q[0], dense[i][1] - q[1]); run = 0; }
    run += seg;
  }
  c.push(dense[dense.length - 1]);
  for (let i = c.length - 1; i >= 0; i--) if (c[i][1] < 0) c.splice(i, 1);   // (the part of an end that goes over the midline is the mirror's)
  for (const q of c.slice()) if (q[1] > 1e-9 && q[1] < w) c.push([q[0], -q[1]]);   // the other side of the face (z < 0) reaches over the midline: its bumps count there too (a line that starts at z = 0 goes on)
  const ys = c.map(q => q[0]), zs = c.map(q => q[1]);
  return { c, w, a: f[3] * 15 * sp / (16 * w), box: [Math.min(...ys) - w, Math.max(...ys) + w, Math.min(...zs) - w, Math.max(...zs) + w] };
};
const FACE_BUMPS = FACE_RELIEF.map(reliefBumps);
// where any relief reaches: faceRelief is zero outside this box (a crease along its edge if the box cut a bump: the box is the union of the bumps' own)
const FACE_BOX = FACE_BUMPS.reduce((b, r) => [Math.min(b[0], r.box[0]), Math.max(b[1], r.box[1]), Math.min(b[2], r.box[2]), Math.max(b[3], r.box[3])], [1e9, -1e9, 1e9, -1e9]);
const bumpAt = (y, z, r) => {
  if (y < r.box[0] || y > r.box[1] || z < r.box[2] || z > r.box[3]) return 0;
  if (r.oval) {
    const t = (y - r.c[0]) / r.r[0], u = (z - r.c[1]) / r.r[1], q = t * t + u * u, u2 = (z + r.c[1]) / r.r[1], q2 = t * t + u2 * u2;   // (and its mirror over the midline: a bump off the midline that reaches it, the cupid's bow, would crease it)
    return (q < 1 ? r.h * (1 - q) * (1 - q) : 0) + (r.c[1] > 1e-9 && q2 < 1 ? r.h * (1 - q2) * (1 - q2) : 0);
  }
  const w2 = r.w * r.w; let sum = 0;
  for (const p of r.c) { const dy = y - p[0], dz = z - p[1], q = (dy * dy + dz * dz) / w2; if (q < 1) sum += (1 - q) * (1 - q); }
  return sum * r.a;
};
// the ear: a thin plate with its rim (helix), the ridge inside it (antihelix, with its two arms), the bowl (concha) with the tragus in front of it and the lobe under it.
// Local axes: a up the ear (tilted back 12 degrees), c from the front edge to the back, t out of the head (the plate stands 25 degrees off the head at its back edge).
export const EAR_C = [1.1, 162.5, 6.45], EAR_TILT = 0.21, EAR_OUT = 0.44;
export const earLocal = (x, y, z) => {
  const dx = x - EAR_C[0], dy = y - EAR_C[1], dz = z - EAR_C[2];
  const ct = Math.cos(EAR_TILT), st = Math.sin(EAR_TILT), co = Math.cos(EAR_OUT), so = Math.sin(EAR_OUT);
  const a = dx * st + dy * ct, bk = dx * ct - dy * st;   // along the ear, and toward the back (horizontal in the ear's tilt)
  return [a, bk * co + dz * so, -bk * so + dz * co];     // [a, c, t]
};
// the rim: an ellipse in the ear's plane (centre a 0.2, c 1.7; semi-axes 2.75 and 1.5), from its front root over the top and down the back to the top of the lobe, as a tube of 0.34 cm
const EAR_HELIX = (() => {
  const P = [], R = [];
  for (let i = 0; i <= 18; i++) { const u = i / 18, f = 0.1 + 1.3 * Math.PI * u; P.push(0.2 + 2.75 * Math.sin(f), 1.7 - 1.5 * Math.cos(f), 0.2 + 0.15 * Math.sin(Math.PI * u)); R.push(0.24 + 0.12 * Math.sin(Math.PI * Math.min(1, u * 1.6 + 0.1))); }
  return { P, R };
})();
const EAR_ANTI = { P: [-1.3, 1.0, 0.2, 0.0, 1.25, 0.34, 0.9, 1.35, 0.38, 1.7, 0.95, 0.3, 2.3, 0.85, 0.2], R: [0.36, 0.4, 0.4, 0.36, 0.3] };
const EAR_ANTI2 = { P: [0.9, 1.35, 0.38, 1.5, 1.85, 0.32, 2.0, 2.15, 0.24], R: [0.4, 0.34, 0.3] };
export function earSd(x, y, z) {
  const [a, c, t] = earLocal(x, y, z);
  let d = ellipsoid(a, c, t, 0.2, 1.7, 0.0, 2.6, 1.4, 0.3);                                        // the plate
  d = smin(d, tubeSd(a, c, t, EAR_HELIX.P, EAR_HELIX.R), 0.2);                                         // the rim
  d = smin(d, tubeSd(a, c, t, EAR_ANTI.P, EAR_ANTI.R), 0.2);                                          // the ridge inside, with its two arms
  d = smin(d, tubeSd(a, c, t, EAR_ANTI2.P, EAR_ANTI2.R), 0.2);
  d = smin(d, ellipsoid(a, c, t, -2.3, 1.5, 0.05, 0.8, 0.9, 0.5), 0.3);                             // the lobe
  d = smax(d, -ellipsoid(a, c, t, -0.45, 0.7, 0.55, 0.95, 0.62, 0.5), 0.2);                           // the bowl (concha)
  d = smin(d, ellipsoid(a, c, t, -0.3, 0.15, 0.4, 0.5, 0.3, 0.34), 0.2);                             // the tragus in front of the bowl
  return d;
}
// 6s41: the front of the upper jaw beside the nose's wings stands behind its midline (the alar curvature points of adult men are about 1.5 cm behind the base of the nose: kesterke-2016's alar crease to the
// tip, noseAlaTip 3.52 cm, needs it). The masses (not the nose's own parts) are read at x - faceSetback: nothing on the midline moves, it is full from z 2.0 to 3.2 cm at the wings' height (y 158.8 to 160.3),
// and fades into the cheekbone (above), the lips' corners (below) and the cheek (beyond). The size is chosen against the surveyed distance; the windows are the artist's (shape).
export const FACE_SET = { depth: 0.92, z: [1.05, 2.0, 3.0, 6.6], lip: [0.9, 2.0], y: [156.2, 158.9, 160.3, 163.2] };
export function faceSetback(x, y, z) {
  const [, , z2, z3] = FACE_SET.z, [y0, y1, y2, y3] = FACE_SET.y;
  // (6s45: below the wings the set-back starts nearer the midline and more gently, `lip`: at z 1.05 to 2 its edge ran down the lip as two columns from the wings)
  const up = sstep((y - 158.7) / 0.7), z0 = FACE_SET.lip[0] + (FACE_SET.z[0] - FACE_SET.lip[0]) * up, z1 = FACE_SET.lip[1] + (FACE_SET.z[1] - FACE_SET.lip[1]) * up;
  if (x > -3.0 || z <= z0 || z >= z3 || y <= y0 || y >= y3) return 0;
  return FACE_SET.depth * sstep((z - z0) / (z1 - z0)) * sstep((z3 - z) / (z3 - z2)) * sstep((y - y0) / (y1 - y0)) * sstep((y3 - y) / (y3 - y2)) * sstep((-3.0 - x) / 3);
}
// (z >= 0: the nostril and its mirror)
const nostrilSd = (x, y, z) => {
  const [cx, cy, cz, a, b, c, yaw] = FACE_NOSTRIL, co = Math.cos(yaw), si = Math.sin(yaw), dx = x - cx, dz = z - cz;
  return ellipsoid(dx * co + dz * si, y, -dx * si + dz * co, 0, cy, 0, a, b, c);
};
// The masses of the face united with the head's field d (the skull and scalp, from headSd), without the relief and the lids. x, y, z (z >= 0) and d are in the mean man's frame.
export function faceMass(x, y, z, d) {
  const xj = x - faceSetback(x, y, z);   // (6s41: the upper jaw beside the nose)
  for (const e of FACE_MASS) d = smin(d, ellipsoid(xj, y, z, e[0], e[1], e[2], e[3], e[4], e[5]), e[6]);
  d = smin(d, tubeSd(xj, y, z, FACE_JAW.P, FACE_JAW.R), 1.6);
  d = smin(d, tubeSd(xj, y, z, FACE_TEMPLE.P, FACE_TEMPLE.R), 1.6);
  d = smin(d, tubeSd(xj, y, z, FACE_ARCH.P, FACE_ARCH.R), 1.5);
  d = smin(d, tubeSd(x, y, z, FACE_NOSE.P, FACE_NOSE.R), FACE_NOSE.k);
  d = smin(d, tubeSd(x, y, z, FACE_NOSEWALL.P, FACE_NOSEWALL.R), FACE_NOSEWALL.k);
  d = smin(d, ellipsoid(x, y, z, FACE_TIP[0], FACE_TIP[1], FACE_TIP[2], FACE_TIP[3], FACE_TIP[4], FACE_TIP[5]), 0.45);
  d = smin(d, tubeSd(x, y, z, FACE_COLUMELLA.P, FACE_COLUMELLA.R), 0.3);
  d = smin(d, ellipsoid(x, y, z, FACE_BASE[0], FACE_BASE[1], FACE_BASE[2], FACE_BASE[3], FACE_BASE[4], FACE_BASE[5]), 0.45);
  d = smin(d, ellipsoid(x, y, z, FACE_WING[0], FACE_WING[1], FACE_WING[2], FACE_WING[3], FACE_WING[4], FACE_WING[5]), 0.55);
  return smax(d, -nostrilSd(x, y, z), 0.4);
}
// How far the relief moves the skin forward at (y, z) in front of x (negative: a fold). It is applied as a shift of the point along x (the field is read at x + h), so a
// side of the head that faces sideways is not moved by it.
export function faceRelief(x, y, z) {
  if (x > -1.0 || y < FACE_BOX[0] || y > FACE_BOX[1] || z > FACE_BOX[3]) return 0;
  let h = 0;
  for (const r of FACE_BUMPS) h += bumpAt(y, z, r);
  return h * sstep((-1.0 - x) / 3);
}
