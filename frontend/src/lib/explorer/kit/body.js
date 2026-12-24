// The outline of an adult human body, as a signed distance (pure numbers, no three.js objects).
// Step 6c meshes it with kit/sdf.js and builds the whole-body level; this file only knows where things are.
//
// Units: 1 unit = 1 cm. Axes are the brain's: y up, the front toward -x, the body's left toward +z, feet at y = 0,
// the midline at z = 0, the shoulder and hip joints in the plane x = 0. Standing straight, arms 15 degrees away from the
// sides. The body is symmetric in z (every piece is built for +z and evaluated at |z|).
//
// Figures: FIG below is a copy of knowledge/figures/body.json (the means of 4082 men of the ANSUR II survey,
// Gordon et al. 2014, source `gordon-2014`); body.test.js checks that the copy is exact. Numbers marked
// "shape" are the artist's choices (how round a knee is, where the nose ends), not measurements. The head is built round the brain
// (step 6s6): the skull's outer surface is the brain's outer surface offset by the sourced thickness of the scalp, the skull and the
// space between skull and brain (figures/body.json), smoothed into a skull's rounded form.
// The brain is not a figure: its size is the extent of the brain level's own built brain (BRAIN_UNITS, below).
import { smin, tubeSd } from './sdf.js';
import { openingSd } from './eye.js';

const ANGLES = new Set(['armAbduction', 'nasofrontalAngle', 'nasolabialAngle', 'labiomentalAngle', 'mentocervicalAngle']);   // degrees: they do not scale with the stature
export const FIG = {
  stature: 175.62, cervicaleHeight: 151.73, acromialHeight: 144.07, suprasternaleHeight: 143.86, chestHeight: 129.11,
  waistHeight: 105.65, iliocristaleHeight: 106.16, trochanterionHeight: 90.09, crotchHeight: 84.59, kneeHeight: 49.17, ankleHeight: 7.29,
  biacromialBreadth: 41.57, bideltoidBreadth: 51.04, chestBreadth: 28.94, chestDepth: 25.38, chestCircumference: 105.9, nippleFromMidline: 11.8, waistBreadth: 32.64, waistDepth: 23.78, waistCircumference: 94.1,
  hipBreadth: 34.57, buttockDepth: 24.58, headLength: 19.95, headBreadth: 15.43, bizygomaticBreadth: 14.26, tragionTopOfHead: 13.11,
  neckCircumference: 39.76, upperThighCircumference: 62.51, lowerThighCircumference: 40.93, calfCircumference: 39.23, ankleCircumference: 22.93,
  bicepsCircumference: 35.81, forearmCircumference: 31.01, wristCircumference: 17.59,
  upperArmLength: 33.52, forearmLength: 26.79, handLength: 19.33, handBreadth: 8.83, footLength: 27.12, footBreadth: 10.19, bimalleolarBreadth: 7.48,
  mentonSellionLength: 12.26, vertexToEye: 11.38, headHeight: 23.64,
  // the face (step 6s7): ANSUR II columns, then the means of Caucasian men from a meta-analysis of photogrammetric studies (wen-2015, Table 2; mm in the paper)
  interpupillaryBreadth: 6.40, earLength: 6.42, earBreadth: 3.61, earProtrusion: 2.32, bitragionChinArc: 33.17, bitragionSubmandibularArc: 31.57,
  noseWidth: 3.79, noseTipSubnasale: 2.11, noseBridgeLength: 4.98, noseAlaTip: 3.52, mouthWidth: 4.82, upperLipHeight: 2.16, lowerFaceHeight: 6.94, noseHeight: 5.11, noseTipProtrusion: 1.26, tragionNasion: 12.17, tragionExocanthion: 8.38, intercanthalWidth: 3.3, outercanthalWidth: 8.89, palpebralFissureLength: 2.86,
  nasofrontalAngle: 137.9, nasolabialAngle: 100.1, labiomentalAngle: 128.6, mentocervicalAngle: 94.3,
  // the men's brain, in vivo MRI (xiang-2019, Table 1): the brain's width as built is brainWidthBuilt (below), its length and height are within 1 SD of these means
  brainWidth: 13.71, brainLength: 17.82, brainHeight: 11.95,
  // step 6s50: the areola (beer-2001) and the fingernails (li-2025), painted on the skin (skinColours, at the end)
  areolaWidth: 2.7, areolaHeight: 2.0, nailWidthIndex: 1.0, nailLengthIndex: 1.22, nailWidthMiddle: 1.03, nailLengthMiddle: 1.18, nailWidthRing: 0.96, nailLengthRing: 1.16,
  // step 6s34: the values built where the sources' means do not fit together (plans/whole-body/6s34-brain-width.md): the brain's width and the parietal bone at the side, each its mean less about 1 to 2 SD
  brainWidthBuilt: 12.8, skullThicknessParietalSide: 0.56,
  // the coverings of the brain (step 6s6): the scalp, the skull by bone, and the dura, arachnoid and CSF between the skull and the brain
  scalpThickness: 0.553, scalpThicknessSide: 0.8, skullThicknessFrontal: 0.772, skullThicknessParietal: 0.748, skullThicknessTemporal: 0.477,
  skullThicknessOccipital: 0.878, subarachnoidGap: 0.2,
  // no source (see figures/body.json, noSource)
  armAbduction: 15,
};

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
// the thin temporal squama gives way to the parietal bone). Since 6s38 the cortex is widest low (-0.36, as the atlas has it; 0.01 before), and the middle of the blend goes with it: the head is then the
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
// (kit/brain.js brainGeometry low) by scripts/fit-head.mjs, and kit/body.test.js checks that every vertex of the brain is still covered.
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
// The right hemisphere is its mirror in z. Measured (frontal pole x, temporal lobe y lowest, frontal lobe y highest, occipital pole x highest, parietal z widest); body.test.js measures it again and fails
// if brain.js changes it. It places the brain in the head (the head is built round it), so it is the cortex's box only: since step 6s37 the cerebellum reaches below it (y -6.4 against -5.39)
// and stays inside it in x and z. The skull's fit (scripts/fit-head.mjs) covers the cerebellum's own vertices. Measured again in 6s39 after 6s38's cortex: unchanged to 0.001 unit (6s38 kept the box).
export const BRAIN_UNITS = { min: [-7.1215, -5.3860, 0], max: [6.9915, 4.4282, 5.2494] };
export const BRAIN_CM_PER_UNIT = 1.2196;   // = HEMI_CM_PER_UNIT of kit/brain.js and VIEWS.brain.unit * 100 (checked by body.test.js); the brain's width 2 * BRAIN_UNITS.max[2] units is then FIG.brainWidthBuilt (12.8 cm: xiang-2019's mean of 13.71 less about 2 SD, step 6s34; FIG.brainWidth keeps the mean)

const TAU = Math.PI * 2;
const sstep = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

// ellipsoid, axis-aligned (Inigo Quilez' bound: k0 (k0 - 1) / k1)
function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1e-9;
  return k0 * (k0 - 1) / k1;
}

// A superellipsoid (used for the heel): an ellipsoid at its middle; above it the exponent of the shape grows from 2 (the ellipsoid) to n (3 is boxier), and below it
// to nLow, over the next 40 % of its half height. Distance to first order, (f - 1) / |grad f| (the change of the exponent with height is left out of the gradient).
function vault(x, y, z, cx, cy, cz, rx, ry, rz, n, nLow) {
  const ux = Math.abs(x - cx) / rx, uy = Math.abs(y - cy) / ry, uz = Math.abs(z - cz) / rz;
  const e = y > cy ? 2 + (n - 2) * sstep((y - cy) / (0.4 * ry)) : 2 + (nLow - 2) * sstep((cy - y) / (0.4 * ry));
  const f = Math.pow(Math.pow(ux, e) + Math.pow(uy, e) + Math.pow(uz, e), 1 / e) || 1e-9, k = Math.pow(f, 1 - e);
  const gx = k * Math.pow(ux, e - 1) / rx, gy = k * Math.pow(uy, e - 1) / ry, gz = k * Math.pow(uz, e - 1) / rz;
  return (f - 1) / (Math.hypot(gx, gy, gz) || 1e-9);
}

// smooth maximum (a carve: a with b cut out of it), the mirror of smin
const smax = (a, b, k) => -smin(-a, -b, k);

