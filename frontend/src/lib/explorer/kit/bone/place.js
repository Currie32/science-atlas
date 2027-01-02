// Where a bone stands in the body (step sk-1): from the bone's own frame (mm) into the body kit's (cm: y up, front -x, the left side +z).
// The left and right bones are mirror images, and so are their places.
import { bodySd } from '../body/index.js';

// the thighbone: its head's middle level with the top of the greater trochanter (the height the body's hip landmark gives), its knee end under the
// kneecap's place; leaning as the bone was drawn (condyles level)
export function placeFemur(bone, frame, side = 'left') {
  const { hip, knee } = frame.landmarks, y0 = hip[1] - bone.landmarks.head[1] / 10, x0 = knee[0] - 0.1, z0 = knee[2] * (side === 'left' ? 1 : -1);
  return p => [x0 + p[0] / 10, y0 + p[1] / 10, z0 + p[2] / 10];
}
// the third lumbar vertebra: one body and one disc above the hip crest's height (which is level with the fourth), its spinous process' tip 2 cm
// under the skin of the back
export function placeL3(bone, frame) {
  const y0 = frame.figures.iliocristaleHeight + (bone.landmarks.bodyHeight + bone.landmarks.discBelow) / 10;
  let back = 30;
  while (back > -25 && bodySd(back, y0, 0, frame) > 0) back -= 0.05;
  const x0 = back - 2 - bone.landmarks.tip / 10;
  return p => [x0 + p[0] / 10, y0 + p[1] / 10, p[2] / 10];
}
export const PLACE = { femur: placeFemur, l3: placeL3 };
