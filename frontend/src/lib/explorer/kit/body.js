// The outline of an adult human body, as a signed distance (pure numbers, no three.js objects): the public names of kit/body/.
// Units: 1 unit = 1 cm; y up, front -x, the body's left +z, feet at y = 0, midline z = 0, shoulder and hip joints in x = 0; arms 15 degrees from the sides.
// Symmetric in z (every piece is built for +z and evaluated at |z|). The code is in kit/body/, one file per region (index.js assembles it).
// Guarded by the *.test.js files beside those files, and by levels/body/*.test.js.
export { FIG } from './body/figures.js';
export { headCover, SIDE_AT, coveringAt, SH_L, HEAD_SH, shBasis, headRadius, BRAIN_UNITS, BRAIN_CM_PER_UNIT, headFrame, brainBox, brainAnchor } from './body/head.js';
export { EYE, EYE_SET, eyeSetback, EYE_OPEN, EAR_C, EAR_TILT, EAR_OUT, earLocal, earSd, FACE_SET, faceSetback } from './body/face.js';
export { handSd } from './body/hand.js';
export { armSd, deltoidSd } from './body/arm.js';
export { FOOT_TOP, footSd } from './body/foot.js';
export { legSd } from './body/leg.js';
export { trunkSd } from './body/torso.js';
export { bodyFrame, bodySd, skinFrontX } from './body/index.js';
export { FACE_COLOUR, skinColours } from './body/colours.js';