// ---- the face (step 6s7) ----
// Built for the mean man (FIG) and evaluated in his frame: headSd maps a point to that frame (the body's scale about the feet), asks faceField, and maps the
// distance back. Everything here is in cm, the front is -x, +z is the left, the midline is z = 0 and the figures are mirrored in z.
// The surveyed distances are the figures: the chin is headHeight under the top of the head; the sellion (nose root) and the outer corners of the eyes are at
// vertexToEye (mentonSellionLength above the chin); the pupils are interpupillaryBreadth apart; the mouth is mouthWidth wide, the nose noseWidth wide
// at the wings; the nose (6s36) is built to the direct 3D measurements of adult men (kesterke-2016: the tip noseTipSubnasale from the base, the bridge noseBridgeLength from the root to the tip, noseAlaTip from the alar crease to the tip; wen-2015's noseTipProtrusion is the horizontal part of it), the lower face is lowerFaceHeight and the upper lip
// upperLipHeight; the ear is earLength by earBreadth and stands earProtrusion off the head (all in figures/body.json). What no source has is "shape": the
// eyeball's size (24 mm, the artist's choice), the depth and width of the folds and the thickness of the lips.
const FX0 = 0.45, FT = FIG.stature;
const F_CHIN = FT - FIG.headHeight, F_SELL = F_CHIN + FIG.mentonSellionLength, F_SN = F_CHIN + FIG.lowerFaceHeight, F_STO = F_SN - FIG.upperLipHeight;
const F_PUPIL = FIG.interpupillaryBreadth / 2, F_MOUTH = FIG.mouthWidth / 2, F_NOSE = FIG.noseWidth / 2;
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
const FACE_LIDS = { r: [EYE.r[0] + 0.14, EYE.r[1] + 0.17, EYE.r[2] + 0.15], out: EYE.r[2] + 0.06, blend: 0.3, wide: 0.9, at: [4.3, 5.0] };
// (the two halves of the shell meet in the plane through the middle of the globe, where its width does not count: no seam)
const lidsSd = (x, y, z) => ellipsoid(x, y, z, EYE.c[0], EYE.c[1], EYE.c[2], FACE_LIDS.r[0], FACE_LIDS.r[1], z > EYE.c[2] ? FACE_LIDS.out : FACE_LIDS.r[2]);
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
function eyeOpening(x, y, z, dd) {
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
// Where the skin has its own colour (6s26): the vermilion of the lips round the line of the mouth, the band of the brows, a little more colour on the cheeks. The shape of each is
// in the mean man's frame, in cm (the runtime's shader paints them on the skin by position: no bytes in the package). The mouth: the line of the mouth at y, the half width, the height of the
// vermilion of the upper and of the lower lip; the brow: the centre line [y, z] from the inner end to the tail and its half height; the cheek: [y, z, ry, rz].
export const FACE_COLOUR = {
  mouth: { y: F_STO, half: F_MOUTH, up: 0.85, down: 1.1 },
  brow: { P: [[166.1, 1.3], [166.5, 2.5], [166.5, 3.8], [165.95, 5.2]], half: 0.5 },
  cheek: [161.0, 4.2, 2.6, 2.6],
};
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
function faceMass(x, y, z, d) {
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
function faceRelief(x, y, z) {
  if (x > -1.0 || y < FACE_BOX[0] || y > FACE_BOX[1] || z > FACE_BOX[3]) return 0;
  let h = 0;
  for (const r of FACE_BUMPS) h += bumpAt(y, z, r);
  return h * sstep((-1.0 - x) / 3);
}

// ---- the hand (steps 6s2, 6s5) ----
// Local axes of the hand, in cm, from the wrist centre: a along the arm's direction u = (0, uy, uz) (toward the fingertips), b along x (negative
// = forward = the thumb side), c along w = (0, -uz, uy), which points toward the body: the palm faces the thigh, so +c is the palm side, -c the back
// of the hand. The sizes marked "shape" are the artist's choices (a hand atlas's usual proportions), not measurements; the measured ones are
// handLength (wrist to the tip of the middle finger, reached by solving the finger's length below) and handBreadth (the palm's width at the knuckles).
// A digit is a chain of elliptic sections along a polyline of nodes (the joints, with the middle of each shaft between them): at each node the
// half width, the half depth on the pad side (the fingertip's pulp, the pads of the segments) and the half depth on the back (the nail side).
// The joints are a little wider than the shafts (the knuckles show), the distal segment is flat on the back (the nail) and full on the pad side.
// A digit's frame at each segment: d along the segment, m toward the pad (the pad direction made square to d), s across (d x m).
function chain(nodes, sec, pad) {
  const seg = [];
  for (let i = 0; i + 1 < nodes.length; i++) {
    const A = nodes[i], B = nodes[i + 1], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(d[0], d[1], d[2]);
    d[0] /= L; d[1] /= L; d[2] /= L;
    const k = pad[0] * d[0] + pad[1] * d[1] + pad[2] * d[2], m = [pad[0] - k * d[0], pad[1] - k * d[1], pad[2] - k * d[2]], lm = Math.hypot(m[0], m[1], m[2]);
    m[0] /= lm; m[1] /= lm; m[2] /= lm;
    seg.push({ A, d, L, m, s: [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]], r0: sec[i], r1: sec[i + 1] });
  }
  return { seg, tip: nodes[nodes.length - 1] };
}
// the distance to a chain (elliptic sections; the ends are ellipsoids): d = k0 (k0 - 1) / k1, the bound of ellipsoid() above
// blend > 0 joins the segments with a smooth minimum (the toes: no crease where two segments' sections cross); 0 is the plain minimum (the fingers)
function chainSd(a, b, c, ch, blend = 0) {
  let best = 1e9;
  const S = ch.seg;
  for (let i = 0; i < S.length; i++) {
    const g = S[i], rx = a - g.A[0], ry = b - g.A[1], rz = c - g.A[2];
    let t = (rx * g.d[0] + ry * g.d[1] + rz * g.d[2]) / g.L; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const vx = rx - g.d[0] * t * g.L, vy = ry - g.d[1] * t * g.L, vz = rz - g.d[2] * t * g.L;
    const va = vx * g.d[0] + vy * g.d[1] + vz * g.d[2], vs = vx * g.s[0] + vy * g.s[1] + vz * g.s[2], vm = vx * g.m[0] + vy * g.m[1] + vz * g.m[2];
    const rb = g.r0[0] + (g.r1[0] - g.r0[0]) * t, rp = g.r0[1] + (g.r1[1] - g.r0[1]) * t, rk = g.r0[2] + (g.r1[2] - g.r0[2]) * t;
    const rm = vm >= 0 ? rp : rk, ra = ((t === 0 && i > 0) || (t === 1 && i < S.length - 1)) ? rb : 0.85 * rb + 0.2 * rm;   // the cap at the end of the last segment (and the first) is an ellipsoid; between segments the neighbour covers
    const ux = vs / rb, uy = vm / rm, uz = va / ra, k0 = Math.sqrt(ux * ux + uy * uy + uz * uz), k1 = Math.sqrt(ux * ux / (rb * rb) + uy * uy / (rm * rm) + uz * uz / (ra * ra)) || 1e-9;
    const d = k0 * (k0 - 1) / k1;
    best = blend > 0 && best < 1e8 ? smin(best, d, blend) : d < best ? d : best;
  }
  return best;
}
// the nail plate of a digit (step 6s51): a thin rounded rectangle on the back of its last segment, a little flatter across than the finger, so it stands proud at its sides and its free edge by
// about 0.05 to 0.1 cm (the grid's cell is 0.25 cm: the step is soft). hl, hw: the half length and half width (the sourced sizes, see handPiece). The plate lies with its free edge 0.2 cm short of
// the finger's end (the pulp shows beyond it; shape), and the paint of skinColours reads this place. `o` is the middle of the plate's top, `end` the finger's end along the segment.
const NAIL_PROUD = 0.03, NAIL_CURVE = 0.55, NAIL_THICK = 0.32;
function nailOf(ch, hl, hw, s) {
  const g = ch.seg[ch.seg.length - 1];
  const tip = (ch.tip[0] - g.A[0]) * g.d[0] + (ch.tip[1] - g.A[1]) * g.d[1] + (ch.tip[2] - g.A[2]) * g.d[2];
  const t = tip + 0.85 * g.r1[0] + 0.2 * g.r1[2] - 0.2 * s - hl;   // the plate's middle along the last segment
  const at = q => { const k = Math.max(0, Math.min(1, q / g.L)); return [g.r0[0] + (g.r1[0] - g.r0[0]) * k, g.r0[2] + (g.r1[2] - g.r0[2]) * k]; };
  const [rb, rk] = at(t), drop = rk * (1 - Math.sqrt(1 - Math.min(0.9, (hw / rb) ** 2)));   // how far the finger's own section has fallen at the plate's side
  const top = rk + NAIL_PROUD * s;
  return { o: [0, 1, 2].map(k => g.A[k] + g.d[k] * t - g.m[k] * top), d: g.d, s: g.s, m: g.m, A: g.A, t, hl, hw, curve: NAIL_CURVE * drop / (hw * hw), top: NAIL_PROUD * s, back: [g.L, g.r0[2], g.r1[2]], r: [hl, hw, NAIL_THICK * s / 2] };
}
// the creases across the pad side of a digit: thin ellipsoids [centre, frame d, s, m, half sizes] carved out. `at` lists [segment, fraction along it, depth of the cut]:
// the fingers' creases at the PIP and DIP joints (the end of segment 1 and of segment 3) and the digit-base crease (6s29: a little way along the first segment)
function creasesOf(ch, at) {
  return at.map(([i, t, dep]) => {
    const g = ch.seg[i], rb = g.r0[0] + (g.r1[0] - g.r0[0]) * t, rp = g.r0[1] + (g.r1[1] - g.r0[1]) * t;
    return { o: [0, 1, 2].map(k => g.A[k] + g.d[k] * g.L * t + g.m[k] * rp * 1.04), d: g.d, s: g.s, m: g.m, r: [0.34, rb * 0.78, dep] };
  });
}
// a finger: its MCP joint at (a0, b0, c0), segments lens, each segment turned from the one before by bends (degrees, toward the palm), the whole drifting sideways
// by `lean` per unit length; sec = rows [half width, pad depth, back depth] for the 4 joints (MCP, PIP, DIP, tip); the shaft between two joints is thinner than its joints.
// 6s29: shaft[k] = [width, pad depth, back depth] of the shaft of segment k, each a factor of its two joints' mean (width, back) or the larger pad depth (shape): the PIP and DIP
// joints are knuckles a little wider and higher on the back than the shafts either side of them (the fingers were equal tubes), the pads between the creases full.
const SHAFT = [[0.90, 1.0, 0.90], [0.88, 1.0, 0.90], [0.94, 1.0, 0.95]];
function finger(p0, lens, bendsDeg, lean, sec) {
  const nodes = [p0], rows = [sec[0]];
  let cur = [...p0], ang = 0;
  for (let k = 0; k < lens.length; k++) {
    // 6s14: the turn at a joint is spread over the half segment before it and the one after it (half of the bend each side of the joint), so a finger curves through its
    // joints and does not bend in a sharp step between straight pieces
    const a0 = ang, a1 = ang + bendsDeg[k] * Math.PI / 180, ends = [(a0 + a1) / 2, a1];
    const a = sec[k], b = sec[k + 1], sh = SHAFT[k];
    for (let h = 0; h < 2; h++) {
      const d = [Math.cos(ends[h]), lean, Math.sin(ends[h])], l = Math.hypot(d[0], d[1], d[2]), len = lens[k] / 2;
      const nx = [cur[0] + d[0] / l * len, cur[1] + d[1] / l * len, cur[2] + d[2] / l * len];
      nodes.push(nx);
      // the middle of the shaft: narrower than the mean of its two joints (the joints show as knuckles), its pad full on the palm side
      rows.push(h === 0 ? [(a[0] + b[0]) / 2 * sh[0], Math.max(a[1], b[1]) * sh[1], (a[2] + b[2]) / 2 * sh[2]] : b);
      cur = nx;
    }
    ang = a1;
  }
  return { nodes, rows, ang };
}

// 6s51: the knuckles (depth of each metacarpal head's middle back of the hand's middle plane, index to little) and the valleys between them [the finger before it, depth, a of full depth, a of the fade, a of the end]
const HEADS = [-0.84, -0.805, -0.82, -0.82], VALLEY_W = 0.72, VALLEYS = [[0, 0.22, 8.6, 9.0, 9.75], [1, 0.37, 9.0, 9.4, 10.8], [2, 0.44, 8.4, 8.4, 9.45]];
// how far back of the hand's true surface the field is read at (a, b) (cm; positive sinks the back)
function valleyDepth(a, b, H) {
  let v = 0;
  for (const [bv, dep, w, a0, a1, a2, a3] of H.valleys) {
    if (a <= a0 || a >= a3) continue;
    const t = (b - bv) / w;
    v += dep * sstep((a - a0) / (a1 - a0)) * (1 - sstep((a - a2) / (a3 - a2))) * Math.exp(-t * t);
  }
  return v;
}

function handPiece(wrist, u, F, s) {
  const HL = F.handLength, HB = F.handBreadth, w = [0, -u[2], u[1]];
  const k = (r, f) => r.map(v => v * f * s);
  // sections per joint [half width, half depth on the pad side, half depth on the back] (shape): the joint PIP and DIP knuckles are wider than the shaft; the tip's pad is full and its back is thin (the nail)
  const sec = [[1.0, 1.0, 0.95], [1.0, 0.88, 0.97], [0.86, 0.76, 0.82], [0.64, 0.84, 0.46]];
  // fingers: [name, MCP a, MCP b, length relative to the middle finger, sideways drift per unit length, bend of each segment from the one before (deg), size of the finger, MCP c] (all shape):
  // a relaxed hand: the curl grows from the index to the little finger
  const spec = [
    ['index', 9.25, -3.30, 0.885, -0.01, [11, 29, 12], 0.97, -0.30],
    ['middle', 9.70, -1.12, 1.00, 0.0, [13, 32, 13], 1.00, -0.30],
    ['ring', 9.20, 1.06, 0.975, 0.01, [14, 34, 14], 0.93, -0.25],
    ['little', 8.40, 3.15, 0.81, 0.0, [17, 40, 14], 0.80, -0.4],   // 6s51: the little finger's knuckle 0.25 cm farther back and bent 17 (not 21) degrees at it, so the back falls from its knuckle in one line (0.26 cm per half cm, was 0.37)
  ];
  const prop = [0.47, 0.30, 0.23];
  // the middle finger's length: its tip (the end of the last section, with the extent of its cap along the arm) is handLength from the wrist along the arm
  const mid = spec[1], unit = finger([0, 0, 0], prop, mid[5], mid[4], sec.map(r => k(r, mid[6]).map(v => v / s)));
  const tipA = unit.nodes[unit.nodes.length - 1][0], lastRow = unit.rows[unit.rows.length - 1];
  const dA = Math.cos(unit.ang), mA = -Math.sin(unit.ang), cap = Math.hypot(0.85 * lastRow[0] * 0 + (0.85 * lastRow[0] + 0.2 * lastRow[2]) * dA, lastRow[2] * mA);
  const Lmid = (HL / s - mid[1] - cap) / tipA;
  const fingers = spec.map(([name, a, b, f, lean, bd, sz, c0]) => {
    const L = Lmid * f, g = finger([a * s, b * s, c0 * s], prop.map(p => p * L * s), bd, lean, sec.map(r => k(r, sz)));
    const ch = chain(g.nodes, g.rows, [0, 0, 1]);
    return { name, ch, creases: creasesOf(ch, [[0, name === 'little' ? 1.0 : 0.85, 0.18], [1, 1, 0.19], [3, 1, 0.18]]).map(cr => ({ ...cr, r: cr.r.map(v => v * s) })), a0: a * s, b0: b * s, sz };
  });
  // the thumb: its metacarpal inside the thenar pad, rising at the side of the palm, then two visible segments; it points forward (-b) and down the hand, its pad toward the
  // fingers (+b), its nail facing sideways (-b): a quarter turn from the fingers' nails
  const tn = [[1.7, -1.3, 0.9], [3.5, -2.2, 1.4], [5.5, -3.9, 1.7], [7.4, -4.8, 1.9], [9.5, -5.35, 1.6], [11.6, -5.4, 1.6], [13.6, -5.4, 1.5]].map(p => p.map(v => v * s));
  const tr = [[1.3, 1.2, 1.1], [1.3, 1.15, 1.05], [1.25, 1.1, 1.0], [1.12, 1.0, 0.9], [1.06, 0.98, 0.9], [1.0, 0.98, 0.72], [0.74, 0.84, 0.46]].map(r => r.map(v => v * s));
  const thumbCh = chain(tn, tr, [0, 0.92, 0.38]);
  // 6s51 (6s50): the nail plates have the sourced half widths and lengths (li-2025) on the index, middle and ring; the thumb and the little finger have the three fingers' mean share of the
  // digit's width (at 0.46 along its last segment) and mean length over width
  const SIZED = { index: 'Index', middle: 'Middle', ring: 'Ring' };
  const widthAt = ch => { const g = ch.seg[ch.seg.length - 1]; return g.r0[0] + (g.r1[0] - g.r0[0]) * 0.46; };
  let kw = 0, kl = 0;
  for (const f of fingers) if (SIZED[f.name]) { kw += F['nailWidth' + SIZED[f.name]] / 2 / widthAt(f.ch) / 3; kl += F['nailLength' + SIZED[f.name]] / F['nailWidth' + SIZED[f.name]] / 3; }
  const plate = (ch, name) => { const hw = SIZED[name] ? F['nailWidth' + SIZED[name]] / 2 : kw * widthAt(ch); return nailOf(ch, SIZED[name] ? F['nailLength' + SIZED[name]] / 2 : kl * hw, hw, s); };
  for (const f of fingers) f.nail = plate(f.ch, f.name);
  return {
    o: [...wrist], u: [...u], w, HL, HB, s, yTop: wrist[1] + 5.0 * s,   // 6s8: above this height the hand is left out (it is more than 2 cm from the palm there, so the forearm's blend does not see it)
    // the palm: knots [a, half breadth, half thickness]; it is widest (handBreadth) at the knuckles
    palm: [[-0.8 * s, 2.9 * s, 2.05 * s], [1.5 * s, 3.4 * s, 1.95 * s], [4.5 * s, 3.95 * s, 1.75 * s], [7.4 * s, HB / 2, 1.45 * s], [9.2 * s, HB / 2 - 0.03 * s, 1.25 * s]],
    palmEnd: 10.6 * s,
    // the thumb ball (thenar) and the little-finger ball (hypothenar) on the palm side, the pads under the knuckles, the muscle of the thumb's web on the back [cx(a), cy(b), cz(c), rx, ry, rz, blend]
    bulges: [
      [3.8 * s, -2.5 * s, 1.5 * s, 3.4 * s, 2.2 * s, 1.5 * s, 1.2 * s],
      [4.2 * s, 2.9 * s, 1.05 * s, 3.1 * s, 1.35 * s, 1.0 * s, 1.0 * s],
      [6.6 * s, -3.3 * s, -0.6 * s, 2.4 * s, 1.3 * s, 0.8 * s, 0.9 * s],
      [7.4 * s, -4.0 * s, 1.0 * s, 2.3 * s, 1.2 * s, 1.1 * s, 0.8 * s],
      ...spec.map(([, a, b]) => [(a - 0.8) * s, b * s, -0.2 * s, 1.0 * s, 1.0 * s, 0.7 * s, 1.0 * s]),
      // 6s29: the heads of the metacarpals, a soft bump over each MCP joint on the back of the hand's far edge (low when the fingers hang relaxed; they stand out as a row of knuckles, not one arc)
      // 6s51: each head's depth is its own (HEADS: cm back of the hand's middle plane), so the knuckles stand 0.28 to 0.45 cm above the valleys beside them
      ...spec.map(([, a, b, , , , sz], i) => [(a - 0.2) * s, b * s, HEADS[i] * s, 1.1 * s, 0.9 * sz * s, 0.64 * s, 0.4 * s]),
    ],
    // 6s51: the valleys between the metacarpal heads: along the back of the hand the skin sinks between two knuckles (at the mean of their b), from 6.5 cm on, deepest near the knuckles,
    // and fades where the fingers part. [b of the valley, depth cm, width cm, a where it starts, a of full depth, a where it starts to fade, a where it ends] (shape)
    valleys: VALLEYS.map(([i, dep, a1, a2, a3]) => [(spec[i][2] + spec[i + 1][2]) / 2 * s, dep * s, VALLEY_W * s, 6.5 * s, a1 * s, a2 * s, a3 * s]),
    // the hollow of the palm (carved) between the two balls
    hollow: [5.2 * s, 0.2 * s, 3.1 * s, 2.7 * s, 1.9 * s, 1.5 * s],
    // the extensor tendons on the back of the hand: from the wrist to each knuckle (tubes [a, b, c, ...] and radii)
    tendons: spec.map(([, a, b]) => ({ P: [1.5 * s, b * 0.62 * s, -1.5 * s, (a - 1.2) * s, b * s, -1.15 * s], R: [0.3 * s, 0.3 * s] })),
    // the webs between the fingers (skin joining their bases)
    webs: [...[0, 1, 2].map(i => { const A = spec[i], B = spec[i + 1]; return [(Math.min(A[1], B[1]) + 1.0) * s, (A[2] + B[2]) / 2 * s, 0.05 * s, 1.8 * s, 1.0 * s, 0.85 * s, 0.6 * s]; }),
      // 6s14: the web between the thumb and the index (the first dorsal interosseous and the adductor): it fills the space beside the index up to about the thumb's MCP joint, so the free thumb starts level with the index knuckle and the cleft is short and rounded
      [9.5 * s, -4.55 * s, 0.95 * s, 1.5 * s, 1.2 * s, 1.35 * s, 0.9 * s]],
    fingers, thumb: thumbCh, thumbNail: plate(thumbCh, 'thumb'),
  };
}

// an ellipsoid in the frame of a crease or a plate: [o (centre), d, s, m, r (half sizes along d, s, m)]
function frameSd(a, b, c, n) {
  const x = a - n.o[0], y = b - n.o[1], z = c - n.o[2];
  return ellipsoid(x * n.d[0] + y * n.d[1] + z * n.d[2], x * n.s[0] + y * n.s[1] + z * n.s[2], x * n.m[0] + y * n.m[1] + z * n.m[2], 0, 0, 0, n.r[0], n.r[1], n.r[2]);
}
// the nail plate (nailOf): under its top (which follows the finger's back along the segment and curves a little across), inside a rounded rectangle, and no thicker than NAIL_THICK
function nailSd(a, b, c, n) {
  const x = a - n.A[0], y = b - n.A[1], z = c - n.A[2];
  const q = x * n.d[0] + y * n.d[1] + z * n.d[2], u = q - n.t, v = x * n.s[0] + y * n.s[1] + z * n.s[2], w = -(x * n.m[0] + y * n.m[1] + z * n.m[2]);
  const [L, k0, k1] = n.back, rk = k0 + (k1 - k0) * (q < 0 ? 0 : q > L ? 1 : q / L), top = rk + n.top - n.curve * v * v;
  const rc = 0.5 * Math.min(n.hl, n.hw), ex = Math.abs(u) - n.hl + rc, ey = Math.abs(v) - n.hw + rc;
  const rr = Math.hypot(ex > 0 ? ex : 0, ey > 0 ? ey : 0) + Math.min(Math.max(ex, ey), 0) - rc;
  return smax(smax(w - top, rr, 0.12), top - 2 * n.r[2] - w, 0.12);
}

const ARM_FADE = 3, ARM_FADE_A0 = -4, ARM_FADE_LEN = 6;   // 6s24: cm of penalty, cm of its length
const HAND_DOME = 0.45, HAND_N = 2.8, HAND_DOME_A0 = -3, HAND_DOME_RAMP = 7, HAND_START = 3.5, HAND_END_R = 2.6, HAND_WRIST_W = 0.8;   // HAND_WRIST_W: the plate is this much wider at the wrist (the forearm's breadth, with the ulna's head) and the same from 1.5 cm along the hand   // HAND_START: cm before the wrist (was 0.8) where the plate ends, so it runs into the forearm   // cm of the plate's dome; how much wider than thick the plate's rounded edges are
export function handSd(x, y, az, H) {
  const dy = y - H.o[1], dz = az - H.o[2], a = dy * H.u[1] + dz * H.u[2], b = x - H.o[0], cw = dy * H.w[1] + dz * H.w[2], s = H.s;
  // 6s51: on the back of the hand (cw < 0) the field is read a little farther back between the knuckles, so the skin sinks there
  const c = cw < 0 ? cw - valleyDepth(a, b, H) * sstep(-cw / (0.7 * s)) : cw;
  const e = Math.max(-(HAND_START + 0.5) * s - a, a - H.HL - 2 * s, -9 * s - b, b - 9 * s, -7 * s - c, c - 8 * s);
  // far from the hand: the nearest point of the hand is at least this far (the hand lies inside this box). 6s8: only beyond 2 cm, so the pop between this bound and the
  // true distance (a jump of up to a centimetre) lies where the forearm's blend (1.6 cm) cannot see it: with the limit at 0.5 cm it made a dark ring round the wrist.
  if (e > 2.0 * s) return e;
  // the palm: a rounded box whose breadth and thickness follow the knots, ended round at the knuckles
  const K = H.palm; let i = 0;
  const ac = a < K[0][0] ? K[0][0] : a > K[K.length - 1][0] ? K[K.length - 1][0] : a;
  while (i < K.length - 2 && ac > K[i + 1][0]) i++;
  const t = sstep((ac - K[i][0]) / (K[i + 1][0] - K[i][0])), hb = K[i][1] + (K[i + 1][1] - K[i][1]) * t + HAND_WRIST_W * s * sstep((1.5 * s - a) / (3 * s)), ht = K[i][2] + (K[i + 1][2] - K[i][2]) * t;
  // 6s14: the plate is domed across the hand (its middle line 0.3 cm toward the back, the palm hollowed by as much) and its sides are fully rounded, so the back has no flat top with an edge
  // 6s24: the plate's section is a superellipse (HAND_N, the foot's kind of section: its curvature starts at nothing at the top and grows to the sides, with no flat top and no edge where
  // the turning suddenly starts: the rounded box's quarter circles started at 0.7 per cm, a rim round the back of the hand), domed HAND_DOME cm toward the back from 3 cm before the wrist
  // on (a dome that ended at the wrist's end cap stood 0.4 cm above the forearm: a ridge across the wrist)
  const rb0 = Math.min(Math.abs(b) / hb, 1), cs = -HAND_DOME * s * (1 - rb0 * rb0) * sstep((a - HAND_DOME_A0 * s) / (HAND_DOME_RAMP * s));
  const d2 = superEllipse2(b, c - cs, hb, ht, HAND_N);
  // the far end is an arc (the knuckle line: the middle finger's base is the furthest, the index and the little finger's are nearer the wrist)
  const rb = Math.min(Math.abs(b) / (H.HB / 2), 1), da = Math.max(-HAND_START * s - a, a - H.palmEnd - (HAND_END_R - 1.8) * s + 3.2 * s * rb * rb);
  const r1 = HAND_END_R * s, u1 = d2 + r1, u2 = da + r1;   // the corners of the palm are rounded
  let d = Math.hypot(u1 > 0 ? u1 : 0, u2 > 0 ? u2 : 0) + Math.min(Math.max(u1, u2), 0) - r1;
  for (const e2 of H.bulges) d = smin(d, ellipsoid(a, b, c, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  for (const e2 of H.webs) d = smin(d, ellipsoid(a, b, c, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  for (const tn of H.tendons) d = smin(d, tubeSd(a, b, c, tn.P, tn.R), 0.3 * s);
  const hl = H.hollow; d = smax(d, -ellipsoid(a, b, c, hl[0], hl[1], hl[2], hl[3], hl[4], hl[5]), 1.0 * s);
  // 6s14: the fingers are joined to each other with a small blend (their clefts stay open) and then to the palm with a wide one (soft roots, no sharp grooves)
  let df = 1e9;
  for (const f of H.fingers) {
    let g = smin(chainSd(a, b, c, f.ch), nailSd(a, b, c, f.nail), 0.1 * s);
    for (const cr of f.creases) g = smax(g, -frameSd(a, b, c, cr), 0.2 * s);
    df = smin(df, g, 0.2 * s);
  }
  d = smin(d, df, 0.5 * s);
  return smin(smin(d, chainSd(a, b, c, H.thumb), 0.5 * s), nailSd(a, b, c, H.thumbNail), 0.1 * s);
}

// ---- the arm (step 6s8) ----
// Local axes of the arm, in cm, from the shoulder joint centre P0: t along the arm's axis (down the arm), u across it, outward (away from the
// trunk), q across it, forward (the body faces -x, so q = -x). The arm is a loft of oval sections along t (half width across u, half depth in front and
// behind the centre, and the centre's own offset), as the foot's body is a loft, with the bones and the muscles added as ellipsoids united with it (smin)
// and the hollows carved out (smax). The joint positions and the lengths are the surveyed ones (bodyFrame); the circumferences at the biceps, the
// forearm's fullest part and the wrist are surveyed (ANSUR II) and body.test.js measures them on the skin. Every other number here is shape: the artist's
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

function armPiece(P0, dir, tE, F, s) {
  const tW = tE + F.forearmLength;
  // sections [t, half width across, half depth in front, half depth behind, centre across, centre in front], t from the joint centre
  const rows = [
    [0.0, 4.8, 4.9, 4.9, 0, 0],   // the loft starts inside the deltoid and the shoulder girdle (its flat end is hidden there; 1.5 cm higher it cut a sliver at the shoulder's top)
    [5.0, 4.4, 4.6, 4.6, 0, 0], [10.0, 4.8, 3.9, 3.9, 0, 0], [15.0, 5.5, 3.7, 3.7, 0, 0],
    [20.0, 5.5, 3.7, 3.8, 0, 0], [25.0, 4.4, 3.6, 3.8, 0, 0],
  ];
  const E = tE / s;   // the elbow's distance from the joint, in unscaled cm
  const fore = [
    [E, 3.9, 3.7, 3.8, 0, 0], [E + 5, 4.0, 3.7, 3.7, 0, 0], [E + 10, 3.8, 3.6, 3.5, 0, 0], [E + 15, 3.2, 3.4, 3.2, 0, 0], [E + 20, 2.9, 3.4, 3.2, 0, 0],
    [E + 25, 2.3, 3.0, 2.9, 0, 0], [E + F.forearmLength / s, 2.0, 2.85, 2.8, 0, 0], [E + F.forearmLength / s + 1.5, 2.0, 3.4, 3.4, 0, 0],
  ];
  const knots = [...rows, ...fore].map(r => [r[0] * s, ...r.slice(1).map(x => x * s)]);
  // ellipsoids [t, u, q, half sizes along t, u, q, blend]: united
  const el = (t, u, q, rt, ru, rq, k) => [t * s, u * s, q * s, rt * s, ru * s, rq * s, k * s];
  const solids = [
    el(17.2, 0.4, 2.8, 9.0, 3.0, 3.5, 1.6),       // the biceps: a long belly in front
    el(14.0, -0.8, -2.7, 10, 3.0, 3.5, 1.6),       // the triceps, long head (toward the body)
    el(13.0, 2.4, -2.2, 9, 2.4, 2.8, 1.4),         // the triceps, lateral head (outside)
    el(26.0, 0, -3.2, 4, 2.4, 1.0, 1.0),           // the triceps tendon: a flatter plate above the elbow
    el(25.0, -2.9, 1.0, 4, 1.4, 1.6, 1.0),         // the brachialis, inner side
    el(25.0, 3.0, 1.0, 4, 1.3, 1.5, 1.0),          // the brachialis, outer side
    el(E + 0.8, -0.1, -3.2, 1.6, 1.8, 1.9, 0.7),   // the olecranon: a blunt point behind the elbow
    el(E - 1.2, -3.5, -0.5, 1.0, 0.7, 0.8, 1.3),   // the medial epicondyle (inner side): a small blunt knob about 1.5 cm across, blending into the flexor mass
    el(E - 1.2, 3.3, -0.4, 0.9, 0.5, 0.7, 1.1),    // the lateral epicondyle (fainter)
    el(E + 9, -1.9, 0.3, 10.5, 2.6, 3.1, 2.2),     // the flexor mass (inner side): long, so it swells gradually below the epicondyle
    el(E + 6, 2.3, 1.8, 8.5, 2.6, 2.9, 1.8),       // the brachioradialis (outer, in front)
    el(E + 8, 1.5, -2.0, 8.5, 2.7, 3.0, 1.8),      // the extensor mass (outer, behind)
    el(E + 25.0, -0.3, -2.9, 1.2, 1.0, 0.8, 0.9),  // the ulna's head (little-finger side, behind)
    el(E + 25.8, 0.2, 2.95, 0.9, 0.7, 0.6, 0.9),      // the radial styloid (thumb side, in front)
  ];
  // hollows [same]: carved out
  const carves = [
    el(E + 0.8, -0.2, 4.9, 3.2, 2.6, 1.7, 2.0),    // the cubital fossa, in front of the elbow
    // the furrow along the ulna between the flexors and the extensors: a soft hollow about 2 mm deep and 3 cm wide that fades in from about 5 cm below the olecranon and out toward the
    // wrist. (6s18: it was 0.7 cm across with a blend of 2.4 cm, and a smooth maximum with a blend that wide takes up to a quarter of the blend off the skin wherever the two surfaces
    // are within the blend: a terrace 0.8 cm deep with a wall of 64 degrees, and, where the carve's tip grazed the skin, a field flat to 0.01 cm over 0.4 cm of depth, so the skin
    // jumped 0.22 cm between two samples: the dark V "scratch". Now the carve lies just outside the skin, so the blend alone makes the hollow, and the blend is 1 cm)
    el(E + 16, -1.2, -4.8, 10, 1.1, 0.6, 1.0),
  ];
  // the deltoid: the three heads [t, u, q, half sizes, blend], united with the shoulder girdle (not with the arm), tapering to a point on the outside
  const deltoid = [
    el(6.5, 1.6, 2.9, 9.5, 3.2, 3.4, 0.8),        // the collarbone's head, in front
    el(6.0, 2.3, 0.0, 9.5, 2.7, 3.7, 0.8),        // the acromion's head, on top and outside
    el(6.5, 1.8, -3.0, 9.5, 3.2, 3.3, 0.8),       // the shoulder blade's head, behind
  ];
  return {
    o: [...P0], dy: dir[1], dz: dir[2], s, tE, tW, tEnd: tW + 1.5 * s, loft: armLoft(knots), solids, carves, deltoid,
    // where the circumferences are measured (body.test.js): the biceps level, the forearm's fullest part, the wrist (just above the styloid processes, the narrowest part)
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
  for (const e of A.carves) d = smax(d, -armEll(t, u, q, e), e[6]);
  return d;
}
// the deltoid's distance (the cap over the shoulder)
export function deltoidSd(x, y, az, A) {
  const [t, u, q] = armLocal(x, y, az, A);
  let d = 1e9;
  for (const e of A.deltoid) { const v = armEll(t, u, q, e); d = d === 1e9 ? v : smin(d, v, e[6]); }
  return d;
}

// ---- the foot (steps 6s2, 6s5, 6s5b) ----
// Local axes: f from the back of the heel toward the toes (forward = -x), y up, g across from the foot's midline (the outer side is +g, the arch side
// -g). Shape unless said: the heel (a pad over the calcaneus: round in side view and from above), the dorsum (the roof of the tarsus and metatarsals:
// the instep is highest on the inner side, the outer border is lower), the sole (flat on the floor along the outer border, the heel and the ball; the
// inner border lifted off the floor under the arch), five separate toes with the big toe longest and thickest, and the ankle bones, the inner one
// higher and further forward than the outer; footLength (heel to the longest toe), footBreadth (at the ball) and bimalleolarBreadth (across the two
// ankle bones) are surveyed figures. A toe is a chain (see the hand): elliptic sections along its joints (the knuckle at the middle joint, the pulp at the
// tip), the pad on the sole side, the nail plate on top.
// The body of the foot is a loft: at each f an oval section (a half ellipse on the inner side, another on the outer side, joined at the crest of the
// instep), cut by the sole, whose inner part is lifted by the arch. Nothing of the foot acts above FOOT_TOP: there the leg is the leg (a field that
// stops short at a height leaves a step in the skin, a ring round the ankle: the cause of the ring the first foot had at about 13.5 cm).
export const FOOT_TOP = 17;
const FOOT_FADE = 2.2;   // cm above FOOT_TOP, outside which the far bound is returned (the leg joins the foot with a blend of 1 cm: farther than this the foot cannot reach it)
// the Achilles tendon as one smooth cord: its middle line f(y) and its radius r(y) are natural cubic splines through the key points (a polyline tube has a joint at every key point, a line of sudden curvature across the heel).
// cordSpline: the keys y[] (ascending) and the values v[]; the second derivatives m[] from the tridiagonal system
function cordSpline(Y, V) {
  const n = Y.length, m = new Array(n).fill(0), c = new Array(n).fill(0), d = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const h0 = Y[i] - Y[i - 1], h1 = Y[i + 1] - Y[i], r = 2 * (h0 + h1) - h0 * (i > 1 ? c[i - 1] : 0);
    c[i] = h1 / r; d[i] = (6 * ((V[i + 1] - V[i]) / h1 - (V[i] - V[i - 1]) / h0) - h0 * (i > 1 ? d[i - 1] : 0)) / r;
  }
  for (let i = n - 2; i >= 1; i--) m[i] = d[i] - c[i] * m[i + 1];
  return { Y, V, m };
}
function cordAt(S, y) {
  const { Y, V, m } = S, n = Y.length;
  let i = 0; while (i < n - 2 && y > Y[i + 1]) i++;
  const h = Y[i + 1] - Y[i], a = (Y[i + 1] - y) / h, b = (y - Y[i]) / h;
  return a * V[i] + b * V[i + 1] + ((a * a * a - a) * m[i] + (b * b * b - b) * m[i + 1]) * h * h / 6;
}
// the distance to the cord: the point's own height clamped to the cord's ends (the ends are inside the heel and the calf)
function cordSd(f, y, g, A) {
  const yc = y < A.fS.Y[0] ? A.fS.Y[0] : y > A.fS.Y[A.fS.Y.length - 1] ? A.fS.Y[A.fS.Y.length - 1] : y;
  return Math.hypot(f - cordAt(A.fS, yc), g, y - yc) - cordAt(A.rS, yc);
}
function footPiece(ankle, F, s) {
  const FL = F.footLength, FB = F.footBreadth, heelX = ankle[0] + 4.9 * s;
  // the sections of the body of the foot: rows [f, centre of the ellipses across, half width on the inner side, on the outer side, height of the crest, height of the ellipses'
  // centre, the exponent of the section (2 an ellipse, larger squarer)]; a smooth curve through them (no steps). The foot is widest (footBreadth) at the ball, f 17.8 to 19.
  const hb = FB / s / 2;
  const body = curveRows([
    [2.6, 0.0, 2.2, 2.3, 5.0, 1.9, 2.4], [4.0, -0.1, 3.0, 3.15, 7.0, 2.4, 2.4], [6.5, -0.3, 3.4, 3.7, 8.1, 2.8, 2.4],
    [8.8, -0.6, 3.3, 4.2, 8.0, 2.8, 2.45], [11.0, -0.9, 3.25, 5.0, 7.5, 2.7, 2.5], [13.2, -1.0, 3.35, 5.1, 6.9, 2.5, 2.55],
    [15.2, -0.9, 3.7, 5.2, 6.1, 2.3, 2.6], [17.0, -0.8, hb - 0.2, hb - 0.4, 5.2, 1.9, 2.6], [18.6, -0.75, hb - 0.05, hb - 0.1, 4.5, 1.55, 2.6],
    [20.3, -0.7, hb - 0.4, hb - 0.9, 3.4, 1.3, 2.6], [22.0, -0.75, hb - 1.2, hb - 2.0, 2.4, 1.0, 2.6],
  ].map(k => [k[0] * s, k[1] * s, k[2] * s, k[3] * s, k[4] * s, k[5] * s, k[6]]));
  // toes, from the big toe: [f of the first joint, g, f of the tip, size, the lift of the middle joints above the straight line, the turn of the tip toward the big toe, half width at the base, the height of the
  // sections (1 = the second toe's), the roll about the toe's own axis (the nail turns toward the outer side)]
  // The first joints lie on an oblique line (the second toe's furthest forward, the fifth's furthest back); the toes lie side by side, touching over their first halves and with a cleft of 0.2 to 0.45 cm
  // over their front halves (6s17: it was 0.5 to 1 cm); each is shorter, narrower and lower than the one inside it, and the fifth is low, turned in and rolled.
  const spec = [
    [21.2, -3.85, FL / s, 1.00, 0.08, 0, 1.30, 1, 0],
    [20.9, -1.42, FL / s - 1.2, 1.00, 0.35, 0, 0.93, 1.0, 0],
    [20.4, 0.66, FL / s - 2.6, 1.00, 0.33, -0.15, 0.84, 0.94, 0.06],
    [19.7, 2.52, FL / s - 3.7, 1.00, 0.30, -0.25, 0.76, 0.88, 0.14],
    [18.9, 4.2, FL / s - 4.5, 1.00, 0.25, -0.5, 0.66, 0.78, 0.25],
  ];
  const toes = spec.map(([f0, g0, f1, sz, lift, curl, hw, dz, roll], n) => {
    const big = n === 0;
    // sections along the toe [position 0..1, half width, depth on the sole side, depth on top], in cm: the knuckle (the middle joint) stands up on top, the shaft is thinner, the tip has the full pulp
    const rowsBig = [[0, 1.22, 1.30, 1.25], [0.28, 1.14, 1.26, 1.18], [0.52, 1.15, 1.26, 1.12], [0.70, 1.22, 1.20, 1.04], [0.86, 1.24, 1.18, 0.92], [1.0, 1.15, 1.10, 0.80]];
    const rowsLes = [[0, 1.0, 1.0, 1.06], [0.3, 0.95, 0.92, 0.92], [0.55, 0.97, 0.90, 1.26], [0.72, 0.93, 0.84, 0.78], [0.88, 0.96, 0.84, 0.62], [1.0, 0.84, 0.80, 0.46]];
    const rows = big ? rowsBig : rowsLes.map(r => [r[0], r[1] * hw, r[2] * hw * 1.3 * dz, r[3] * hw * 1.22 * dz]);
    const last = rows[rows.length - 1];
    const ft = f1 - (0.85 * last[1] + 0.2 * last[2]) * sz;   // the end of the last segment; the cap adds the rest to the tip
    const P = [], R = [];
    for (const r of rows) {
      const q = r[0];
      // the centre line: the sole of the toe is on the floor; the big toe's tip turns up a little, the others arch at their middle joints; the fifth curls in toward the fourth
      const y = r[2] + (big ? 0.2 * q * q * q : lift * 0.45 * Math.sin(Math.PI * Math.pow(q, 1.3)));   // the arch: the toe rises a little at the middle joint (q 0.6; the underside stays within 0.2 cm of the floor, so each toe is one run on the floor) and the knuckle stands up on top (the section depths), down to the pad on the floor at the tip
      P.push([(f0 + (ft - f0) * q) * s, y * s * sz, (g0 + curl * q * q) * s]); R.push([r[1] * sz * s, r[2] * sz * s, r[3] * sz * s]);
    }
    const pad = [0, -Math.cos(roll), -Math.sin(roll)], ch = chain(P, R, pad);   // roll: the pad side turns toward the inner side, so the nail faces a little outward
    // the nail plate: a flat oval lying on the back of the last two segments, standing 0.1 cm proud of the skin; [centre, frame d (along the toe), s (across), m (toward the sole), half sizes]
    const i0 = P.length - 3, A = P[i0], B = P[P.length - 1], dd = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], dl = Math.hypot(dd[0], dd[1], dd[2]);
    const dv = dd.map(v => v / dl), mv0 = pad, kk = dv[0] * mv0[0] + dv[1] * mv0[1] + dv[2] * mv0[2], mv = [mv0[0] - kk * dv[0], mv0[1] - kk * dv[1], mv0[2] - kk * dv[2]], ml = Math.hypot(mv[0], mv[1], mv[2]), mvn = mv.map(v => v / ml);
    const sv = [dv[1] * mvn[2] - dv[2] * mvn[1], dv[2] * mvn[0] - dv[0] * mvn[2], dv[0] * mvn[1] - dv[1] * mvn[0]];
    const nr = big ? [0.95, 0.9, 0.2] : [0.36 + 0.1 * hw, 0.74 * hw, 0.15], tN = big ? 0.5 : 0.5, topD = R[i0][2] * (1 - tN) + R[P.length - 1][2] * tN;
    const cN = [0, 1, 2].map(k => A[k] + dd[k] * tN - mvn[k] * (topD - (nr[2] - (big ? 0.09 : 0.05)) * s * sz));
    return { ch, nail: { o: cN, d: dv, s: sv, m: mvn, r: nr.map(v => v * s * sz), k: (big ? 0.32 : 0.45) * s } };
  });
  // the skin between neighbouring toes at their bases (the web): [f, y, g, rf, ry, rg, blend]
  const he = [1.27, 0.90, 0.82, 0.74, 0.64];   // the toes' half widths over their first segments (the big toe at its neck and pad, the others from hw)
  const webs = [0, 1, 2, 3].map(i => { const A = spec[i], B = spec[i + 1]; return [(Math.max(A[0], B[0]) + 1.0) * s, 1.05 * s, (A[1] + he[i] + B[1] - he[i + 1]) / 2 * s, 1.5 * s, 0.72 * s, 0.6 * s, 0.5 * s]; });
  // the tendon of the big toe's extensor, which shows on the back of a lean foot (they lie on the section's crest): [f where it starts, g there, f where it ends, g there, radius, height above the skin]
  const ridges = [[8.8, -1.4, 21.0, -3.7, 0.8, 0.14]]
    .map(r => ({ f0: r[0] * s, g0: r[1] * s, f1: r[2] * s, g1: r[3] * s, r: r[4] * s, h: r[5] * s }));
  // soft masses that show under the skin [f, y, g, rf, ry, rg, blend]: the base of the fifth metatarsal on the outer border (a small bump) and the ball pad, the fat and the heads of the metatarsals
  // under the roots of the toes (so the toes start from a thick forefoot)
  // the ball pad: the fat and the heads of the metatarsals under the roots of the toes, so the toes start from a thick forefoot [f, y, g, rf, ry, rg, blend]
  const knobs = [[14.3 * s, 2.0 * s, 3.55 * s, 1.5 * s, 1.0 * s, 0.85 * s, 0.9 * s], [20.5 * s, 1.25 * s, -2.4 * s, 1.7 * s, 1.25 * s, 2.0 * s, 0.8 * s], [19.8 * s, 1.0 * s, 2.0 * s, 1.6 * s, 1.0 * s, 2.5 * s, 0.8 * s]];
  return {
    heelX, z0: ankle[2], FL, body, toes, webs, ridges, knobs, s,
    heel: [4.1 * s, 3.2 * s, 0.1 * s, 3.9 * s, 3.2 * s, 3.1 * s],      // the heel: the calcaneus under its fat pad (round from the side and from above); centre f, y, g and half sizes
    // the Achilles tendon: a cord down the back of the ankle into the heel bone; it fades into the calf above (a thin end inside the leg, so the foot's reach stops at FOOT_TOP)
    achilles: { fS: cordSpline([2.0 * s, 4.2 * s, 6.5 * s, 9 * s, 12 * s, 17 * s], [3.0 * s, 2.5 * s, 2.4 * s, 3.0 * s, 3.2 * s, 3.2 * s]), rS: cordSpline([2.0 * s, 4.2 * s, 6.5 * s, 9 * s, 12 * s, 17 * s], [0.9 * s, 1.5 * s, 1.5 * s, 1.1 * s, 1.0 * s, 0.15 * s]) },   // (see cordSd)
    // the shallow hollows beside the Achilles tendon behind the ankle bones (carved from the leg, see bodySd): [f, y, g, rf, ry, rg]
    hollows: [[1.3 * s, 9.2 * s, 2.7 * s, 1.2 * s, 3.2 * s, 1.35 * s], [1.3 * s, 9.2 * s, -2.7 * s, 1.2 * s, 3.2 * s, 1.35 * s]],
    groove: [2.4 * s, 6.3 * s, 3.9 * s, 1.5 * s, 1.0 * s, 1.0 * s],
    ankleBones: [
      [4.5 * s, F.ankleHeight + 1.3 * s, (F.bimalleolarBreadth / 2 - 0.75 * s), 1.05 * s, 1.7 * s, 0.75 * s],   // outer (lateral malleolus): its outside is half the bimalleolar breadth from the midline
      [6.1 * s, F.ankleHeight + 2.3 * s, -(F.bimalleolarBreadth / 2 - 0.8 * s), 1.3 * s, 1.8 * s, 0.8 * s],  // inner (medial malleolus): higher and further forward
    ],
  };
}

// a nail plate: a thin rounded rectangle (half sizes a along the toe, b across, c thick, corners of radius rc, edges rounded by rw) in the frame of the nail
function plateSd(a, b, c, n) {
  const x = a - n.o[0], y = b - n.o[1], z = c - n.o[2];
  const u = x * n.d[0] + y * n.d[1] + z * n.d[2], v = x * n.s[0] + y * n.s[1] + z * n.s[2], w = x * n.m[0] + y * n.m[1] + z * n.m[2];
  const [ha, hb, hc] = n.r, rc = 0.7 * Math.min(ha, hb), rw = 0.8 * hc;
  const qu = Math.abs(u) - ha + rc, qv = Math.abs(v) - hb + rc, dp = Math.hypot(qu > 0 ? qu : 0, qv > 0 ? qv : 0) + Math.min(Math.max(qu, qv), 0) - rc;
  const q1 = dp + rw, q2 = Math.abs(w) - hc + rw;
  return Math.hypot(q1 > 0 ? q1 : 0, q2 > 0 ? q2 : 0) + Math.min(Math.max(q1, q2), 0) - rw;
}

// the distance to a superellipse (exponent n; n = 2 is the ellipse, larger is squarer) in a plane: (F - 1) / |grad F|, F = (|u/ru|^n + |v/rv|^n)^(1/n)
function superEllipse2(u, v, ru, rv, n) {
  const pu = Math.abs(u) / ru, pv = Math.abs(v) / rv, F = Math.pow(Math.pow(pu, n) + Math.pow(pv, n), 1 / n) || 1e-9, k = Math.pow(F, 1 - n);
  const gu = k * Math.pow(pu, n - 1) / ru, gv = k * Math.pow(pv, n - 1) / rv;
  return (F - 1) / (Math.hypot(gu, gv) || 1e-9);
}

export function footSd(x, y, az, Fp, s) {
  const f = Fp.heelX - x, g = az - Fp.z0;
  const e = Math.max(-4 * s - f, f - Fp.FL - 3 * s, Math.abs(g) - 9 * s, y - (FOOT_TOP + FOOT_FADE) * s);
  if (e > 2.0 * s) return e;   // the foot cannot reach farther than this (the blend with the leg is 1.6 cm), so the bound ends the foot's effect without a step
  const hl = Fp.heel;
  let d = vault(f, y, g, hl[0], hl[1], hl[2], hl[3], hl[4], hl[5], 2.0, 2.1);   // nearly an ellipsoid: the back of the heel is a round arc from the sole up to the Achilles
  if (f < 9 * s) d = smin(d, cordSd(f, y, g, Fp.achilles), 0.4 * s);
  // the loft: the section at f (clamped to the first and last row, the ends are rounded off below)
  const f0 = 2.6 * s, f1 = 22.0 * s, fc = f < f0 ? f0 : f > f1 ? f1 : f, kv = Fp.body(fc, _fk), gc = kv[0], nn = kv[5], la = (f - 12.0 * s) / (6.8 * s), lift = la > -1 && la < 1 ? 1.95 * s * (1 - la * la) : 0;   // the arch: a dome of 1.95 cm over the inner border, from f 5.2 to 18.8, highest at 12
  // behind the ankle the loft is made narrower and lower (by up to 40 % of its width at the heel) so that the heel's own round shape, not the loft's squarer section, is the back of the foot; the sole stays flat
  const wh = 1 - sstep((f - 1.0 * s) / (8.0 * s)), aI = kv[1] * (1 - 0.4 * wh), aO = kv[2] * (1 - 0.4 * wh), T = kv[3] * (1 - 0.12 * wh), yc = kv[4] * (1 - 0.12 * wh);
  // the outer half of the section is lower: the outer border is a rounded wall, the inner side slopes up to the crest; the two halves change over into each other within 1.2 cm of the crest
  const pl = 0.05 * s * sstep((f - 4.5 * s) / (3 * s)) * sstep((17.5 * s - f) / (4 * s)), u = g - gc, bI = T - yc, bO = bI * 0.74, wO = sstep(u / (3.6 * s));
  const dEl = superEllipse2(u, y - yc, aI + (aO - aI) * wO, bI + (bO - bI) * wO, nn);
  // the sole: flat on the floor, the inner border lifted by the arch (the lift grows toward the inner border)
  const sole = Math.max(lift * sstep((gc + 0.35 * aI - g) / (1.1 * aI)), pl) - y;   // pl: the plantar surface lies a little off the floor between the heel pad and the ball, so the sole outline is not a straight line
  let sec = smax(dEl, sole, (0.55 + 0.9 * wh + 0.7 * sstep((-u - 1.0 * s) / (3 * s))) * s);   // rounder at the heel and under the arch's inner edge (no knife edge, no crease along the sole)
  // the tendons on the back of the foot lie on the crest of the section
  for (const rd of Fp.ridges) {
    const t = (f - rd.f0) / (rd.f1 - rd.f0), env = sstep(t * 2.5) * sstep((1 - t) * 3);
    if (env < 0.02) continue;
    const gi = rd.g0 + (rd.g1 - rd.g0) * (t < 0 ? 0 : t > 1 ? 1 : t), ui = gi - gc, wi = sstep(ui / (3.6 * s)), ai = aI + (aO - aI) * wi, bi = bI + (bO - bI) * wi, qi = Math.min(Math.abs(ui) / ai, 0.9);
    const rq = Math.pow(1 - Math.pow(qi, nn), 1 / nn), top = yc + bi * rq, slope = bi * Math.pow(qi, nn - 1) * Math.pow(1 - Math.pow(qi, nn), 1 / nn - 1) / ai, deep = rd.r * Math.sqrt(1 + slope * slope);   // (the tube sits deeper on a slope, so it stays inside the skin where its height is zero)
    sec = smin(sec, Math.hypot(g - gi, y - (top - deep + rd.h * env)) - rd.r, 0.9 * s * env);
  }
  // the front of the loft is an arc (the second toe's base the furthest forward, the fifth's the nearest); behind f0 the heel ellipsoid is the foot
  const gg = (g + 1.0 * s) / (4.6 * s), rE = 1.1 * s, fEnd = f1 - (0.3 + 0.8 * gg * gg) * s - rE, ex = f < f0 ? f0 - f : f - fEnd;
  const q1 = sec + rE, q2 = ex;   // the end is rounded (radius rE): a rounded box's end
  d = smin(d, Math.min(Math.max(q1, q2), 0) + Math.hypot(q1 > 0 ? q1 : 0, q2 > 0 ? q2 : 0) - rE, 2.0 * s);
  for (const e2 of Fp.webs) d = smin(d, ellipsoid(f, y, g, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  for (const e2 of Fp.knobs) d = smin(d, ellipsoid(f, y, g, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  if (f > 16 * s) for (const tj of Fp.toes) d = smin(smin(d, chainSd(f, y, g, tj.ch, 0.18 * s), 0.35 * s), plateSd(f, y, g, tj.nail), tj.nail.k);   // (the nail is a smooth raised plate joined with 0.32 cm: a groove narrower than the skin grid's 0.25 cm cell prints as a cut, and a sharper rim read as a dark diagonal mark at the big toe's tip)
  for (const e2 of Fp.ankleBones) d = smin(d, ellipsoid(f, y, g, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), 0.45 * s);
  const pg = Fp.groove; d = smax(d, -ellipsoid(f, y, g, pg[0], pg[1], pg[2], pg[3], pg[4], pg[5]), 0.7 * s);   // the soft groove behind and below the outer ankle bone (the peroneal tendons run in it)
  return smax(d, -y, 0.1 * s);   // the sole is on the floor (a soft contact: the rim of the sole rolls into it)
}
const _fk = [0, 0, 0, 0, 0, 0];

// ---- the leg (step 6s9) ----
// The leg from the buttock fold to the ankle is built for the mean man (FIG) in his frame and evaluated at the point taken into it (the stature's scale about
// the feet), like the face; every number below is in cm. It is a loft of sections along the height (each section two half ellipses across, sharing the
// front-back depth at the apex, so the inner side can be flatter than the outer), with the bones and the muscles added as ellipsoids united with it (smin) and
// the hollows carved out (smax), as the arm is. The joints are the surveyed ones (FIG: hip at the trochanter's height, the kneecap's middle at kneeHeight,
// the ankle); the circumferences of the upper thigh (under the buttock fold), the lower thigh, the calf and the ankle are surveyed (ANSUR II) and body.test.js
// measures them on the skin. Every other number is shape: a lean adult man's leg from the bones and muscles:
//  - the thigh: the quadriceps in front (the rectus femoris down the middle, the vastus lateralis broad on the outside, the vastus medialis a teardrop above the
//    inner knee), the adductors filling the inner thigh high up, the iliotibial band a groove down the outside, the
//    hamstrings behind (the biceps femoris outside, the semitendinosus and the semimembranosus inside) parting above the knee;
//  - the knee: the kneecap a rounded plate, the patellar tendon below it down to the tibial tuberosity with a soft hollow on each side, the head of the fibula a
//    knob on the outer side below the joint, the hollow behind the knee (the popliteal fossa) between the hamstring tendons;
//  - the calf: the two heads of the gastrocnemius (the inner lower and bigger), the soleus showing at the sides below them, the belly narrowing into the Achilles
//    tendon (a cord; its hollows each side, behind the ankle bones, are the foot's: a hollow beside the calf's bulge higher up makes a surface that a ray from the leg's axis crosses twice, which the ankle test of body.test.js reads as a ring); in front the shin's sharp edge (the tibial crest) with the tibialis anterior on its outer side.
// A section: [height, inner edge z, z of the apex (the deepest front to back), outer edge z, front x, back x, exponent]. z is across (the leg at +z), x front-back
// (the front is -x). The legs' axis runs from the hip (z 8.0) through the knee (z 7.6) to the ankle (z 7.2).
const LEG_ROWS = [
  // 6s15: the leg runs on above the buttock's fullest part (y 89) inside the trunk and its section shrinks as 1 - t^2 (t = the height over y 89 in 14 cm) to a speck at y 103, so its top is never
  // on the skin and its blend with the trunk fades smoothly. A top at y 93 (a flat cap, a section narrower than the one below it) left a ledge across the buttocks and the hips, and rows that bent
  // at y 89 printed a line of sudden curvature there (the surface turned 13 degrees per cm after running straight for 2 cm)
  [103, 7.0, 8.26, 8.8, 0.74, 2.06, 2.3], [101, 6.2, 9.0, 10.5, -1.52, 4.32, 2.3], [99, 5.1, 9.0, 12.37, -3.99, 6.79, 2.3], [97, 4.4, 9.0, 13.89, -6.01, 8.81, 2.3],
  [95, 3.7, 9.0, 15.08, -7.58, 10.38, 2.3], [93, 2.8, 9.0, 15.92, -8.7, 11.5, 2.3], [91, 1.4, 9.0, 16.43, -9.38, 12.18, 2.3],
  // 6s21: the inner thighs part in an inverted V that opens steadily from the crotch (the narrowest gap across the midline: 1.6 cm at y 82, 2.8 at 74, 3.5 at 66, 4.0 at 60; it was two walls 1.4 to 1.6 cm apart from y 83 to 77
  // and 2.1 to 2.4 from y 74 to 62). The inner edge (2nd number) is the loft's own; the torso's blend (to y 77), the adductors and the inner hamstring bulk also pull the surface in, so the rows are fitted
  // against the gap measured on the skin (kit/body.test.js, 6s21). The outer edge is a little wider from y 81 to 72 to keep the upper thigh's girth (the inner wall moved out).
  [89, 0.0, 8.8, 16.6, -9.6, 12.4, 2.3], [86, 0.4, 8.7, 16.6, -9.8, 12.3, 2.3], [83.5, 0.900, 8.70, 16.70, -10.00, 11.60, 2.3], [81, 0.930, 8.63, 16.85, -10.21, 11.46, 2.3], [78, 0.930, 8.50, 16.65, -10.15, 11.05, 2.3], [75, 1.190, 8.38, 16.30, -9.85, 10.50, 2.3], [72, 1.732, 8.30, 15.85, -9.40, 9.90, 2.3], [68, 2.461, 8.17, 14.60, -8.60, 8.77, 2.3], [64, 2.916, 8.03, 13.90, -7.80, 7.87, 2.3], [60, 2.818, 7.90, 13.30, -7.00, 7.20, 2.25], [57, 2.515, 7.84, 12.76, -6.28, 6.48, 2.25],
  [55, 2.5, 7.8, 12.4, -5.8, 6.0, 2.2], [51, 2.9, 7.7, 12.1, -5.4, 5.5, 2.2],
  [48, 2.5, 7.6, 12.5, -5.3, 5.5, 2.2], [45, 2.6, 7.6, 12.4, -5.0, 5.6, 2.2],
  [41, 3.0, 7.6, 12.1, -4.8, 6.0, 2.2], [36, 3.6, 7.6, 11.6, -4.9, 7.4, 2.2], [32, 3.6, 7.5, 11.6, -4.6, 7.0, 2.2], [27, 3.3, 7.45, 11.8, -4.3, 5.9, 2.2],
  // 6s13: the leg's lowest rows are not a pipe that runs on to y 2 inside the foot: the back stays in line with the Achilles, and from y 11 down the front runs forward and down (the front of the shin
  // curving into the instep in one long concave sweep); under y 7 these rows are inside the foot
  [22, 3.7, 7.4, 11.3, -4.0, 4.9, 2.2], [17, 3.7, 7.3, 11.1, -3.8, 3.4, 2.2], [14, 3.5, 7.2, 11.0, -3.7, 3.0, 2.2],
  [11, 3.6, 7.15, 10.8, -3.9, 2.9, 2.2], [8.5, 3.6, 7.1, 10.8, -5.0, 3.1, 2.2], [6.5, 3.4, 7.1, 10.9, -6.4, 3.4, 2.2], [5, 3.4, 7.1, 10.9, -7.0, 3.6, 2.2], [2, 3.5, 7.1, 10.7, -7.0, 3.0, 2.2],
];
const LEG_Y_TOP = 103, LEG_Y_END = 2;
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
const LEG_SOLIDS = [
  // the thigh, in front: the rectus femoris down the middle, the vastus lateralis (broad, outer), the vastus medialis (a teardrop low on the inner side)
  legOn('F', 67, 8.3, 2.6, 13, 3.0, 3.5, 1.4), legOn('F', 62, 11.0, 3.4, 13, 3.4, 3.5, 1.7), legOn('F', 54.5, 4.8, 2.5, 5.5, 2.6, 2.4, 1.5, 14), legOn('F', 53.5, 7.9, 1.6, 5.0, 2.6, 2.0, 0.9),
  // the adductors fill the inner thigh high up (the sartorius, a diagonal ridge, is left out: its pointed ends left tick marks near the groin); 6s21: sunk 1.5 cm deeper, so they no longer narrow the gap at y 77 to 84
  legOn('I', 75, -0.5, 6.5, 9.0, 3.0, 2.0, -1.2),
  // behind: the biceps femoris (outer) and the semitendinosus and semimembranosus (inner; 6s21: further out and broader, its ridge turned the surface 40 degrees per cm and it narrowed the gap between the thighs by up to 1 cm)
  legOn('B', 66, 11.4, 3.4, 14, 3.4, 3.5, 1.5), legOn('B', 66, 7.0, 4.2, 15, 5.0, 3.0, 0.9),
  // the hamstring tendons either side of the hollow behind the knee (6s21: broad low ridges, 3.2 cm across and 0.3 high; they were rods 1.8 across and 0.8 high with the hollow cutting their flank, a cut down the inner back of the knee)
  legOn('B', 52, 11.0, 1.6, 6.5, 2.0, 1.6, 0.3), legOn('B', 52, 4.8, 1.6, 6.5, 2.0, 1.6, 0.3),
  // the knee: the kneecap, the patellar tendon, the tibial tuberosity, the head of the fibula, the two condyles of the thigh bone
  legOn('F', 49.6, 7.9, 1.5, 2.9, 2.7, 1.8, 0.8), legOn('F', 45.4, 7.9, 1.2, 3.2, 1.9, 1.6, 0.5), legOn('F', 42.8, 8.0, 1.3, 2.0, 1.6, 1.5, 0.5),
  legOn('O', 44.3, 0.5, 1.4, 1.5, 1.1, 1.0, 0.6), legOn('I', 50.0, 0.2, 3.4, 3.2, 1.5, 2.0, 0.4), legOn('O', 50.0, 0.8, 3.2, 3.2, 1.5, 2.0, 0.4),
  // the calf: the gastrocnemius' inner head (bigger, lower) and outer head, the soleus below showing at both sides
  legOn('B', 37.5, 5.0, 3.4, 8.5, 3.0, 2.5, 1.6), legOn('B', 38.5, 10.3, 3.0, 8.0, 2.8, 2.5, 1.3), legOn('O', 26, 2.0, 3.0, 9.0, 1.7, 1.6, 0.8), legOn('I', 25, 2.2, 3.0, 8.5, 1.7, 1.6, 0.8),
  // the shin: the tibialis anterior on the outer side of the crest, the tibial crest (the front edge, on the inner side of the front)
  legOn('F', 30, 10.0, 1.8, 10, 1.9, 1.4, 0.7), legOn('F', 27, 6.6, 1.0, 15, 1.2, 1.4, 0.4, 5),
];
const LEG_CARVES = [
  // the hollows beside the patellar tendon (6s21: shallower and narrower, the strip between them was a ridge turning 100 degrees per cm), the hollow and the crease behind the knee (6s21: wider, shallower), the groove of the iliotibial band down the outside
  legCut('F', 45.8, 4.6, 2.0, 2.6, 1.6, 3.4, 0.25), legCut('F', 45.8, 11.2, 2.0, 2.6, 1.6, 3.4, 0.25), legCut('B', 48.6, 7.6, 1.6, 4.0, 1.6, 3.0, 0.4),
  legEl(1.5, 66, 18.6, 2.4, 16, 2.4, 2.0),
  // the fold under the buttock (back, 83 cm), the furrow between the gastrocnemius' heads
  legCut('B', 83.0, 8.5, 2.5, 2.4, 8.0, 2.6, 1.0), legCut('B', 60, 8.0, 2.0, 9, 2.4, 2.6, 0.5), legCut('B', 37, 7.4, 1.0, 7, 1.2, 1.6, 0.5),
  // the hollows each side of the Achilles tendon above the heel: broad and shallow (the foot's own, behind the ankle bones, are below)
  legCut('B', 12.5, 5.0, 2.6, 6.5, 2.4, 3.0, 0.3, 6), legCut('B', 12.5, 9.4, 2.6, 6.5, 2.4, 3.0, 0.3, -6),
];
// the Achilles tendon: a cord from the gastrocnemius' end down to the heel's (the foot's own starts at y 17)
const LEG_ACHILLES = { P: [3.6, 27.0, 7.4, 3.0, 21.0, 7.3, 2.3, 17.0, 7.2, 2.2, 12.0, 7.2, 2.4, 8.0, 7.2], R: [1.2, 1.1, 0.95, 1.05, 1.15] };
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
  for (const e of LEG_SOLIDS) if (Math.abs(Y - e.c[1]) < e.r[1] + 6) d = smin(d, legEllSd(X, Y, Z, e), e.k);
  d = smin(d, tubeSd(X, Y, Z, LEG_ACHILLES.P, LEG_ACHILLES.R), 1.0);
  for (const e of LEG_CARVES) if (Math.abs(Y - e.c[1]) < e.r[1] + 4) d = smax(d, -legEllSd(X, Y, Z, e), e.k);
  return d * s;
}

// ---- the torso (step 6s4) ----
// The torso is a core (a stack of squared ellipses: the ribcage, the abdomen, the pelvis) with the surface anatomy of a lean adult man put on
// it as relief: each muscle or fold is a footprint in (y, |z|) that raises or sinks the skin along the core's own normal, by a height in cm
// (relief = displacement of the signed distance). Front reliefs act on the front half of the core, back reliefs on the back half.
// The core's sizes are ANSUR columns where a figure is named (chest, waist and hip breadths and depths, heights of the landmarks); the rest is
// "shape" (the artist's choice), like the rest of this file.
// a monotone cubic through rows [y, v1, v2, ...] (no overshoot, continuous slope): returns f(y, out)
function curveRows(rows) {
  const n = rows.length, m = rows[0].length - 1, ys = rows.map(r => r[0]);
  const sl = [];   // slopes per column
  for (let c = 1; c <= m; c++) {
    const d = [], t = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c] - rows[i][c]) / (ys[i + 1] - ys[i]));
    t[0] = d[0]; t[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    sl.push(t);
  }
  return (y, out) => {
    let i = 0;
    while (i < n - 2 && y > ys[i + 1]) i++;
    const h = ys[i + 1] - ys[i], t = (y - ys[i]) / h, t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    for (let c = 0; c < m; c++) out[c] = h00 * rows[i][c + 1] + h10 * h * sl[c][i] + h01 * rows[i + 1][c + 1] + h11 * h * sl[c][i + 1];
    return out;
  };
}

// the accumulated relief at a point: height (cm, positive = raised) and a bound of how fast it changes (used to keep the field a distance)
const _rl = { h: 0, s: 0 };
const SLOPE_MAX = 4;
const RELIEF_GAIN = 1.6;   // shape: how much the surface anatomy stands out (the skin is drawn translucent and softly lit: a 0.5 cm fold barely shows)
// a 'bump': an ellipse (half sizes across and along its axis, the axis turned by rot from +z toward +y) of height h, profile (1 - r^2)^p
// a 'region': a swelling over the outline of a muscle on the wall (a polygon [y, |z|, ...], mirrored across the midline), whose edges are soft: the outline is
// filled on a small grid, blurred (a Gaussian, sigma = w / 2) and the blurred mask m (0.5 on the outline) gives the height h * sstep(m) * (1 + dome * m2), where m2
// is the mask blurred 3 times as wide (the muscle is thicker in the middle). A blurred mask has none of the creases of a polygon's distance.
// the outline's corners are rounded: the points are the knots of a closed Catmull-Rom spline, sampled 8 times per segment
function smoothLoop(P) {
  const n = P.length / 2, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = [P[((i + n - 1) % n) * 2], P[((i + n - 1) % n) * 2 + 1]], p1 = [P[i * 2], P[i * 2 + 1]], p2 = [P[((i + 1) % n) * 2], P[((i + 1) % n) * 2 + 1]], p3 = [P[((i + 2) % n) * 2], P[((i + 2) % n) * 2 + 1]];
    for (let k = 0; k < 8; k++) {
      const t = k / 8, t2 = t * t, t3 = t2 * t;
      for (let c = 0; c < 2; c++) out.push(0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3));
    }
  }
  return out;
}
function insideLoop(P, y, z) {
  let inside = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const yi = P[i], zi = P[i + 1], yj = P[j], zj = P[j + 1];
    if ((zi > z) !== (zj > z) && y < (yj - yi) * (z - zi) / (zj - zi) + yi) inside = !inside;
  }
  return inside;
}
function blur2(a, ny, nz, rad, sig) {
  const k = []; let sum = 0;
  for (let i = -rad; i <= rad; i++) { const v = Math.exp(-0.5 * i * i / (sig * sig)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { let v = 0; for (let i = -rad; i <= rad; i++) { const zz = z + i; v += k[i + rad] * (zz < 0 ? a[y * nz] : zz >= nz ? a[y * nz + nz - 1] : a[y * nz + zz]); } t[y * nz + z] = v; }
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { let v = 0; for (let i = -rad; i <= rad; i++) { const yy = y + i; v += k[i + rad] * (yy < 0 ? t[z] : yy >= ny ? t[(ny - 1) * nz + z] : t[yy * nz + z]); } o[y * nz + z] = v; }
  return o;
}
function makeMask(P, sigma, c) {
  const pad = Math.ceil(9 * sigma / c) * c;
  let lo = 1e9, hi = -1e9, zh = -1e9;
  for (let i = 0; i < P.length; i += 2) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); zh = Math.max(zh, P[i + 1]); }
  const kz = Math.ceil((zh + pad) / c), y0 = lo - pad, z0 = -kz * c, ny = Math.ceil((hi - lo + 2 * pad) / c) + 1, nz = 2 * kz + 1;   // z = 0 is a grid column: the mask is symmetric (no crease on the midline)
  const M = P.map((v, i) => i % 2 ? -v : v), a = new Float32Array(ny * nz);
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { const yy = y0 + y * c, zz = z0 + z * c; a[y * nz + z] = insideLoop(P, yy, zz) || insideLoop(M, yy, zz) ? 1 : 0; }
  const m1 = blur2(a, ny, nz, Math.ceil(3 * sigma / c), sigma / c), m2 = blur2(a, ny, nz, Math.ceil(9 * sigma / c), 3 * sigma / c);
  // the gradients at the grid nodes (central differences), interpolated bilinearly in sampleMask: the gradient of the bilinear mask itself is constant in a cell and steps
  // at every cell border (a faint line every 0.25 cm across the relief: the hairlines over the chest; step 6s10)
  const grad = A => {
    const gy = new Float32Array(A.length), gz = new Float32Array(A.length);
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
      const y1 = Math.min(ny - 1, y + 1), y2 = Math.max(0, y - 1), z1 = Math.min(nz - 1, z + 1), z2 = Math.max(0, z - 1);
      gy[y * nz + z] = (A[y1 * nz + z] - A[y2 * nz + z]) / ((y1 - y2) * c); gz[y * nz + z] = (A[y * nz + z1] - A[y * nz + z2]) / ((z1 - z2) * c);
    }
    return [gy, gz];
  };
  const [g1y, g1z] = grad(m1), [g2y, g2z] = grad(m2);
  return { y0, z0, c, ny, nz, m1, m2, g1y, g1z, g2y, g2z, yEnd: y0 + (ny - 1) * c, zEnd: z0 + (nz - 1) * c };
}
const _sm = { m: 0, my: 0, mz: 0, d: 0, dy: 0, dz: 0 };
function sampleMask(K, y, z) {
  const fy = (y - K.y0) / K.c, fz = (z - K.z0) / K.c;
  if (fy < 0 || fz < 0 || fy >= K.ny - 1 || fz >= K.nz - 1) return false;
  const iy = Math.floor(fy), iz = Math.floor(fz), ty = fy - iy, tz = fz - iz, n = K.nz, o = iy * n + iz;
  const bil = A => (A[o] * (1 - tz) + A[o + 1] * tz) * (1 - ty) + (A[o + n] * (1 - tz) + A[o + n + 1] * tz) * ty;
  _sm.m = bil(K.m1); _sm.d = bil(K.m2); _sm.my = bil(K.g1y); _sm.mz = bil(K.g1z); _sm.dy = bil(K.g2y); _sm.dz = bil(K.g2z);
  return true;
}
function addRelief(R, y, az, mF, mB) {
  const wgt = R.side === 'F' ? mF : R.side === 'B' ? mB : 1;
  if (wgt <= 0 || y < R.y0 || y > R.y1 || az > R.z1 || az < R.z0) return;
  if (R.mask) {
    if (!sampleMask(R.mask, y, az)) return;
    const x = (_sm.m - 0.1) / 0.8; if (x <= 0) return;
    const t = x > 1 ? 1 : x, g = t * t * (3 - 2 * t), gp = 6 * t * (1 - t) / 0.8, dm = 1 + R.dome * _sm.d;
    const v = R.h * g * dm, sl = Math.abs(R.h) * (gp * dm * Math.hypot(_sm.my, _sm.mz) + g * R.dome * Math.hypot(_sm.dy, _sm.dz));
    _rl.h += v * wgt; _rl.s += Math.min(SLOPE_MAX, sl) * wgt + Math.abs(v) * 0.15;
    return;
  }
  const dy = y - R.c[0], dz = az - R.c[1], ca = R.cs, sa = R.sn;
  const pa = (dz * ca + dy * sa) / R.r[1], pp = (-dz * sa + dy * ca) / R.r[0], r2 = pa * pa + pp * pp;
  if (r2 >= 1) return;
  const t = 1 - r2, v = R.h * Math.pow(t, R.p), sl = Math.min(SLOPE_MAX, Math.abs(R.h) * R.p * Math.pow(t, R.p - 1) * 2 * Math.sqrt(r2) / Math.min(R.r[0], R.r[1]));
  _rl.h += v * wgt; _rl.s += sl * wgt + Math.abs(v) * 0.15;
}
function prepRelief(list, s) {
  return list.map(r => {
    if (r.poly) {
      const P = smoothLoop(r.poly.map(v => v * s)), R = { ...r, poly: P, h: r.h * s * RELIEF_GAIN, dome: r.dome ?? 0.35 };
      let lo = 1e9, hi = -1e9, zh = -1e9;
      for (let i = 0; i < P.length; i += 2) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); zh = Math.max(zh, P[i + 1]); }
      const pad = 3 * r.w * s;
      R.mask = makeMask(P, r.w * s / 2, 0.25 * s); R.y0 = lo - pad; R.y1 = hi + pad; R.z0 = -1e9; R.z1 = zh + pad; return R;
    }
    const R = { ...r, c: r.c.map(v => v * s), r: r.r.map(v => v * s), h: r.h * s * RELIEF_GAIN };
    const th = (r.rot || 0) * Math.PI / 180; R.cs = Math.cos(th); R.sn = Math.sin(th);
    const hy = Math.hypot(R.r[0] * R.cs, R.r[1] * R.sn), hz = Math.hypot(R.r[0] * R.sn, R.r[1] * R.cs);
    R.y0 = R.c[0] - hy; R.y1 = R.c[0] + hy; R.z1 = R.c[1] + hz; R.z0 = -1e9;
    return R;
  });
}

// squared ellipse |dx / a|^n + |z / w|^n = 1, distance to first order
function squaredSd(dx, az, a, w, n) {
  const ux = (dx < 0 ? -dx : dx) / a, uz = az / w;
  const f = Math.pow(Math.pow(ux, n) + Math.pow(uz, n), 1 / n) || 1e-9, k = Math.pow(f, 1 - n);
  const gx = k * Math.pow(ux, n - 1) / a, gz = k * Math.pow(uz, n - 1) / w;
  return (f - 1) / (Math.hypot(gx, gz) || 1e-9);
}

const _tp = [0, 0, 0, 0, 0, 0];
function torsoCoreSd(x, y, az, T) {
  const yc = y < T.y0 ? T.y0 : y > T.y1 ? T.y1 : y;
  const [xF, xB, xW, w, nF, nB] = T.core(yc, _tp);
  const dx = x - xW, d = squaredSd(dx, az, dx < 0 ? xW - xF : xB - xW, w, dx < 0 ? nF : nB);
  const ex = y - yc;   // beyond the ends: round the end off
  if (ex === 0) return d;
  const e = d > 0 ? d : 0;
  return Math.sqrt(e * e + ex * ex);
}
// the torso: the core with the reliefs on it, then the ridges and grooves (tubes along the core's wall)
function torsoSd(x, y, az, T) {
  const d0 = torsoCoreSd(x, y, az, T);
  // (6s8: the shortcut was at 8 cm; the collarbone and trapezius muscles reach farther from the core than that near the shoulder top, where the field jumped by 0.3 cm and left a crease)
  if (d0 > 12 || y < T.y0 - 6 || y > T.y1 + 6) return d0;
  let d = d0;
  if (d0 < 6 && d0 > -4 && y > T.y0 && y < T.y1) {
    const xW = T.core(y, _tp)[2], u = x - xW, mF = sstep(0.5 - u / 9), mB = 1 - mF;
    _rl.h = 0; _rl.s = 0;
    for (const R of T.relief) addRelief(R, y, az, mF, mB);
    // (6s10: the reliefs fade out between 4 and 6 cm from the core, and in between -4 and -2 inside: the hard gate at 6 cm made the field step by up to 2 cm along a slanted line
    // over the shoulder top, a ledge in the skin where the girdle's surface crosses that shell)
    const gw = sstep((6 - d0) / 2) * sstep((d0 + 4) / 2);
    d = (d0 - _rl.h * gw) / (1 + _rl.s * gw);
  }
  for (const G of T.ridges) {
    if (y < G.y0 || y > G.y1 || az > G.z1) continue;
    let t = tubeSd(x, y, az, G.P, G.R);
    if (G.mirror) t = smin(t, tubeSd(x, y, -az, G.P, G.R), G.k);   // a ridge that comes near the midline is joined to its mirror image
    d = smin(d, t, G.k);
  }
  for (const G of T.grooves) {
    if (y < G.y0 || y > G.y1 || az > G.z1) continue;
    d = smax(d, -tubeSd(x, y, az, G.P, G.R), G.k);
  }
  return d;
}

// ---- building the torso's ridges and grooves on the core ----
// the core's wall at (y, z): the x of the surface on the front or back, and its outward unit normal
function wallPoint(T, y, z, front) {
  const [xF, xB, xW] = T.core(y, _tp);
  let out = front ? xF - 6 : xB + 6, inn = xW;
  for (let i = 0; i < 40; i++) { const m = (out + inn) / 2; if (torsoCoreSd(m, y, z, T) > 0) out = m; else inn = m; }
  const x = (out + inn) / 2, e = 0.05;
  let nx = torsoCoreSd(x + e, y, z, T) - torsoCoreSd(x - e, y, z, T), ny = torsoCoreSd(x, y + e, z, T) - torsoCoreSd(x, y - e, z, T), nz = torsoCoreSd(x, y, z + e, T) - torsoCoreSd(x, y, Math.max(0, z - e), T);
  const l = Math.hypot(nx, ny, nz); return { p: [x, y, z], n: [nx / l, ny / l, nz / l] };
}
function buildTube(T, G, s, groove) {
  const P = [], R = [], r = G.r * s, gain = G.ownGain ?? RELIEF_GAIN;
  // a ridge's centre lies (r - height) inside the wall, a groove's (r - depth) outside it; the height runs from h[0] at the start of the path to h[1] at its end
  const hs = Array.isArray(G.h) ? G.h : [G.h ?? G.depth, G.h ?? G.depth];
  let total = 0;
  for (let i = 2; i < G.P.length; i += 2) total += Math.hypot(G.P[i] - G.P[i - 2], G.P[i + 1] - G.P[i - 1]);
  let run = 0;
  const put = (y, z, t) => {
    const wp = wallPoint(T, y * s, z * s, G.side === 'F'), h = (hs[0] + (hs[1] - hs[0]) * t) * s * gain, k = groove ? r - h + (G.lift ?? 0) * s * gain : -(r - h);
    P.push(wp.p[0] + wp.n[0] * k, wp.p[1] + wp.n[1] * k, wp.p[2] + wp.n[2] * k); R.push(r);
  };
  for (let i = 0; i + 2 < G.P.length; i += 2) {
    const L = Math.hypot(G.P[i + 2] - G.P[i], G.P[i + 3] - G.P[i + 1]), n = Math.max(1, Math.ceil(L / 1.5));
    for (let j = 0; j < n; j++) { const u = j / n; put(G.P[i] + (G.P[i + 2] - G.P[i]) * u, G.P[i + 1] + (G.P[i + 3] - G.P[i + 1]) * u, (run + L * u) / total); }
    run += L;
  }
  put(G.P[G.P.length - 2], G.P[G.P.length - 1], 1);
  let lo = 1e9, hi = -1e9, zm = 0;
  for (let i = 0; i < P.length; i += 3) { lo = Math.min(lo, P[i + 1]); hi = Math.max(hi, P[i + 1]); zm = Math.max(zm, P[i + 2]); }
  const ext = (G.r + (G.k ?? 0.5) + 4) * s;
  let zmin = 1e9; for (let i = 2; i < P.length; i += 3) zmin = Math.min(zmin, P[i]);
  return { P, R, y0: lo - ext, y1: hi + ext, z1: zm + ext, k: (G.k ?? 0.5) * s, mirror: zmin < r + 0.5 * s };
}

// small reliefs: bumps (see addRelief) on the front (F), the back (B) or all round (A); c = [y, |z|] cm, height h (negative = a dent)
const TORSO_RELIEF = [
  { side: 'F', h: 0.14, c: [129.11, 11.45], r: [1.5, 1.5], rot: 0, p: 2 },       // nipple (at the height of chestHeight; 6s49: beer-2001, 11.8 cm along the skin from the midline)
  { side: 'F', h: 0.5, c: [89.0, 0], r: [5.5, 6.5], rot: 0, p: 2 },               // pubic mound
  { side: 'F', h: 0.08, c: [100.8, 12.4], r: [3.0, 3.0], rot: 0, p: 2 },         // anterior superior iliac spine (6s25: 0.08, was 0.2: an average man's does not show)
  // pectoralis major: a flat sheet from the collarbone and the breastbone to the arm; its lower border runs from the breastbone at the sixth rib up and out to
  // the armpit's front fold; and its thicker lower-outer part (the fibres twist there); a shallow furrow lies between the two muscles over the breastbone
  // (6s20: the sheet's own height is small and most of its thickness is the broad dome (the blurred mask, sigma 4.5 cm), and its edge is blurred wider (w 3.6): with h 0.85 and dome 0.55 its lower border
  // fell 0.78 cm in 1 cm at y 124 to 123, a shelf overhanging the upper belly; now the turn under the pectoral is 0.37 cm in 1 cm at most, and the fullest point is 0.13 cm lower)
  { side: 'F', poly: [140.2, -2.0, 140.4, 5.0, 139.8, 10.0, 138.0, 13.8, 134.4, 15.0, 130.4, 15.0, 127.2, 13.8, 124.8, 11.6, 123.4, 8.0, 123.0, 4.5, 123.2, -2.0], w: 4.0, h: 0.43, dome: 1.81 },
  // (6s48: the chest from the side was a cone with its point at the nipple, 27.7 cm deep there; now a long gentle curve, 27.0 cm: the sheets are thinner (h 0.43 and 0.32, were 0.45 and 0.7) and the lower-outer one
  // is spread wider (w 6.4, no dome) so it has no peak; the fullness above comes from the rows (y 134.5 to 141 further forward) and the girth from the squarer row at the nipples; the furrow 0.18 (was 0.16))
  // (6s25: the sheet's edge is spread wider, w 4.4 (was 3.6): its lower border is a soft fold, the dip under it 0.36 cm at most (was 0.84), and the core's chest row is 0.25 cm wider each side so the chest breadth stays (28.30, was 28.10))
  // (6s25: the shallow dent under the sheet's lower border of 6s20 is gone: an average man's pectoral ends in a soft fold, with no hollow under it)
  { side: 'F', poly: [133.0, 6.0, 134.0, 11.0, 131.6, 15.8, 127.0, 13.6, 124.4, 10.6, 124.0, 6.5], w: 6.4, h: 0.32, dome: 0.0 },   // (6s20: h 0.7 and its outer end 0.8 cm out (was 0.5 and 15.0): the thinner main sheet had taken 0.2 cm off the chest's breadth, 28.10 again and the fullest point 14.74 as before)
  // the belly (6s25: an average man's: no rectus panel, no intersections; 6s22's panel with its soft outer border and its three grooves are gone). One broad, soft swell from under the
  // ribs to the pubis, its edge spread wide (w 7) so the front turns gently, and a little fuller under the navel
  { side: 'F', poly: [121.0, 0.8, 120.6, 5.0, 118.0, 8.6, 112.0, 9.6, 106.0, 9.4, 101.0, 8.2, 97.0, 6.0, 94.6, 3.0, 94.4, 0.8], w: 7.0, h: 0.36, dome: 0.5 },
  { side: 'F', poly: [103.0, 0.8, 102.6, 5.0, 99.0, 6.4, 96.0, 4.8, 94.4, 2.8, 94.2, 0.8], w: 5.0, h: 0.16, dome: 0.3 },
  // latissimus dorsi: a broad sheet from the lower back up to the armpit (its edge shows as the flare under the arm; 6s43: reaching out to the side of the wider chest and half as thick, 0.55 (was 1.2): the width is in the rows now)
  { side: 'B', poly: [134.4, 16.6, 130.4, 14.6, 127.0, 9.6, 125.0, 9.0, 116.0, 8.6, 109.0, 9.6, 106.4, 10.8, 109.0, 13.0, 116.0, 15.2, 124.0, 16.8], w: 5.0, h: 0.55, dome: 1.0 },
  // the shoulder blade (the muscles over it), the erector muscles beside the spine
  { side: 'B', poly: [136.8, 6.0, 138.6, 10.6, 137.2, 13.8, 131.5, 14.0, 127.6, 10.8, 126.0, 8.0, 129.5, 6.2, 133.5, 5.8], w: 5.0, h: 0.7, dome: 1.2 },
  { side: 'B', poly: [128.0, 1.8, 128.4, 3.6, 124.0, 5.6, 116.0, 7.0, 108.0, 7.6, 102.0, 6.6, 99.6, 4.6, 100.4, 2.2, 108.0, 1.4, 120.0, 1.4], w: 7.0, h: 0.45, dome: 0.9 },
];
// (6s48: the ellipsoid of the pectoral's clavicular head under the collarbone is gone, as 6s43's over the shoulder blade: its ends showed as a nick by the breastbone and a corner at the armpit fold; the rows
// y 134.5 to 141 carry the fullness under the collarbone now)
// (6s43: the muscle ellipsoid over the shoulder blade (t 2.1, a 8.2, b 5) is gone: on the wider upper back it showed as a separate oval pad with its own outline; the blade is the soft relief above and the
// two ridges, its spine and medial border, wider and lower than before)
// ridges and grooves along the wall: P = [y, z, ...], r the tube's radius, h how far it stands out of (ridge) or sinks into (groove) the wall, from the
// start to the end of the path ([h0, h1] or one number). The fibres of a fan run together at its end.
const PEC = [134.0, 13.0], LAT = [135.0, 13.0];
const TORSO_RIDGES = [
  // pectoralis major: a fan of fibres from the collarbone and the breastbone to the arm
  { side: 'F', P: [101.0, 12.4, 104.0, 14.4, 106.2, 15.0], r: 2.6, h: [-0.3, 0.05], k: 1.8 },   // iliac crest (front part; 6s25: 0.05, was 0.12: the crest is not seen)
  { side: 'B', P: [106.2, 15.0, 105.4, 12.0, 103.0, 8.0, 100.4, 5.2], r: 2.6, h: 0.04, k: 2.2 },   // (back part, to the back of the pelvis)
  // (6s25: the three serratus slips on the side of the ribs are gone: they do not show on an average man)
  // latissimus dorsi: a fan from the lower back to the arm
  // erector spinae (each side of the spine): a round column, fullest in the loin and fading upward under the shoulder blade (step 6s12)
  { side: 'B', P: [98.6, 4.6, 103.0, 5.4, 109.0, 5.8], r: 7.0, h: [0.12, 0.26], k: 3.5 },   // (6s25: lower; 6s43: a little higher in the loin and gone sooner under the blade (-0.12), as the rounder section at the waist and the squarer one above need)
  { side: 'B', P: [109.0, 5.8, 117.0, 6.0, 127.0, 6.0], r: 7.0, h: [0.26, -0.12], k: 3.5 },
  // the spine of the scapula
  { side: 'B', P: [137.6, 5.6, 138.8, 9.0, 140.0, 12.0], r: 2.0, h: [0.2, 0.02], k: 2.5 },   // (6s25: 0.4, was 0.85; 6s43: 0.2 and wider)
  { side: 'B', P: [137.0, 5.8, 132.0, 6.2, 127.2, 7.4], r: 2.4, h: 0.1, k: 1.6 },     // medial border of the shoulder blade, to its lower angle
];
// (the groove's centre is moved lift cm out along the wall's normal first, to the surface of a muscle it crosses)
const TORSO_GROOVES = [
  { side: 'F', P: [100.4, 12, 96, 9, 91.5, 5.5, 88, 2.6], r: 2.8, h: 0.06, k: 2.0 },     // inguinal fold (6s25: 0.06, was 0.22: a soft fold)
  { side: 'F', P: [142.0, 0, 123.5, 0], r: 2.6, h: 0.18, lift: 1.3, k: 2.0 },                    // the shallow furrow over the breastbone between the two pectoral muscles
  { side: 'F', P: [118.5, 0, 109.5, 0], r: 2.0, h: 0.04, lift: 0.6, k: 1.6 },                    // linea alba (two pieces, the navel between them)
  { side: 'F', P: [105.65, 0, 105.7, 0], r: 1.2, h: 0.62, lift: 0.4, k: 0.7 },              // navel
  { side: 'F', P: [144.6, 0, 143.4, 0], r: 1.5, h: 0.6, lift: 1.0, k: 1.2 },                // notch of the breastbone
  { side: 'F', P: [120.6, 1.2, 119.6, 4.8, 116.8, 9.3, 113.2, 12.6, 110.8, 14.4], r: 2.6, h: [0.1, -1.6], lift: 0.7, k: 2.2 },   // under the costal margin (6s20: lifted 0.7 cm, so it no longer cuts the top of the rectus panel down to the core's wall: the front under the pectoral (y 121) was 12.35 cm forward of the centre plane, now 13.0; 6s16: it ends on the side of the ribs and fades out: it ran on to y 108.6 at the flank's edge, below the ribs, and its end cut a step of 0.4 to 0.7 cm out of the front of the flank at y 106 to 109)
  // spine furrow (a soft groove between the erector muscles): shallow over the thoracic spine, deepest in the loin, fading into the sacral triangle (step 6s12)
  { side: 'B', P: [146, 0, 108, 0], r: 2.6, h: [0.06, 0.14], lift: 0.3, k: 2.4 },
  { side: 'B', P: [108, 0, 97, 0], r: 2.6, h: [0.14, 0.03], lift: 0.3, k: 2.4 },
  { side: 'B', P: [98.6, 4.4, 98.65, 4.4], r: 1.4, h: 0.3, lift: 0.8, k: 1.2 },            // dimples of Venus (over the back of the pelvis)
  { side: 'B', P: [93.0, 0, 90.0, 0, 86.0, 0], r: 2.0, h: [0.0, 2.0], k: 1.6 },            // cleft between the buttocks
];

// 6s49: the outer part of the pectoral, a flat thick band from the sheet's outer edge, under the front of the deltoid, to the front of the upper arm; its lower edge is the front fold of the armpit.
// The trunk's wall ends at z 13 to 14 and the arm starts at z 17 and out: without the band the front fell 2.5 to 5 cm under the straight line from the chest to the arm, a deep curved groove from
// under the collarbone to the armpit. The third solid (below, the collarbone's hollow) was made broader and flatter with it: it showed as a knob beside the band. A slab 2.4 cm thick with a rounded rim (shape): `x` is its front (the table's rows are y from y0 and its columns z from z0, `step` cm apart, joined by a
// cubic), `edge` its outline seen from the front [y, z, ...], `r` the rounding of the rim (the fold of the armpit), `kt` its blend with the trunk. Where the front lies behind the chest's own
// surface the slab is inside it and shows nothing; the back of the slab leaves the armpit open.
const PEC_BAND = {
  y0: 122, z0: 7, step: 2, t: 1.2, r: 1.0, kt: 1.2,
  x: [
    // z 7     9     11     13     15     17    19    21    23
    [-10.0, -9.6, -9.0, -8.4, -7.2, -5.6, -4.6, -4.0, -4.0],   // y 122
    [-10.6, -10.2, -9.6, -9.0, -7.8, -6.0, -4.8, -4.0, -4.0],   // 124
    [-11.8, -11.4, -10.8, -9.7, -8.2, -6.4, -5.0, -4.2, -4.0],   // 126
    [-12.4, -12.2, -11.8, -11.0, -9.25, -7.5, -5.8, -4.8, -4.4],   // 128
    [-12.6, -12.4, -12.1, -11.5, -9.85, -8.3, -6.4, -5.2, -4.8],   // 130
    [-12.4, -12.3, -12.0, -11.3, -10.0, -8.6, -7.0, -5.9, -5.4],   // 132
    [-11.6, -11.5, -11.2, -10.5, -9.4, -8.2, -7.1, -6.2, -5.6],   // 134
    [-10.6, -10.4, -10.0, -9.4, -8.4, -7.6, -6.9, -6.3, -5.6],   // 136
    [-9.2, -9.0, -8.5, -7.8, -7.3, -6.9, -6.5, -6.0, -5.4],   // 138
    [-7.6, -7.4, -6.9, -6.7, -6.6, -6.2, -5.7, -5.2, -4.8],   // 140
  ],
  edge: [126.4, 9.0, 126.2, 12.0, 126.8, 14.0, 128.4, 15.6, 130.4, 17.2, 131.8, 18.8, 133.2, 20.2, 135.6, 20.6, 137.2, 19.0, 138.6, 16.0, 139.0, 12.0, 138.0, 9.0, 132.0, 8.0],
};
const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
function bandFront(B, y, z) {
  const fy = Math.min(Math.max((y - B.y0) / B.step, 0), B.x.length - 1.001), fz = Math.min(Math.max((z - B.z0) / B.step, 0), B.x[0].length - 1.001);
  const iy = Math.floor(fy), iz = Math.floor(fz), ty = fy - iy, tz = fz - iz, n = B.x.length - 1, m = B.x[0].length - 1;
  const row = j => { const r = B.x[j < 0 ? 0 : j > n ? n : j]; return cr(r[iz > 0 ? iz - 1 : 0], r[iz], r[iz + 1], r[iz + 2 > m ? m : iz + 2], tz); };
  return cr(row(iy - 1), row(iy), row(iy + 1), row(iy + 2), ty);
}
// the signed distance in the (y, z) plane to the outline (negative inside)
function loopSd(P, y, z) {
  let best = 1e18, inside = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const yi = P[i], zi = P[i + 1], by = P[j] - yi, bz = P[j + 1] - zi, py = y - yi, pz = z - zi;
    let t = (py * by + pz * bz) / (by * by + bz * bz || 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dy = py - by * t, dz = pz - bz * t, d = dy * dy + dz * dz;
    if (d < best) best = d;
    if ((zi > z) !== (P[j + 1] > z) && y < (P[j] - yi) * (z - zi) / (P[j + 1] - zi) + yi) inside = !inside;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}
function pecBandSd(x, y, az, B) {
  if (y < B.lo[0] || y > B.hi[0] || az < B.lo[1] || az > B.hi[1] || x > -1 * B.s || x < -18 * B.s) return 1e9;
  const s = B.s, X = x / s, Y = y / s, Z = az / s;
  const xf = bandFront(B, Y, Z), e = 0.1, gy = (bandFront(B, Y + e, Z) - xf) / e, gz = (bandFront(B, Y, Z + e) - xf) / e;
  const a = Math.abs(X - xf - B.t) / Math.sqrt(1 + gy * gy + gz * gz) - (B.t - B.r), b = loopSd(B.loop, Y, Z) + B.r;
  return (Math.hypot(a > 0 ? a : 0, b > 0 ? b : 0) + Math.min(a > b ? a : b, 0) - B.r) * s;
}
function pecBand(s) {
  const loop = smoothLoop(PEC_BAND.edge);
  let lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (let i = 0; i < loop.length; i += 2) for (let c = 0; c < 2; c++) { lo[c] = Math.min(lo[c], loop[i + c]); hi[c] = Math.max(hi[c], loop[i + c]); }
  return { ...PEC_BAND, s, loop, kt: PEC_BAND.kt * s, lo: lo.map(v => (v - 6) * s), hi: hi.map(v => (v + 6) * s) };
}

// the torso's data (all sizes in cm, scaled with the stature). Core knots [y, xF (front at the midline), xB (back at the midline), xW (x of the
// widest point), half width, squareness of the front, of the back]; the front is toward -x.
// ANSUR (figures/body.json): the heights of the rows at the navel (waistHeight), the nipples (chestHeight) and the notch of the breastbone (suprasternaleHeight),
// the half width at the navel (waistBreadth); the depths (front, back) are chosen so that the front-to-back distance on the midline is chestDepth and waistDepth (6s48: 25.1 at the nipples, the outline from the side 27.0 there, a caliper's depth),
// and the chest's half width and the squareness of the rows so that a tape round the trunk without the arms is chestCircumference at the nipples and
// waistCircumference at the navel (6s43, hsiao-2023; body.test.js checks them, and hipBreadth, buttockDepth). The survey's chestBreadth is a caliper breadth and
// is not the skin's whole width: with the surveyed depth even a full ellipse of that breadth is only 85 cm round. The chest is a broad flattened barrel (about 34 cm wide at the
// nipples), and the trunk's side widens in one line from the waist to the armpit (the lats), where it meets the inner arm. Every other number in
// the rows, the reliefs, the ridges and the grooves is "shape": the artist's choice from a surface-anatomy atlas, not a measurement.
function torsoPiece(F, s) {
  const rows = [
    [80.0, -7.2, 8.7, 0.3, 10.0, 2.4, 2.4],
    [84.0, -8.9, 10.7, 0.3, 13.8, 2.4, 2.4],
    [88.0, -10.3, 11.0, 0.2, 15.2, 2.4, 2.4],
    [92.0, -11.2, 10.4, 0.2, 16.1, 2.4, 2.4],
    [97.0, -12.0, 10.2, 0.0, 16.4, 2.5, 2.4],
    [101.0, -12.8, 10.3, 0.0, 16.62, 2.55, 2.3],
    [F.waistHeight / s, -13.4, 10.6, -0.2, F.waistBreadth / 2 / s - 0.2, 2.65, 2.0],
    [107.4, -13.25, 10.8, -0.27, 15.86, 2.65, 2.05],
    [109.1, -13.05, 11.0, -0.3, 15.6, 2.65, 2.1],
    [110.8, -12.85, 11.2, -0.3, 15.4, 2.65, 2.15],
    [112.5, -12.65, 11.3, -0.3, 15.26, 2.65, 2.2],
    [114.2, -12.5, 11.35, -0.25, 15.24, 2.65, 2.25],
    [116.0, -12.55, 11.4, -0.17, 15.33, 2.66, 2.3],
    [117.8, -12.7, 11.5, -0.1, 15.52, 2.68, 2.35],
    [119.5, -12.76, 11.55, -0.03, 15.65, 2.68, 2.4],
    // (6s48: the front of the rows from 121 to 141 and the half widths and squareness at 125 to 134.5: the chest in profile is full under the collarbone and nearly level from 131 to 126; no two rows share a front, which made a flat strip with a
    // shading band across the chest)
    // (6s49: at 121 a little squarer and 0.05 wider, at 125 less square (3.0, was 3.35): the fold under the chest turns up toward the armpit past z 11 and is no level belt across the ribs at y 119 to 123)
    [121.0, -12.98, 11.7, 0.0, 15.70, 2.66, 2.4],
    [125.0, -12.56, 11.8, 0.0, 16.08, 3.0, 2.65],
    [F.chestHeight / s, -12.22, 11.97, 0.2, 16.57, 4.18, 3.0],
    [132.0, -11.93, 11.95, 0.3, 16.24, 3.69, 2.55],
    [134.5, -11.3, 11.7, 0.45, 15.72, 3.19, 2.4],   // (6s43: the back and side turn in gradually above the armpit: a row of 16.4 at 133 and 15.0 at 136 made an edge across the upper back at y 133.5)
    [137.5, -10.09, 11.3, 0.5, 14.4, 2.7, 2.3],
    [141.0, -7.85, 10.7, 0.5, 13.0, 2.5, 2.3],
    [F.suprasternaleHeight / s, -6.0, 10.0, 0.5, 12.0, 2.2, 2.1],
    [146.0, -3.9, 8.4, 0.5, 9.5, 2.0, 2.0],
    [149.3, -0.8, 6.8, 0.8, 5.0, 2.0, 2.0],
  ].map(r => r.map((v, i) => i < 5 ? v * s : v));
  const T = {
    y0: rows[0][0], y1: rows[rows.length - 1][0], core: curveRows(rows),
    relief: prepRelief(TORSO_RELIEF, s),
    band: pecBand(s),   // 6s49: the outer part of the pectoral (PEC_BAND)
    // ellipsoids [cx, cy, cz, rx, ry, rz, blend] united with the torso (the gluteal mass), and carved out of it (the cleft between the buttocks)
    // (6s19: the fifth is the upper outer end of the pectoralis, running out under the front of the deltoid to the arm: the trunk's wall ends at z 13 to 14, and from there to the front head of the
    // deltoid (z 20 and out) there was only the arm's loft, 1.3 to 1.8 cm behind the pectoral's surface, so the front of the shoulder had a groove 1.3 cm deep and a round knob beside it)
    solids: [[7.4, F.trochanterionHeight + 1.5, 7.4, 5.6, 8.6, 6.6, 3.6], [3.5, 99.0, 12.6, 4.5, 5.5, 4.0, 3.0], [-3.0, 140.0, 14.0, 3.4, 3.7, 5.0, 3.0], [7.3, F.cervicaleHeight - 1.2, 0, 1.2, 2.6, 1.2, 1.8], [-2.8, 137.4, 17.5, 3.4, 3.0, 3.8, 2.6]].map(e => e.map(v => v * s)),
    carves: [[1.0, 79.7, 0, 20.0, 6.0, 3.0, 1.2]].map(e => e.map(v => v * s)),
  };
  T.ridges = TORSO_RIDGES.map(G => buildTube(T, G, s, false));
  T.grooves = TORSO_GROOVES.map(G => buildTube(T, G, s, true));
  return T;
}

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
// 6s43: the arm's blend with the trunk is narrow at the armpit and under it: the side of the chest touches the inner arm just under the armpit and the gap opens below as a narrow V, which a blend of
// 1.4 cm would fill (it bridges any gap under 0.7 cm and swells the walls of a wider one). 1.4 cm elsewhere, and up to 1.7 cm in the front and back folds just above the armpit (y 131 to 133), which were creases of 300 degrees per cm with the wider chest.
// The change is on the arm's inner side only, the side toward the trunk: none from the arm's axis outward, all of it from 2.5 cm inside the axis. (A change by height alone also changed the arm's swell
// where it overlaps the deltoid, on its front, outer side and back: a step round the whole upper arm at armpit height.)
const armBlend = y => -0.95 * sstep((y - 112) / 6) * sstep((131.5 - y) / 2.5) + 0.5 * sstep((y - 130) / 2) * sstep((134 - y) / 1.5);
function armBlendAt(y, az, A, s) {
  const axis = A.o[2] + (y - A.o[1]) / A.dy * A.dz;   // z of the arm's axis at this height
  return 1.4 + sstep((axis - az) / (2.5 * s)) * armBlend(y / s);
}

// the trunk alone: the torso's core with its surface anatomy and its solids and carves, without the arms, the deltoids, the shoulder girdle, the neck or the legs
function trunkOnly(x, y, az, P) {
  let tr = torsoSd(x, y, az, P.torso);
  for (const e of P.torso.solids) tr = smin(tr, ellipsoid(x, y, az, e[0], e[1], e[2], e[3], e[4], e[5]), e[6]);
  const band = pecBandSd(x, y, az, P.torso.band);
  if (band < 1e9) tr = smin(tr, band, P.torso.band.kt);
  for (const e of P.torso.carves) tr = smax(tr, -ellipsoid(x, y, az, e[0], e[1], e[2], e[3], e[4], e[5]), e[6]);
  return tr;
}
// the trunk alone at a point (z of either side): body.test.js tapes the chest and the waist round it, so that the arm, which touches the chest at the armpit, is not counted
export function trunkSd(x, y, z, frame) { return trunkOnly(x, y, z < 0 ? -z : z, frame.pieces); }

// 6s39 (shape, no figure gives it): the back of the head under the occiput and the top of the nape. The head's farthest back point is now level with the occipital pole, as the atlas head has it (6s38's cortex;
// the skull alone reaches it), but under it the skull, fitted round the brain, turns in faster than the head does: the occipital bone is thick there and the neck muscles start on it. Without a fill there was a
// corner at y 161.5 (17 degrees per cm of hollow) and the back ran straight to the nape, 0.9 cm inside the scalp of the MNI152 average head (measured 22 Dec 2026 from the atlas volume, indicative only, in
// plans/whole-body/6s39-skull-refit.md). Two ellipsoids [cx, cy, rx, ry, rz, blend] (cm, the mean man's frame, on the midline), smooth-united with the skull, fitted to that midline: it is met within
// 0.16 cm from y 162.8 to 165.7. They reach back only to x 9.3, short of the skull's 10.8, so they do not move the back of the head; they only add to the skull, so the brain stays covered.
const OCC_FILL = [[4.5, 163.4, 4.8, 4.4, 4.6, 2.0], [4.2, 161.2, 4.2, 3.4, 4.4, 3.5]];
// the head: the vault of the skull, the face (jaw, chin, cheekbones, brow, lips, nose), the eye sockets carved, the ear
function headSd(x, y, az, P, frame, s) {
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
function neckMuscleSd(x, y, az, P) { return tubeSd(x, y, az, P.sternocleidomastoid.P, P.sternocleidomastoid.R); }

// Where the brain sits: the centre and size (x = front-back, y = height, z = left-right) of the box the brain fills, in cm, in the body's axes,
// and the same as a bounding box. The brain fills the box like an ellipsoid: its corners and edges are empty (in life, too).
// The x of the skin's front beside the eye, in the mean man's frame (cm): the first point along +x from in front of the face that is inside the skin. The rim of the lids at the inner corner (kit/eye.js) lies on it.
export function skinFrontX(y, z, frame) {
  const s = frame.scale, at = x => bodySd(x * s, y * s, z * s, frame);
  let x = -13; while (x < -4 && at(x + 0.05) >= 0) x += 0.05;
  let lo = x, hi = x + 0.05; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (at(m) < 0) hi = m; else lo = m; }
  return hi;
}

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

// ---- where the skin has its own colour (step 6s50) ----
// The places the runtime's shader paints, in body cm for the left side (+z; the runtime mirrors by |z|), all taken from the frame: the areola from the nipple bump of
// TORSO_RELIEF, the fingernails from the hand's nail frames with the sourced sizes (beer-2001, li-2025; the thumb and the little finger in proportion to the digit's width),
// the toenails from the foot's raised plates, and the soft patches (knuckles, elbow, knee, heel, sole, toes, palm, fingertips, inner arm). The places are anatomy; the tints
// and their strengths are shape (no source gives colours for this lit, see-through skin), and they are in levels/body/runtime.js.
// Patch kinds: 0 knuckle, 1 elbow/knee/heel/toes (redder and a little darker), 2 pink (palm, sole, fingertips), 3 pale (inner arm). A patch is
// [kind, x, y, z, radius] (whole millimetres, to keep the package small), or with its outward normal [.., nx, ny, nz] (only that side), or a capsule [.., nx, ny, nz, x2, y2, z2].
export function skinColours(frame) {
  const s = frame.scale, F = frame.figures, P = frame.pieces, sd = p => bodySd(p[0], p[1], p[2], frame);
  const r2 = v => Math.round(v * 100) / 100 + 0;   // (+ 0: no minus zero, which JSON writes as 0)
  const add = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
  const unit = d => { const l = Math.hypot(d[0], d[1], d[2]); return [d[0] / l, d[1] / l, d[2] / l]; };
  // the point of the skin reached from p (inside it) going along d
  const out = (p, d) => {
    let t = 0; while (t < 12 && sd(add(p, d, t + 0.1)) < 0) t += 0.1;
    let lo = t, hi = t + 0.1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (sd(add(p, d, m)) < 0) lo = m; else hi = m; }
    return add(p, d, hi);
  };
  const mm = v => Math.round(v * 10) + 0;
  const patch = (kind, p, r, n, p2) => [kind, ...p.map(mm), mm(r * s), ...(n ? n.map(r2) : []), ...(p2 ? p2.map(mm) : [])];

  // the areola: the nipple's bump is the one small round bump on the front of the trunk
  const nip = TORSO_RELIEF.find(e => e.side === 'F' && e.c && e.r[0] <= 2);
  const at = out([-6 * s, nip.c[0] * s, nip.c[1] * s], [-1, 0, 0]);   // (straight out of the chest)
  const grad = unit([0, 1, 2].map(k => { const d = [0, 0, 0]; d[k] = 0.4; return sd(add(at, d, 1)) - sd(add(at, d, -1)); }));   // (over 0.8 cm, so the nipple's own point does not tip it)
  const areola = [...at.map(r2), ...grad.map(r2), r2(F.areolaWidth / 2), r2(F.areolaHeight / 2)];

  // the hand: a point (a, b, c) of its frame and a direction of it, in the body
  const H = P.hand, hp = q => [H.o[0] + q[1], H.o[1] + q[0] * H.u[1] + q[2] * H.w[1], H.o[2] + q[0] * H.u[2] + q[2] * H.w[2]];
  const hv = v => [v[1], v[0] * H.u[1] + v[2] * H.w[1], v[0] * H.u[2] + v[2] * H.w[2]];
  const digits = [...H.fingers.map(f => ({ name: f.name, ch: f.ch, nail: f.nail })), { name: 'thumb', ch: H.thumb, nail: H.thumbNail }];
  const hand = [], handNails = [];
  for (const d of digits) {
    const S = d.ch.seg, g = S[S.length - 1], n = d.nail, back = unit(hv(n.m.map(v => -v)));
    // the plate's own middle and size (nailOf): the point of the skin over its middle
    handNails.push([...out(hp(add(n.o, n.m, 0.35)), back).map(r2), ...unit(hv(n.d)).map(r2), ...back.map(r2), r2(n.hl), r2(n.hw)]);
    const spine = S.map(q => q.A).concat([d.ch.tip]), thumb = d.name === 'thumb';
    // the knuckles: the joints of the digit, on its back (the thumb's: the bend at the base of its two visible bones)
    for (const [i, r] of thumb ? [[3, 1.1], [5, 0.95]] : [[0, 1.15], [2, 0.95], [4, 0.75]]) {
      const b = thumb ? back : unit(hv(S[i].m.map(v => -v))), p = out(hp(spine[i]), b);
      hand.push(patch(0, add(p, b, 0.2), r));
    }
    // the fingertip's pad and end
    const pad = unit(hv(g.m));
    hand.push(patch(2, out(hp(add(d.ch.tip, g.d, -0.2 * s)), pad), 1.0));
  }
  // the palm, the thumb's ball and the little finger's
  const palm = unit(hv([0, 0, 1]));
  for (const [a, b, r] of [[5.6, 0.2, 3.2], [3.8, -2.5, 2.2], [4.4, 2.9, 2.0]]) hand.push(patch(2, out(hp([a * s, b * s, 0]), palm), r, palm));

  // the arm: a point (t, u, q) of its frame, in the body
  const A = P.arm, ap = (t, u, q) => [-q, A.o[1] + t * A.dy + u * A.dz, A.o[2] + t * A.dz - u * A.dy];
  const inner = unit([0, -A.dz, A.dy]);   // toward the trunk (-u)
  const arm = [
    patch(1, out(ap(A.tE + 0.8 * s, 0, 0), [1, 0, 0]), 2.4),   // the olecranon
    patch(3, out(ap(A.tE + 6 * s, 0, 0), inner), 2.6, inner, out(ap(A.tE + 20 * s, 0, 0), inner)),
    patch(3, out(ap(12 * s, 0, 0), inner), 3.0, inner, out(ap(A.tE - 7 * s, 0, 0), inner)),
  ];

  // the knee: the kneecap
  const K = frame.landmarks.knee, knee = [patch(1, out([K[0], K[1] + 0.4 * s, K[2] + 0.3 * s], [-1, 0, 0]), 3.6)];

  // the foot: a point (f, y, g) of its frame, in the body
  const Ft = P.foot, fp = q => [Ft.heelX - q[0], q[1], Ft.z0 + q[2]], fv = v => [-v[0], v[1], v[2]];
  const down = [0, -1, 0];
  const footNails = Ft.toes.map(t => {
    const n = t.nail, up = unit(fv(n.m.map(v => -v)));
    return [...out(fp(n.o), up).map(r2), ...unit(fv(n.d)).map(r2), ...up.map(r2), r2(n.r[0]), r2(n.r[1])];
  });
  const big = Ft.toes[0], small = Ft.toes[4];
  const foot = [
    patch(1, fp([2.0 * s, 2.0 * s, 0]), 3.3),   // the heel
    patch(2, out(fp([5 * s, 2 * s, 0.3 * s]), down), 3.6, down, out(fp([14 * s, 2.5 * s, 1.8 * s]), down)),   // the sole, along its outer border
    patch(2, out(fp([18.6 * s, 2 * s, -2.6 * s]), down), 3.4, down, out(fp([17.8 * s, 1.5 * s, 2.4 * s]), down)),   // the ball of the foot
    // the toes' joints and tips
    patch(1, fp(big.ch.seg[2].A), 1.5), patch(1, fp(big.ch.tip), 1.2),
    patch(1, fp(Ft.toes[1].ch.seg[2].A), 1.0), patch(1, fp(Ft.toes[2].ch.seg[2].A), 0.9), patch(1, fp(Ft.toes[3].ch.seg[2].A), 0.85), patch(1, fp(small.ch.seg[2].A), 0.8),
  ];
  return { areola, nails: { hand: handNails, foot: footNails }, patches: { hand, arm, knee, foot } };
}
